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
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").first()).toContainText("Enter a valid email address");
  await expect(page.getByText("Sign in with your email and password.")).toBeVisible();
});

test("protected workspace redirects unsigned visitors to login", async ({ page }) => {
  await page.goto("/workspace");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
});
