import { createHash, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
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

async function useDefaultUploadRules(page: Page) {
  await page.route("**/api/v1/upload-links/*", async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    const response = await route.fetch();
    const body = await response.json();
    if (body.data?.request)
      body.data.request.uploadRules = {
        allowedTypes: ["application/pdf", "image/jpeg", "image/png"],
        maxFileSizeMb: 10,
      };
    return route.fulfill({ response, json: body });
  });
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
    await useDefaultUploadRules(page);
    const token = await seedRequest({});
    await page.goto(`/upload/${token}`);
    await expectPage(page.getByRole("heading", { name: /Documents requested from/ })).toBeVisible();
    const items = page.getByRole("list", { name: "Requested documents" });
    await expect(items.getByText("Public Liability Insurance")).toBeVisible();
    await expect(items.getByText("Required")).toBeVisible();
    await expect(items.getByRole("button", { name: "Choose a PDF or image" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Add at least one document" })).toBeDisabled();
  });

  test.describe("on a phone", () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

    test("a phone can choose a PDF, remove it and is stopped from adding other files", async ({
      page,
    }) => {
      await useDefaultUploadRules(page);
      const token = await seedRequest({});
      await page.goto(`/upload/${token}`);
      await expectPage(
        page.getByRole("heading", { name: /Documents requested from/ }),
      ).toBeVisible();
      const pageFits = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      );
      expect(pageFits).toBe(true);

      const chooser = page.getByLabel("Choose a file for Public Liability Insurance", {
        exact: true,
      });
      await chooser.setInputFiles({
        name: "insurance.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("%PDF-1.4\n%ECOMPEE test file\n"),
      });
      await expect(page.getByText("insurance.pdf")).toBeVisible();
      await expect(page.getByRole("button", { name: "Submit 1 document" })).toBeEnabled();

      await page.getByRole("button", { name: "Remove insurance.pdf" }).click();
      await expect(page.getByRole("button", { name: "Add at least one document" })).toBeDisabled();

      await chooser.setInputFiles({
        name: "notes.docx",
        mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        buffer: Buffer.from("not a supported file"),
      });
      await expect(page.getByText(/^Choose a .* file\.$/)).toBeVisible();
      await expect(page.getByRole("button", { name: "Add at least one document" })).toBeDisabled();

      await chooser.setInputFiles({
        name: "huge.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.alloc(26 * 1024 * 1024, 1),
      });
      await expect(page.getByText(/larger than \d+ MB/)).toBeVisible();
      await expect(page.getByRole("button", { name: "Add at least one document" })).toBeDisabled();
    });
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
