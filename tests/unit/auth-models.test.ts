import { describe, expect, it } from "vitest";
import { OrganizationMembership } from "@/backend/modules/organizations/models/membership";
import { User } from "@/backend/modules/users/models/user";

describe("authentication data models", () => {
  it("does not select password hashes by default and uniquely indexes email", () => {
    expect(User.schema.path("passwordHash").options.select).toBe(false);
    expect(User.schema.indexes()).toContainEqual([{ email: 1 }, { unique: true }]);
    expect(User.schema.indexes()).toContainEqual([
      { platformRole: 1 },
      {
        unique: true,
        partialFilterExpression: { platformRole: "platform_super_admin" },
      },
    ]);
  });

  it("uniquely associates a user with one organization membership", () => {
    expect(OrganizationMembership.schema.indexes()).toContainEqual([
      { organizationId: 1, userId: 1 },
      { unique: true },
    ]);
  });
});
