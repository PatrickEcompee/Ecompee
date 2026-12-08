export const auditActions = {
  "request.created": { label: "Document request sent", category: "Requests" },
  "request.revoked": { label: "Document request cancelled", category: "Requests" },
  "request.link_reissued": { label: "Upload link reissued", category: "Requests" },
  "document.uploaded": { label: "Document uploaded", category: "Uploads" },
  "document.accepted": { label: "Document accepted", category: "Reviews" },
  "document.rejected": { label: "Document rejected", category: "Reviews" },
  "document.details_updated": { label: "Document details updated", category: "Reviews" },
  "training.enquiry_sent": { label: "Training enquiry sent", category: "Training" },
  "training.enquiry_failed": { label: "Training enquiry not delivered", category: "Training" },
  "settings.uploads_updated": { label: "Upload settings changed", category: "Settings" },
  "settings.reminders_updated": { label: "Reminder settings changed", category: "Settings" },
  "settings.plan_prices_updated": { label: "Plan prices changed", category: "Settings" },
  "portal.invited": { label: "Portal invitation sent", category: "Portal" },
  "portal.invite_accepted": { label: "Portal invitation accepted", category: "Portal" },
  "portal.access_disabled": { label: "Portal access turned off", category: "Portal" },
  "portal.access_enabled": { label: "Portal access turned on", category: "Portal" },
  "portal.worker_shared": { label: "Worker shared by subcontractor", category: "Portal" },
  "portal.worker_unshared": { label: "Worker sharing stopped", category: "Portal" },
} as const;

export type AuditAction = keyof typeof auditActions;

export const auditActionNames = Object.keys(auditActions) as AuditAction[];

export const auditCategories = ["Requests", "Uploads", "Reviews", "Training", "Settings", "Portal"] as const;

export type AuditCategory = (typeof auditCategories)[number];

export const auditTargetTypes = {
  document_request: "Document request",
  document: "Document",
  training_enquiry: "Training enquiry",
  platform_settings: "Platform settings",
  subcontractor: "Subcontractor",
} as const;

export type AuditTargetType = keyof typeof auditTargetTypes;

export const auditActorTypes = ["user", "upload_link"] as const;

export type AuditActorType = (typeof auditActorTypes)[number];

export const auditRanges = { "7 days": 7, "30 days": 30, "90 days": 90, "All time": null } as const;

export type AuditRange = keyof typeof auditRanges;
