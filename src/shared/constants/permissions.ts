import type { UserRole } from "@/shared/types/tenant";

export const permissions = [
  "workspace:access",
  "organization:read",
  "organization:manage",
  "compliance:read",
  "compliance:manage",
  "documents:read",
  "documents:review",
  "documents:manage",
  "reports:read",
  "users:invite",
] as const;

export type Permission = (typeof permissions)[number];

const rolePermissions: Record<Exclude<UserRole, "platform_super_admin">, readonly Permission[]> = {
  contractor_admin: permissions,
  contractor_reviewer: [
    "workspace:access",
    "documents:read",
    "documents:review",
  ],
};

/** Platform administrators receive no customer-tenant permissions by default. */
export function hasPermission(role: UserRole, permission: Permission): boolean {
  return role !== "platform_super_admin" && rolePermissions[role].includes(permission);
}
