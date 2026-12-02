const segment = (value: string) => encodeURIComponent(value);

export const apiRoutes = {
  admin: {
    requirementLibrary: "/api/v1/admin/requirements",
    requirementTemplateById: (id: string) => `/api/v1/admin/requirements/${segment(id)}`,
    requirementTemplate: (id: string) => `/api/v1/admin/requirements/${segment(id)}`,
  },
  auth: {
    acceptInvitation: "/api/v1/auth/accept-invitation",
    resendVerification: "/api/v1/auth/resend-verification",
    resumeRegistration: "/api/v1/auth/resume-registration",
    authAction: (action: string) => `/api/v1/auth/${segment(action)}`,
  },
  organization: (organizationId: string) => {
    const base = `/api/v1/organizations/${segment(organizationId)}`;
    return {
      subcontractors: (options?: { status?: "active" | "archived" }) =>
        withQuery(`${base}/subcontractors`, options),
      subcontractor: (id: string) => `${base}/subcontractors/${segment(id)}`,
      workers: (options?: { status?: "active" | "archived" }) =>
        withQuery(`${base}/workers`, options),
      worker: (id: string) => `${base}/workers/${segment(id)}`,
      requirements: () => `${base}/compliance/requirements`,
      requirementTemplate: (id: string) => `${base}/compliance/requirements/${segment(id)}`,
      evidence: (ownerType?: "company" | "worker", ownerId?: string) =>
        withQuery(`${base}/evidence`, { ownerType, ownerId }),
      imports: () => `${base}/imports`,
      import: (id: string) => `${base}/imports/${segment(id)}`,
      confirmImport: (id: string) => `${base}/imports/${segment(id)}/confirm`,
      importTemplate: (type: string, format: "csv" | "xlsx") =>
        withQuery(`${base}/imports/template`, { type, format }),
      invitations: () => `${base}/invitations`,
      invitation: (id: string) => `${base}/invitations/${segment(id)}`,
      teamMember: (id: string) => `${base}/team/${segment(id)}`,
    };
  },
} as const;

function withQuery(path: string, values?: Record<string, string | undefined>) {
  if (!values) return path;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value) query.set(key, value);
  const search = query.toString();
  return search ? `${path}?${search}` : path;
}
