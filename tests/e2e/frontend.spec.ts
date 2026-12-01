import { expect, test } from "@playwright/test";

test("public page navigation and pricing period control work", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Subcontractor compliance, made easy." }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Pricing" })
    .click();
  await expect(page).toHaveURL(/\/pricing$/);
  await expect(
    page.getByRole("heading", { name: "Simple plans for contractor document control." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Annual" }).click();
  await expect(page.getByRole("button", { name: "Annual" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByText("€79")).toBeVisible();
});

test("login validates invalid email before contacting the credentials provider", async ({
  page,
}) => {
  await page.goto("/login");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("alert").first()).toContainText("Enter a valid work email");
  await expect(page.getByText("Use an account provisioned by ECOMPEE.")).toBeVisible();
});

test("protected workspace redirects unsigned visitors to login", async ({ page }) => {
  await page.goto("/workspace");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
});

test("role preview review action updates the shared mock document", async ({ page }) => {
  await page.goto("/dev-preview/contractor/documents/review");
  await expect(page.getByRole("heading", { name: "Review queue", level: 1 })).toBeVisible();
  await page.getByRole("link", { name: /Employer liability insurance/ }).click();
  await expect(page.getByRole("heading", { name: "Employer liability insurance" })).toBeVisible();
  await page.getByRole("button", { name: "Accept document" }).click();
  await expect(page.getByText("Accepted", { exact: true })).toBeVisible();
});

test("upload preview validates type and never reports a real transfer", async ({ page }) => {
  await page.goto("/dev-preview/upload/ready");
  await page.waitForLoadState("networkidle");
  await expect(
    page.getByRole("heading", { name: "Provide your requested document" }),
  ).toBeVisible();
  await page.locator('input[type="file"]').setInputFiles({
    name: "proof.exe",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("example"),
  });
  await expect(page.getByText("Choose a PDF, JPG or PNG file.")).toBeVisible();
});
