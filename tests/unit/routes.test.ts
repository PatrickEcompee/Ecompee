import { describe, expect, it } from "vitest";
import { apiRoutes } from "@/shared/routes/api";
import { pageRoutes } from "@/shared/routes/pages";

describe("route builders", () => {
  it("encodes organization and record segments in API routes", () => {
    expect(apiRoutes.organization("org/one").subcontractor("record one")).toBe(
      "/api/v1/organizations/org%2Fone/subcontractors/record%20one",
    );
  });

  it("builds the existing organization workspace path", () => {
    expect(pageRoutes.workspaceForOrganization("org/one")).toBe("/workspace/org%2Fone");
  });
});
