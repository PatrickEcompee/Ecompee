import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

if (!process.env.MONGODB_URI && existsSync(".env.local")) process.loadEnvFile(".env.local");
const mongoUri = process.env.MONGODB_URI;
const expectPage = expect.configure({ timeout: 30_000 });

const organizationId = new mongoose.Types.ObjectId();
const otherOrganizationId = new mongoose.Types.ObjectId();
const userId = new mongoose.Types.ObjectId();
const subcontractorId = new mongoose.Types.ObjectId();
const otherSubcontractorId = new mongoose.Types.ObjectId();
const dueSoonId = new mongoose.Types.ObjectId();
const email = `expiry-${randomBytes(6).toString("hex")}@example.test`;
const password = randomBytes(18).toString("base64url");

const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Dublin" });
function addDays(date: string, days: number) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}
function display(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Europe/Dublin",
  });
}
const dueSoonDate = addDays(today, 10);
const overdueDate = addDays(today, -3);
const laterDate = addDays(today, 100);

function accepted(
  values: {
    _id?: mongoose.Types.ObjectId;
    requirementName: string;
    expiryDate?: string;
    noExpiry?: boolean;
  },
  owner = { organizationId, subcontractorId },
) {
  return {
    _id: values._id ?? new mongoose.Types.ObjectId(),
    ...owner,
    requestId: new mongoose.Types.ObjectId(),
    requestItemId: new mongoose.Types.ObjectId(),
    ownerType: "company",
    requirementId: new mongoose.Types.ObjectId(),
    requirementName: values.requirementName,
    fileName: "evidence.pdf",
    contentType: "application/pdf",
    size: 2048,
    status: "accepted",
    scanStatus: "not_scanned",
    expiryDate: values.expiryDate ?? "",
    noExpiry: values.noExpiry ?? false,
    reviewHistory: [],
    uploadedAt: new Date(Date.now() - 40 * 86_400_000),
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

function statCard(page: Page, label: string) {
  return page.getByText(label, { exact: true }).first().locator("xpath=ancestor::div[2]");
}

test.describe("expiry calendar", () => {
  test.skip(!mongoUri, "MONGODB_URI is required to seed expiry documents.");
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    await mongoose.connect(mongoUri!);
    const db = mongoose.connection;
    const now = new Date();
    await db.collection("users").insertOne({
      _id: userId,
      name: "Expiry Tester",
      email,
      passwordHash: await bcrypt.hash(password, 10),
      sessionVersion: 0,
      status: "active",
      platformRole: null,
      createdAt: now,
      updatedAt: now,
    });
    await db.collection("organizations").insertMany([
      {
        _id: organizationId,
        name: "Expiry Test Workspace",
        status: "active",
        ownerUserId: userId,
        createdAt: now,
        updatedAt: now,
      },
      {
        _id: otherOrganizationId,
        name: "Other Expiry Workspace",
        status: "active",
        ownerUserId: new mongoose.Types.ObjectId(),
        createdAt: now,
        updatedAt: now,
      },
    ]);
    await db.collection("organizationmemberships").insertOne({
      organizationId,
      userId,
      role: "contractor_admin",
      status: "active",
      createdAt: now,
      updatedAt: now,
    });
    await db.collection("subcontractors").insertMany([
      {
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
      },
      {
        _id: otherSubcontractorId,
        organizationId: otherOrganizationId,
        name: "Other Tenant Builders",
        normalizedName: "other tenant builders",
        industry: "construction",
        contact: "Other Contact",
        email: "other@example.test",
        status: "active",
        createdBy: userId,
        updatedBy: userId,
        createdAt: now,
        updatedAt: now,
      },
    ]);
    await db
      .collection("evidencedocuments")
      .insertMany([
        accepted({ _id: dueSoonId, requirementName: "Method Statement", expiryDate: dueSoonDate }),
        accepted({ requirementName: "Public Liability Insurance", expiryDate: overdueDate }),
        accepted({ requirementName: "Tax Clearance", expiryDate: laterDate }),
        accepted({ requirementName: "Company Registration", noExpiry: true }),
        accepted(
          { requirementName: "Other Tenant Certificate", expiryDate: dueSoonDate },
          { organizationId: otherOrganizationId, subcontractorId: otherSubcontractorId },
        ),
      ]);
    await db.collection("expiryreminders").insertOne({
      organizationId,
      documentId: dueSoonId,
      expiryDate: dueSoonDate,
      stage: 15,
      recipientUserId: userId,
      status: "sent",
      attempts: 1,
      nextAttemptAt: now,
      lastError: "",
      sentAt: now,
      createdAt: now,
      updatedAt: now,
    });
  });

  test.afterAll(async () => {
    const db = mongoose.connection;
    const organizations = [organizationId, otherOrganizationId];
    await db.collection("expiryreminders").deleteMany({ organizationId: { $in: organizations } });
    await db.collection("evidencedocuments").deleteMany({ organizationId: { $in: organizations } });
    await db.collection("subcontractors").deleteMany({ organizationId: { $in: organizations } });
    await db.collection("organizationmemberships").deleteMany({ organizationId });
    await db.collection("organizations").deleteMany({ _id: { $in: organizations } });
    await db.collection("users").deleteOne({ _id: userId });
    await mongoose.disconnect();
  });

  test("shows due dates, reminder states and history for the signed-in workspace only", async ({
    page,
  }) => {
    await signIn(page);
    await page.goto(`/workspace/${organizationId}/documents/expiry`);
    await expectPage(
      page.getByRole("heading", { name: "Expiry calendar", level: 1 }),
    ).toBeVisible();

    await expectPage(statCard(page, "Due within 30 days")).toContainText("1");
    await expect(statCard(page, "Overdue")).toContainText("1");
    await expect(statCard(page, "Upcoming due dates")).toContainText("2");
    await expect(statCard(page, "No expiry")).toContainText("1");

    const nextDue = page.getByRole("list", { name: "Next due dates" });
    await expect(nextDue.getByText("Method Statement")).toBeVisible();
    await expect(nextDue.getByText("10d left")).toBeVisible();
    await expect(nextDue.getByText("Tax Clearance")).toBeVisible();

    const schedule = page.getByRole("table", { name: "Reminder schedule" });
    const row = schedule.getByRole("row").filter({ hasText: "Method Statement" });
    await expect(row).toContainText("Sent");
    await expect(row).toContainText("Scheduled");
    await expect(row).toContainText("Not sent");
    await expect(schedule).not.toContainText("Public Liability Insurance");

    const history = page.getByRole("list", { name: "Reminder history" });
    await expect(history).toContainText("15-day expiry reminder sent for Method Statement");
    await expect(history).toContainText("Public Liability Insurance marked expired");

    await expect(page.getByText("Other Tenant Certificate")).toHaveCount(0);
  });

  test("moves between months and marks due days", async ({ page }) => {
    await signIn(page);
    await page.goto(`/workspace/${organizationId}/documents/expiry`);
    await expectPage(
      page.getByRole("heading", { name: "Expiry calendar", level: 1 }),
    ).toBeVisible();

    if (dueSoonDate.slice(0, 7) !== today.slice(0, 7))
      await page.getByRole("button", { name: "Next month" }).click();
    await expect(page.getByLabel(`${display(dueSoonDate)}, 1 document due`)).toBeVisible();

    const month = (date: string) =>
      new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      });
    await page.getByRole("button", { name: "Next month" }).click();
    const shown = addDays(`${dueSoonDate.slice(0, 7)}-01`, 32);
    await expect(page.getByText(month(shown), { exact: true })).toBeVisible();
  });
});
