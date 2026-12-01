import { expect, test } from "@playwright/test";

test("public liveness endpoint reports application availability", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.ok()).toBeTruthy();
  expect(await response.json()).toMatchObject({ status: "ok", service: "ecompee" });
});

test("database readiness stays private when no authorization token is supplied", async ({
  request,
}) => {
  const response = await request.get("/api/internal/ready");
  expect(response.status()).toBe(404);
  expect(await response.json()).toEqual({
    success: false,
    error: { code: "FORBIDDEN", message: "Readiness check is unavailable." },
  });
});
