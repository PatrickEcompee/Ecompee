import { createHash, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { expect, test } from "@playwright/test";
import mongoose from "mongoose";

if (!process.env.MONGODB_URI && existsSync(".env.local")) process.loadEnvFile(".env.local");
const mongoUri = process.env.MONGODB_URI;
const dayMs = 24 * 60 * 60 * 1000;
const expectPage = expect.configure({ timeout: 30_000 });
const organizationId = new mongoose.Types.ObjectId();

function createLink() {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: createHash("sha256").update(token, "utf8").digest("hex") };
}

async function seedRequest(overrides: Record<string, unknown>) {
  const link = createLink();
  const actor = new mongoose.Types.ObjectId();
  await mongoose.connection.collection("documentrequests").insertOne({
    organizationId,
    subcontractorId: new mongoose.Types.ObjectId(),
    items: [
      {
        _id: new mongoose.Types.ObjectId(),
        requirementId: new mongoose.Types.ObjectId(),
        requirementName: "Public Liability Insurance",
        custom: true,
      },
    ],
    recipientEmail: "uploads@example.test",
    message: "Please upload the documents listed below.",
    status: "sent",
    tokenHash: link.tokenHash,
    expiresAt: new Date(Date.now() + 7 * dayMs),
    createdBy: actor,
    updatedBy: actor,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });
  return link.token;
}

test.describe("subcontractor upload link", () => {
  test.skip(!mongoUri, "MONGODB_URI is required to seed upload link requests.");

  test.beforeAll(async () => {
    await mongoose.connect(mongoUri!);
  });

  test.afterAll(async () => {
    await mongoose.connection.collection("documentrequests").deleteMany({ organizationId });
    await mongoose.disconnect();
  });

  test("a valid link shows only its requested documents", async ({ page }) => {
    const token = await seedRequest({});
    await page.goto(`/upload/${token}`);
    await expectPage(page.getByRole("heading", { name: /Documents requested from/ })).toBeVisible();
    const items = page.getByRole("list", { name: "Requested documents" });
    await expect(items.getByText("Public Liability Insurance")).toBeVisible();
    await expect(items.getByText("Required")).toBeVisible();
    await expect(items.getByRole("button", { name: "Choose a PDF or image" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Add at least one document" })).toBeDisabled();
  });

  test("an expired link refuses uploads", async ({ page }) => {
    const token = await seedRequest({ expiresAt: new Date(Date.now() - dayMs) });
    await page.goto(`/upload/${token}`);
    await expectPage(
      page.getByRole("heading", { name: "This upload link has expired" }),
    ).toBeVisible();
    await expect(page.getByText("Public Liability Insurance")).toHaveCount(0);
  });

  test("a revoked link refuses uploads", async ({ page }) => {
    const token = await seedRequest({ status: "revoked", revokedAt: new Date() });
    await page.goto(`/upload/${token}`);
    await expectPage(
      page.getByRole("heading", { name: "This upload link is no longer active" }),
    ).toBeVisible();
    await expect(page.getByText("Public Liability Insurance")).toHaveCount(0);
  });
});

test("an unknown link is reported as invalid", async ({ page }) => {
  await page.goto(`/upload/${createLink().token}`);
  await expectPage(
    page.getByRole("heading", { name: "This upload link is invalid" }),
  ).toBeVisible();
});
