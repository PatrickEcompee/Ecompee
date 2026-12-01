export type OrganizationId = string;

/** Every customer-owned persisted record must carry this field. */
export interface TenantScopedRecord {
  organizationId: OrganizationId;
}

export type UserRole = "platform_super_admin" | "contractor_admin" | "contractor_reviewer";
export type PlatformRole = Extract<UserRole, "platform_super_admin">;

export interface OrganizationMembership {
  organizationId: OrganizationId;
  role: Exclude<UserRole, "platform_super_admin">;
}

export interface AuthenticatedActor {
  userId: string;
  role: UserRole;
  memberships: readonly OrganizationMembership[];
}
