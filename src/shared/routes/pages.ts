const segment = (value: string) => encodeURIComponent(value);

export const pageRoutes = {
  workspace: "/workspace",
  workspaceForOrganization: (organizationId: string) => `/workspace/${segment(organizationId)}`,
  login: "/login",
  mfaSetup: "/mfa-setup",
  admin: "/admin",
} as const;
