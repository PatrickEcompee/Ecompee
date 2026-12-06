import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

if (!process.env.MONGODB_URI && existsSync(".env.local")) process.loadEnvFile(".env.local");
const mongoUri = process.env.MONGODB_URI;
const expectPage = expect.configure({ timeout: 30_000 });

const organizationId = new mongoose.Types.ObjectId();
const adminId = new mongoose.Types.ObjectId();
const reviewerId = new mongoose.Types.ObjectId();
const subcontractorId = new mongoose.Types.ObjectId();
const tag = randomBytes(6).toString("hex");
const password = randomBytes(18).toString("base64url");
const emails = {
  admin: `training-admin-${tag}@example.test`,
  reviewer: `training-reviewer-${tag}@example.test`,
};

async function signIn(page: Page, email: string) {
  await page.goto("/login", { waitUntil: "networkidle" });
  await expect(async () => {
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/workspace/, { timeout: 20_000 });
  }).toPass({ timeout: 120_000 });
  await page.waitForLoadState("networkidle");
}

test.describe("training enquiry", () => {
  test.skip(!mongoUri, "MONGODB_URI is required to seed the training workspace.");
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    await mongoose.connect(mongoUri!);
    const db = mongoose.connection;
    const now = new Date();
    const passwordHash = await bcrypt.hash(password, 10);
    await db.collection("users").insertMany(
      [
        { _id: adminId, name: "Training Admin", email: emails.admin },
        { _id: reviewerId, name: "Training Reviewer", email: emails.reviewer },
      ].map((user) => ({
        ...user,
        passwordHash,
        sessionVersion: 0,
        status: "active",
        platformRole: null,
        createdAt: now,
        updatedAt: now,
      })),
    );
    await db.collection("organizations").insertOne({
      _id: organizationId,
      name: "Training Test Workspace",
      status: "active",
      ownerUserId: adminId,
      createdAt: now,
      updatedAt: now,
    });
    await db.collection("organizationmemberships").insertMany([
      {
        organizationId,
        userId: adminId,
        role: "contractor_admin",
        status: "active",
        createdAt: now,
        updatedAt: now,
      },
      {
        organizationId,
        userId: reviewerId,
        role: "contractor_reviewer",
        status: "active",
        createdAt: now,
        updatedAt: now,
      },
    ]);
    await db.collection("subcontractors").insertOne({
      _id: subcontractorId,
      organizationId,
      name: "Halton Electrical Ltd",
      normalizedName: "halton electrical ltd",
      industry: "construction",
      contact: "Marcus Halton",
      email: "halton@example.test",
      status: "active",
      createdBy: adminId,
      updatedBy: adminId,
      createdAt: now,
      updatedAt: now,
    });
  });

  test.afterAll(async () => {
    const db = mongoose.connection;
    await db.collection("trainingenquiries").deleteMany({ organizationId });
    await db.collection("subcontractors").deleteMany({ organizationId });
    await db.collection("organizationmemberships").deleteMany({ organizationId });
    await db.collection("organizations").deleteOne({ _id: organizationId });
    await db.collection("users").deleteMany({ _id: { $in: [adminId, reviewerId] } });
    await mongoose.disconnect();
  });

  test("an admin sends a consented enquiry from a subcontractor and sees the confirmation", async ({
    page,
  }) => {
    let sentBody: Record<string, unknown> | null = null;
    await page.route(`**/api/v1/organizations/${organizationId}/training-enquiries`, (route) => {
      sentBody = route.request().postDataJSON();
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          data: {
            enquiry: {
              id: new mongoose.Types.ObjectId().toString(),
              course: "Scaffolding Inspection",
              company: "Halton Electrical Ltd",
              traineeCount: 3,
            },
          },
        }),
      });
    });

    await signIn(page, emails.admin);
    await page.goto(`/workspace/${organizationId}/subcontractors/${subcontractorId}`);
    await page.getByRole("link", { name: "Arrange training" }).click();
    await expectPage(
      page.getByRole("heading", { name: "Arrange training", level: 1 }),
    ).toBeVisible();
    await expectPage(page.getByLabel("Company")).toHaveValue("Halton Electrical Ltd");

    const send = page.getByRole("button", { name: "Send training enquiry" });
    await expect(send).toBeDisabled();

    await page.getByLabel("Course", { exact: true }).selectOption("Other");
    await page.getByLabel("Contact name").fill("Aoife Byrne");
    await page.getByLabel("Email").fill("aoife@example.test");
    await page.getByLabel("Location").fill("Dublin 2 site");
    await page.getByLabel("Trainee count").fill("3");
    await page.getByRole("checkbox").check();
    await send.click();
    await expect(page.getByText("Enter the course name.")).toBeVisible();
    expect(sentBody).toBeNull();

    await page.getByLabel("Course name").fill("Scaffolding Inspection");
    await send.click();

    const confirmation = page.getByRole("status");
    await expectPage(
      confirmation.getByRole("heading", { name: "Training enquiry received" }),
    ).toBeVisible();
    await expect(confirmation).toContainText("Course: Scaffolding Inspection");
    await expect(confirmation).toContainText("Company: Halton Electrical Ltd");
    await expect(confirmation).toContainText("Trainees: 3");
    expect(sentBody).toMatchObject({
      course: "Other",
      otherCourse: "Scaffolding Inspection",
      company: "Halton Electrical Ltd",
      contactName: "Aoife Byrne",
      email: "aoife@example.test",
      location: "Dublin 2 site",
      consent: true,
      subcontractorId: subcontractorId.toString(),
    });

    await page.getByRole("button", { name: "Send another enquiry" }).click();
    await expect(page.getByRole("button", { name: "Send training enquiry" })).toBeDisabled();
  });

  test("a staff reviewer cannot send an enquiry", async ({ page }) => {
    await signIn(page, emails.reviewer);
    const response = await page.request.post(
      `/api/v1/organizations/${organizationId}/training-enquiries`,
      {
        data: {
          course: "Safe Pass",
          company: "Halton Electrical Ltd",
          contactName: "Training Reviewer",
          email: "reviewer@example.test",
          location: "Dublin",
          traineeCount: 1,
          consent: true,
        },
      },
    );
    expect(response.status()).toBe(403);
    expect(
      await mongoose.connection.collection("trainingenquiries").countDocuments({ organizationId }),
    ).toBe(0);
  });
});
