const segment = (value: string) => encodeURIComponent(value);

export const pageRoutes = {
  workspace: "/workspace",
  workspaceForOrganization: (organizationId: string) => `/workspace/${segment(organizationId)}`,
  login: "/login",
  admin: "/admin",
  devPreview: "/dev-preview",
} as const;
