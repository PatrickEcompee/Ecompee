import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

if (!process.env.MONGODB_URI && existsSync(".env.local")) process.loadEnvFile(".env.local");
const mongoUri = process.env.MONGODB_URI;
const expectPage = expect.configure({ timeout: 30_000 });

const organizationId = new mongoose.Types.ObjectId();
const userId = new mongoose.Types.ObjectId();
const subcontractorId = new mongoose.Types.ObjectId();
const acceptId = new mongoose.Types.ObjectId();
const rejectId = new mongoose.Types.ObjectId();
const email = `review-${randomBytes(6).toString("hex")}@example.test`;
const password = randomBytes(18).toString("base64url");

function evidence(_id: mongoose.Types.ObjectId, requirementName: string, daysAgo: number) {
  return {
    _id,
    organizationId,
    requestId: new mongoose.Types.ObjectId(),
    requestItemId: new mongoose.Types.ObjectId(),
    ownerType: "company",
    subcontractorId,
    requirementId: new mongoose.Types.ObjectId(),
    requirementName,
    fileName: `${requirementName.toLowerCase().replace(/ /g, "-")}.pdf`,
    contentType: "application/pdf",
    size: 2048,
    status: "awaiting_review",
    scanStatus: "not_scanned",
    noExpiry: false,
    reviewHistory: [],
    uploadedAt: new Date(Date.now() - daysAgo * 86_400_000),
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

async function signIn(page: Page) {
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expectPage(page).toHaveURL(/\/workspace/);
  await page.waitForLoadState("networkidle");
}

test.describe("document review", () => {
  test.skip(!mongoUri, "MONGODB_URI is required to seed review documents.");
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    await mongoose.connect(mongoUri!);
    const db = mongoose.connection;
    const now = new Date();
    await db.collection("users").insertOne({
      _id: userId,
      name: "Review Tester",
      email,
      passwordHash: await bcrypt.hash(password, 10),
      sessionVersion: 0,
      status: "active",
      platformRole: null,
      createdAt: now,
      updatedAt: now,
    });
    await db.collection("organizations").insertOne({
      _id: organizationId,
      name: "Review Test Workspace",
      status: "active",
      ownerUserId: userId,
      createdAt: now,
      updatedAt: now,
    });
    await db.collection("organizationmemberships").insertOne({
      organizationId,
      userId,
      role: "contractor_admin",
      status: "active",
      createdAt: now,
      updatedAt: now,
    });
    await db.collection("subcontractors").insertOne({
      _id: subcontractorId,
      organizationId,
      name: "Halton Electrical Ltd",
      normalizedName: "halton electrical ltd",
      industry: "construction",
      contact: "Marcus Halton",
      email: "halton@example.test",
      status: "active",
      createdBy: userId,
      updatedBy: userId,
      createdAt: now,
      updatedAt: now,
    });
    await db
      .collection("evidencedocuments")
      .insertMany([
        evidence(acceptId, "Public Liability Insurance", 5),
        evidence(rejectId, "Safe Pass Card", 2),
      ]);
  });

  test.afterAll(async () => {
    const db = mongoose.connection;
    await db.collection("evidencedocuments").deleteMany({ organizationId });
    await db.collection("subcontractors").deleteMany({ organizationId });
    await db.collection("organizationmemberships").deleteMany({ organizationId });
    await db.collection("organizations").deleteOne({ _id: organizationId });
    await db.collection("users").deleteOne({ _id: userId });
    await mongoose.disconnect();
  });

  test("a reviewer accepts a document with its expiry date", async ({ page }) => {
    await signIn(page);
    await page.goto(`/workspace/${organizationId}/documents/review`);
    const queue = page.getByRole("list", { name: "Review queue" });
    await expectPage(queue.getByText("Public Liability Insurance")).toBeVisible();
    await expect(queue.getByText("Safe Pass Card")).toBeVisible();

    await queue.getByText("Public Liability Insurance").click();
    await expectPage(
      page.getByRole("heading", { name: "Public Liability Insurance", level: 1 }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Accept", exact: true }).click();

    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Accept document" }).click();
    await expect(dialog.getByRole("alert")).toContainText("expiry date");

    await dialog.getByLabel("Expiry date").fill("2029-11-17");
    await dialog.getByLabel("Issuer (optional)").fill("Allianz");
    await dialog.getByRole("button", { name: "Accept document" }).click();

    await expectPage(page.getByRole("dialog")).toHaveCount(0);
    const history = page.getByRole("list", { name: "Review history" });
    await expectPage(history.getByText("Accepted")).toBeVisible();
    await expect(history.getByText("by Review Tester")).toBeVisible();
    await expect(page.getByRole("button", { name: "Accept", exact: true })).toHaveCount(0);

    const stored = await mongoose.connection
      .collection("evidencedocuments")
      .findOne({ _id: acceptId });
    expect(stored).toMatchObject({
      status: "accepted",
      expiryDate: "2029-11-17",
      issuer: "Allianz",
    });
    expect(stored?.reviewedBy?.toString()).toBe(userId.toString());
    expect(stored?.reviewHistory).toHaveLength(1);
  });

  test("a reviewer rejects a document with a reason", async ({ page }) => {
    await signIn(page);
    await page.goto(`/workspace/${organizationId}/documents/${rejectId}`);
    await expectPage(page.getByRole("heading", { name: "Safe Pass Card", level: 1 })).toBeVisible();
    await page.getByRole("button", { name: "Reject", exact: true }).click();

    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Reject document" }).click();
    await expect(dialog.getByRole("alert")).toContainText("reason");

    await dialog.getByLabel("Reason (required)").fill("The card has expired.");
    await dialog.getByRole("button", { name: "Reject document" }).click();

    await expectPage(page.getByText("Rejection reason: The card has expired.")).toBeVisible();
    const history = page.getByRole("list", { name: "Review history" });
    await expect(history.getByText("Rejected")).toBeVisible();

    const stored = await mongoose.connection
      .collection("evidencedocuments")
      .findOne({ _id: rejectId });
    expect(stored).toMatchObject({ status: "rejected", rejectionReason: "The card has expired." });
    expect(stored?.expiryDate ?? "").toBe("");
  });
});
