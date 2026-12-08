const segment = (value: string) => encodeURIComponent(value);

export const apiRoutes = {
  auth: {
    preAuth: "/api/v1/auth/pre-auth",
    acceptInvitation: "/api/v1/auth/accept-invitation",
    resendVerification: "/api/v1/auth/resend-verification",
    resumeRegistration: "/api/v1/auth/resume-registration",
    authAction: (action: string) => `/api/v1/auth/${segment(action)}`,
  },
  user: {
    me: "/api/v1/users/me",
    password: "/api/v1/users/me/password",
    mfa: {
      status: "/api/v1/users/me/mfa",
      enrollment: "/api/v1/users/me/mfa/enrollment",
      confirmEnrollment: "/api/v1/users/me/mfa/enrollment/confirm",
      recoveryCodes: "/api/v1/users/me/mfa/recovery-codes",
      disableMfa: "/api/v1/users/me/mfa/disable",
    },
  },
  admin: {
    userMfaReset: "/api/v1/admin/users/mfa-reset",
    settings: "/api/v1/admin/settings",
    uploadSettings: "/api/v1/admin/settings/uploads",
    reminderSettings: "/api/v1/admin/settings/reminders",
    planPricing: "/api/v1/admin/settings/plans",
    auditLogs: (range: string) => withQuery("/api/v1/admin/audit-logs", { range }),
  },
  portalDocument: (portalId: string, documentId: string) => {
    const base = `/api/v1/portal/access/${segment(portalId)}/documents/${segment(documentId)}`;
    return {
      detail: () => base,
      review: () => `${base}/review`,
      preview: () => `${base}/preview`,
      download: () => `${base}/download`,
    };
  },
  portalDocumentRequests: (portalId: string) =>
    `/api/v1/portal/access/${segment(portalId)}/requests`,
  portalWorkers: (portalId: string) => `/api/v1/portal/access/${segment(portalId)}/workers`,
  portalWorker: (portalId: string, workerId: string) =>
    `/api/v1/portal/access/${segment(portalId)}/workers/${segment(workerId)}`,
  portalRequest: (requestId: string) => {
    const base = `/api/v1/portal/requests/${segment(requestId)}`;
    return {
      request: () => base,
      documents: () => `${base}/documents`,
      completeDocument: (documentId: string) => `${base}/documents/${segment(documentId)}/complete`,
    };
  },
  uploadLink: (token: string) => {
    const base = `/api/v1/upload-links/${segment(token)}`;
    return {
      request: () => base,
      documents: () => `${base}/documents`,
      completeDocument: (documentId: string) => `${base}/documents/${segment(documentId)}/complete`,
    };
  },
  organization: (organizationId: string) => {
    const base = `/api/v1/organizations/${segment(organizationId)}`;
    return {
      subcontractors: (options?: { status?: "active" | "archived" }) =>
        withQuery(`${base}/subcontractors`, options),
      subcontractor: (id: string) => `${base}/subcontractors/${segment(id)}`,
      subcontractorPortal: (id: string) => `${base}/subcontractors/${segment(id)}/portal`,
      workers: (options?: { status?: "active" | "archived" }) =>
        withQuery(`${base}/workers`, options),
      worker: (id: string) => `${base}/workers/${segment(id)}`,
      requirements: () => `${base}/compliance/requirements`,
      industries: () => `${base}/compliance/industries`,
      industry: (id: string) => `${base}/compliance/industries/${segment(id)}`,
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
      requests: () => `${base}/requests`,
      request: (id: string) => `${base}/requests/${segment(id)}`,
      revokeRequest: (id: string) => `${base}/requests/${segment(id)}/revoke`,
      reissueRequest: (id: string) => `${base}/requests/${segment(id)}/reissue`,
      documentDownload: (id: string) => `${base}/documents/${segment(id)}/download`,
      documents: () => `${base}/documents`,
      reviewQueue: () => `${base}/documents?view=review`,
      expiryCalendar: () => `${base}/documents?view=expiry`,
      dashboard: () => `${base}/documents?view=dashboard`,
      notifications: () => `${base}/notifications`,
      trainingEnquiries: () => `${base}/training-enquiries`,
      billing: () => `${base}/billing`,
      billingCheckout: () => `${base}/billing/checkout`,
      billingPortal: () => `${base}/billing/portal`,
      document: (id: string) => `${base}/documents/${segment(id)}`,
      documentReview: (id: string) => `${base}/documents/${segment(id)}/review`,
      documentPreview: (id: string) => `${base}/documents/${segment(id)}/preview`,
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
