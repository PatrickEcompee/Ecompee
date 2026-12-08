const segment = (value: string) => encodeURIComponent(value);

export const pageRoutes = {
  workspace: "/workspace",
  workspaceForOrganization: (organizationId: string) => `/workspace/${segment(organizationId)}`,
  login: "/login",
  mfaSetup: "/mfa-setup",
  admin: "/admin",
  portal: "/portal",
  portalDocumentsFor: (search: string) => `/portal/requests?search=${segment(search)}`,
  portalDocumentReview: (portalId: string, documentId: string) =>
    `/portal/requests/review/${segment(portalId)}/${segment(documentId)}`,
  portalRequest: (requestId: string) => `/portal/requests/${segment(requestId)}`,
  portalWorkers: (portalId: string) => `/portal/workers/${segment(portalId)}`,
} as const;
