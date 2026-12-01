import { describe, expect, it } from "vitest";
import { apiError, apiSuccess } from "@/backend/utils/api-response";

describe("API response conventions", () => {
  it("returns a typed success envelope and status", async () => {
    const response = apiSuccess({ id: "org-1" }, 201);
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ success: true, data: { id: "org-1" } });
  });

  it("returns a safe error envelope", async () => {
    const response = apiError("FORBIDDEN", "Access denied.", 403);
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      success: false,
      error: { code: "FORBIDDEN", message: "Access denied." },
    });
  });
});
