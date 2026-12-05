# ECOMPEE V1 Master Specification

**Status:** Working baseline for product, design, engineering and milestone acceptance  
**Updated:** 3 December 2026
**Authority:** This is the single source of truth for V1 scope. Replace superseded scope notes rather than maintaining competing copies.

## 1. Purpose and scope rule

This document defines what ECOMPEE V1 must deliver, milestone by milestone, and the decisions that must be obtained before the related work begins. It incorporates the Developer Implementation Guide, the pre-development clarification answers, and the latest project-owner direction.

Deliver the agreed V1 product and keep its foundations modular and configurable so later capabilities can be added without rebuilding core records or authorization. A future-ready design does not authorize building a deferred feature early. If the client requests new behavior beyond this baseline, record its scope, cost and schedule impact before implementation.

**Approved scope change, 3 December 2026:** Replace trade/activity classification with industry classification on subcontractor and worker records. Construction, Manufacturing and Healthcare are the shared V1 built-in industries; each Company Admin may add workspace-specific industries. Custom industries, records and checklist templates remain isolated to that workspace. Requirement templates are grouped by industry; each requirement contains its name and evidence owner (company or worker). Remove requirement type codes and per-requirement industry fields. The organization/workspace itself has no industry field. Existing trade-based data migrates to Construction, while existing requirement rows retain one of the supported industry classifications when present. ECOMPEE does not provide starter requirement templates; Company Admins define their own checklist requirements. Schedule/cost impact must be recorded in milestone tracking.

The separate [Post-V1 and Pre-V2 Roadmap](./POST_V1_PRE_V2_ROADMAP.md) contains deferred capabilities. This master specification controls their V1 status.

## 2. Product definition

ECOMPEE is a multi-tenant B2B SaaS product, initially for Irish construction contractors. It helps a contractor manage its own staff, subcontractors and workers; define evidence requirements; request and receive documents through secure links; record human review decisions; track expiry; send reminders; and manage subscription access.

V1 is a responsive web application. Subcontractors and their workers do not have separate accounts. They may submit requested evidence through scoped, time-limited upload links. The product records evidence and human decisions; it does not certify legal compliance or automatically decide whether a document is legally sufficient.

## 3. Confirmed decisions

| Topic                 | V1 decision                                                                                                                                                                                                                                                                                               |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Database              | MongoDB with Mongoose is the selected database and persistence layer. Do not use PostgreSQL for V1. Production provider, region, backup plan and costs are decided at the operations gate before production.                                                                                              |
| Initial market        | Irish construction, with subcontractor and worker records classified under built-in industries (Construction, Manufacturing, Healthcare) or workspace-specific industries added by Company Admins. Industry is not stored on the organization. ECOMPEE does not provide a starter requirement library. |
| Company employees     | Contractor/company employees are ECOMPEE workspace staff accounts, invited by a company administrator and assigned a basic V1 role.                                                                                                                                                                       |
| Subcontractor workers | Workers belong to a subcontractor record and have an industry. They are not contractor workspace staff, do not receive an ECOMPEE login or workspace role in V1, and may be named as evidence subjects.                                                                                     |
| V1 roles              | ECOMPEE Super Admin, Company Admin and Staff Reviewer. Company Admin manages the tenant; Staff Reviewer has the restricted review permissions approved for V1. Fine-grained five-role RBAC is deferred.                                                                                                   |
| Plan limits           | Starter: 10 subcontractors, 50 workers and 2 staff accounts. Professional: 50 subcontractors, 250 workers and 10 staff accounts. Enterprise: custom limits.                                                                                                                                               |
| Plan configuration    | Keep limits, prices, discounts and entitlements centrally configurable on the backend. Do not expose plan-limit editing in the admin UI in V1 or scatter values across UI components. The exact backend update procedure is a Milestone 5 clarification.                                                  |
| Subscription invoices | Invoicing means invoices/receipts for ECOMPEE subscriptions handled through Stripe. V1 does not include a separate customer-invoicing module.                                                                                                                                                             |
| Imports               | CSV/Excel import is in V1. It must support agreed, documented import formats. Source-specific competitor migration and file attachments require the import decision gate before Milestone 3.                                                                                                              |
| Expiry calendar       | A dedicated expiry calendar is in V1, in addition to lists, dashboard summaries and reminders.                                                                                                                                                                                                            |
| Training enquiry      | V1 provides a consent-based enquiry to All Action Safety for employers/contractors and subcontractors, including a secure-link entry. Include an editable course list with “Other” and prefill from existing expiring-certificate metadata. Keep this separate from training booking/provider management. |
| Upgrade boundary      | OCR/extraction, curated compliance content and advanced five-role RBAC belong in the separate post-V1 roadmap unless formally moved into V1 through an approved change.                                                                                              |
| Ownership             | ECOMPEE owns and controls source code, hosting, database and third-party accounts. Do not put live credentials in source or documentation.                                                                                                                                                                |

## 4. V1 goals and exclusions

### V1 goals

- Provide a secure sign-up, email verification, login, password reset, invitation and sign-out journey.
- Isolate each customer organisation in server-side authorization and tenant-scoped data access.
- Give Company Admin and Staff Reviewer distinct, enforced permissions and appropriate dashboards.
- Manage contractor staff accounts, subcontractors, their workers and configurable evidence requirements.
- Provide guided CSV/Excel import using agreed templates, with validation, preview, actionable errors and safe confirmation.
- Request evidence through secure, mobile-friendly links; privately store submissions; support manual metadata entry and human review.
- Track company-level and worker-level evidence, review history, reminders and expiry calendar.
- Send consent-based All Action Safety training enquiries under the agreed V1 rules.
- Manage Stripe subscription checkout, lifecycle, subscription invoices and centrally configured plan entitlements.
- Provide basic reporting, CSV export, platform administration, operational documentation and production handover.

### Out of V1 unless an authorised change is recorded

- Automatic OCR/AI extraction or automated legal/document adequacy decisions.
- ECOMPEE-provided starter requirement templates or curated compliance content. Built-in industries remain available, with blank workspace checklists configured by each Company Admin.
- Fine-grained Owner, Administrator, Compliance Manager, Standard Staff and Read-Only role set. V1 uses the basic role model above.
- Separate subcontractor/worker accounts, portals or native mobile applications.
- Training booking, scheduling, provider assignment, attendance and completion portal.
- Managed compliance administration, assigned-customer service queues or provider portal.
- A separate ECOMPEE-to-customer invoicing/accounting module, metered billing, or custom tax engine.
- Universal competitor connectors. Migration is limited to the sources and data formats agreed at the import gate.
- Legal certification, regulatory guarantees, or an unapproved third-party integration.

## 5. User roles and ownership boundaries

| Actor                | V1 access                                                                                                                                                                                  |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| ECOMPEE Super Admin  | Platform administration. No implicit access to customer document contents. Customer-document access requires a documented, authorized purpose and an audit event before access is enabled. |
| Company Admin        | Full permitted access to its own organization, staff, subcontractors, workers, requirements, requests, evidence, settings and subscription views. Cannot access another organization.      |
| Staff Reviewer       | Access only to its assigned tenant and the WORKSPACE pages Overview, Documents and Review Queue (including allowed document detail views). Cannot access Profile, Organization sections, other workspace pages, or Company Admin/platform-only actions. |
| Contractor employee  | An invited Company Admin or Staff Reviewer account in the contractor organization.                                                                                                         |
| Subcontractor        | A business/person record owned by a contractor organization; no login in V1. Receives scoped request links.                                                                                |
| Subcontractor worker | A worker record belonging to a subcontractor; no login or role in V1. May be the subject of worker-level evidence and reminders through agreed contacts.                                   |

Every tenant-owned record and file operation must resolve to an organization and verify the signed-in user's active membership and permission on the server. Hiding a link in the UI is not authorization.

## 6. Application structure and V1 routes

Use one modular Next.js App Router application. Parenthesized route groups organize code but do not appear in browser URLs. Route entry pages stay explicit; shared dashboard components may render reusable sections without collapsing distinct routes.

| Area                    | V1 route pattern                                                                                                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Marketing               | `/`, `/features`, `/how-it-works`, `/pricing`, `/contact`                                                                                                                       |
| Authentication          | `/login`, `/signup`, `/signup/verify`, `/forgot-password`, `/reset-password`, `/invite`                                                                                         |
| Platform administration | `/admin`, `/admin/customers`, `/admin/users`, `/admin/requirements`, `/admin/subscriptions`, `/admin/document-status`, `/admin/audit-logs`, `/admin/settings`, `/admin/profile` |
| Company workspace       | `/workspace` for workspace selection/entry; `/workspace/[organizationId]` for a tenant and its explicit section routes                                                          |
| Evidence upload         | `/upload/[token]` for a scoped external upload request; no subcontractor login                                                                                                  |
| APIs                    | Auth.js endpoints and versioned application endpoints under `/api/v1`                                                                                                           |

Organization sections include `/subcontractors`, `/workers`, `/team`, `/compliance` (requirements/checklists), `/requests`, `/documents`, `/documents/review`, `/documents/expiry` (expiry list and calendar view), `/reports`, `/training`, `/billing`, `/settings`, `/notifications` and `/profile`. Detail routes use stable record IDs (for example, `/workspace/[organizationId]/documents/[documentId]`). The current workspace path parameter is a MongoDB organization ID, not a human-readable slug. It selects a requested workspace but never proves access. If human-readable slugs are introduced later, server-side membership checks remain mandatory and existing links need a migration/redirect plan.

Each protected page and API independently checks session, active organization membership, role and permission.

## 7. Core records and lifecycle

The exact schema evolves with each milestone, but the ownership and separation below are V1 requirements:

- **User** and **Organization Membership** represent a person and their role in a contractor workspace.
- **Organization** owns its subscription, staff memberships, subcontractor records, checklist assignments, requests, submissions, reports and settings.
- **Subcontractor** belongs to one organization. **Worker** belongs to one subcontractor and organization; company evidence must not be confused with worker evidence.
- **Requirement Template** is a reusable starting point. **Assigned Requirement** is the tenant-specific requirement and must remain stable if a template later changes.
- **Document Request** scopes the recipient and permitted requirements. **Upload Link** is revocable, expires after the agreed seven-day default and grants access only to that request.
- **Submission** stores private file references and metadata. New or replacement submissions enter Awaiting Review.
- **Review Decision** stores accept/reject, reason, reviewer identity and time; decisions must not be silently overwritten.
- **Expiry Reminder/Event** records scheduled delivery and outcome with duplicate-safe processing. Non-expiring evidence has no expiry reminders.
- **Import Job** records source file, mapping/validation result, confirmation and outcome; failed imports must not leave partially created customer data without a clear recovery path.
- **Audit Event** records material account, membership, import, request, submission, review, expiry, billing and privileged platform access actions.

Evidence statuses distinguish Missing, Requested, Awaiting Review, Accepted, Rejected, Expiring, Expired and Not Applicable where relevant. An upload is not an acceptance. Only an authorized human review can accept or reject evidence.

## 8. Milestones, deliverables and acceptance

Milestone estimates below are inherited from the earlier delivery plan. CSV/Excel import is now V1 scope, so its source and attachment requirements may change Milestone 3 effort; confirm the estimate at the import gate before committing dates.

| Milestone                             |                                                                                                                             Prior estimate |
| ------------------------------------- | -----------------------------------------------------------------------------------------------------------------------------------------: |
| M1 — Figma baseline                   |                                                                                                                                1–1.5 weeks |
| M2 — Platform/auth/tenant roles       |                                                                                                                                1.5–2 weeks |
| M3 — Records/checklists/imports       |                                                                                              2–2.5 weeks; re-estimate after sample imports |
| M4 — Documents/review/expiry/training |                                                                                                                              About 2 weeks |
| M5 — Billing/reports/release          |                                                                                                                                1.5–2 weeks |
| Overall programme                     | 8–10 weeks planned; earlier engineering estimate was about 304 hours, excluding design. Rebaseline after the import and integration gates. |

### Milestone 1 — Approved product and Figma baseline

**Outcome:** Signed designs and a buildable V1 map for public pages, authentication, platform administration, company administration, staff review and upload journeys.

**Deliverables:**

- Approved responsive page inventory, navigation and role journeys for all V1 areas.
- Figma screens for company staff, subcontractors/workers, checklists/import, document requests/upload/review, reminders/calendar, reports, subscription billing and platform administration.
- Component, typography, responsive and accessibility guidance sufficient for implementation.
- Role and permission assumptions, empty/error/loading/success states, and data-entry/import feedback.

**Acceptance:** Client reviews and approves the Figma baseline; every V1 journey has a linked screen/state; V1 and deferred roadmap items are labelled distinctly.

**Clarification gate before M1 sign-off:** Confirm the exact V1 page/role inventory and the training enquiry screen states for workspace users and secure-link recipients. The actor groups and editable course list are already in scope. Record later design additions as changes rather than silent replacements.

### Milestone 2 — Platform, authentication, tenant roles and dashboards

**Outcome:** A staging-ready foundation with verified account journeys and isolated organization workspaces.

**Deliverables:**

- Next.js App Router application, versioned APIs, MongoDB/Mongoose models and a separately operated worker foundation.
- Signup, verification, login, logout, password reset, invitation acceptance and role-aware workspace routing.
- Organization and membership authorization, tenant-scoped query patterns and initial audit events.
- Company Admin and Staff Reviewer dashboards, navigation, profile and empty states; platform Super Admin dashboard and navigation.
- Basic V1 Company Admin/Staff Reviewer permission model; privileged platform access remains least privilege.
- Reproducible local/staging configuration, secrets handling, error reporting and operational setup documentation.

**Acceptance:** Two organizations can complete account setup and reach their own workspaces; direct URL/API attempts across tenants are denied; staff permissions differ from Company Admin; auth flows complete; staging and setup notes are available.

**Clarification gate before M2 auth work:** The user approved Staff Reviewer page access on 4 December 2026 as Overview, Documents and Review Queue only; confirm any remaining action-level permissions, MFA method/enforcement/recovery, privileged platform access procedure and login/rate-limit policy. The five-role advanced model remains deferred.

### Milestone 3 — Subcontractors, contractor staff, workers, checklists and imports

**Outcome:** A contractor can create and maintain its records and bring agreed legacy data into its workspace.

**Deliverables:**

- CRUD/search/archive for subcontractor company/person records and their contacts, industry and notes.
- Worker records linked to the correct subcontractor. Contractor employees remain workspace users, separate from subcontractor workers.
- Built-in industries Construction, Manufacturing and Healthcare, with blank checklist templates created per workspace; Company Admin can add workspace-specific industries and configure each industry's requirements. Custom industries and their templates are tenant-scoped. Each requirement contains its name and company/worker evidence owner; industry is inherited from its template.
- Customer-editable industry templates with company/worker evidence separation and requirement names only. Issuer, certificate number and issue date belong to the evidence record; actual expiry is also evidence-specific and is set during review from the submitted document, or marked no-expiry/lifetime. Templates do not set or calculate a document's expiry or renewal date.
- Guided CSV/XLSX import for agreed company staff roster, subcontractors, workers and checklist/template data, including sample templates, mapping/preview, validation, duplicate handling, actionable row errors and explicit confirmation before writes. Subcontractor, worker and requirement imports identify a built-in or workspace-specific industry; requirement rows contain a document name and company/worker evidence scope. Imports do not set document expiry. Imported staff are activated through the normal invitation/verification flow; passwords and active sessions are never migrated.
- Import outcome summary and audit history. Failed validation must not silently create partial or duplicate records.

**Acceptance:** Company Admin creates, edits, searches and archives records; worker/company evidence assignments remain distinct; accepted imports create the expected records; imported staff enter through the normal invitation/verification flow; invalid rows are explained and do not create hidden partial imports; cross-tenant checks pass.

**Clarification gate before M3 build starts:** The client has delegated the import template design to ECOMPEE; ECOMPEE will provide the client with its own templates. The initial implementation therefore supports ECOMPEE CSV/XLSX templates only, with no competitor-specific exports or document attachments. Engineering defaults for the first template set are: separate templates for staff roster, subcontractors, workers and requirements; Company Admin only; up to 10 MiB and 5,000 data rows per file; duplicate rows are skipped and reported without overwriting existing records; non-duplicate validation errors block confirmation; confirmation is explicit and transactional for record imports. Imported staff are created through the existing invitation flow and never receive migrated passwords or sessions. Source-specific mapping/cleanup beyond these templates is a separate change.

### Milestone 4 — Requests, uploads, reviews, expiry, calendar and training enquiries

**Outcome:** The evidence lifecycle works from request through decision, reminders and renewal.

**Deliverables:**

- Scoped, signed upload links with seven-day default validity; resend/renew and revoke controls; secure mobile upload without a subcontractor account.
- Private storage, type/size validation and server-side request/organization authorization for upload, preview and download.
- Manual document metadata entry/editing, authorized review queue, accept/reject with reason, replacement flow and immutable decision history.
- During review/approval, set expiry per submitted evidence from its certificate/document, or explicitly mark it no-expiry/lifetime. Do not derive expiry from a requirement template, renewal-month default or issue date. Expiry calendars and reminders use this evidence-level decision.
- Expiry lists, dashboard indicators and dedicated expiry calendar for applicable company-level and worker-level evidence.
- Duplicate-safe reminders at 60, 30 and 15 days before expiry and on expiry, with the agreed recipient groups and customizable settings.
- Consent-based All Action Safety enquiry available to employer/contractor users in their workspace and to subcontractors through a scoped secure-link entry. Include an editable course list with “Other” and prefill known details from an expiring certificate's stored metadata.

**Acceptance:** A valid scoped link accepts supported mobile files; expired/revoked/altered links cannot expose or upload unrelated data; every new submission awaits human review; each approved submission has either its document-specific expiry date or an explicit no-expiry/lifetime decision; replacement and decision history remain traceable; reminder/calendar states use the saved evidence-level expiry; workspace and secure-link users can submit a consented training enquiry, choose a listed course or “Other”, and send the approved fields to All Action Safety.

**Clarification gate before M4 training/reminder implementation:** Confirm that both employers/contractors and employees/subcontractors receive the agreed reminders; map company vs worker evidence to the right available contact and consent; define schedule customization boundaries and email failures; confirm link-renewal behavior and how a training request is bound to a secure-link context; decide which authorized role edits the course list and whether edits are global or organization-specific; confirm the exact “Other” free-text field and which stored certificate fields prefill. OCR remains deferred; prefilling uses existing confirmed metadata only.

### Milestone 5 — Subscriptions, reports, operational readiness and release

**Outcome:** V1 is deployable under ECOMPEE-controlled accounts, with subscription billing, repeatable operations and release evidence.

**Deliverables:**

- Stripe checkout, subscription lifecycle/webhooks and subscription invoices/receipts; no separate customer-invoicing product.
- Central backend plan configuration for the confirmed caps, prices, discounts and entitlements. No V1 admin UI for editing limits/prices/discounts; avoid hardcoding values in components. Enterprise limits are configured per approved agreement.
- Enforce plan caps consistently for 10/50/2 Starter and 50/250/10 Professional (subcontractors/workers/staff accounts); custom Enterprise limits.
- Basic tenant reports and CSV export; platform subscription/usage overview.
- Production deployment, private document storage, HTTPS, EU-region service decisions, backups/restore evidence, monitoring/error handling, email configuration and handover/runbook.
- Security and regression evidence for auth, role permissions, cross-tenant isolation, imports, uploads, review, reminders/calendar, billing and reporting.

**Acceptance:** Stripe subscription payment and webhook events update the correct organization without duplicate changes; plan caps and backend configuration behave consistently; subscription invoice is available via Stripe; tenant reports and exports match authorized records; production operations, backup/restore and handover are demonstrated.

**Clarification gate before M5 pricing/deployment work:** Confirm actual monthly/annual prices, discount mechanism and update procedure, Enterprise approval/contract path, Stripe account ownership, billing tax/VAT settings, provider selection and monthly budget, EU region, backup retention and recovery targets, encryption/MFA baseline, monitoring/on-call ownership and ongoing maintenance. Confirm the seven-day payment grace, read-only behavior, 30-day export and 90-day deletion rules then; keep these retention timings pending until the client and qualified privacy adviser approve them.

## 9. Plan configuration baseline

| Plan         | Subcontractors | Workers | Staff accounts | V1 billing position                                      |
| ------------ | -------------: | ------: | -------------: | -------------------------------------------------------- |
| Starter      |             10 |      50 |              2 | Stripe subscription; price to be approved before release |
| Professional |             50 |     250 |             10 | Stripe subscription; price to be approved before release |
| Enterprise   |         Custom |  Custom |         Custom | Contact/approved custom subscription configuration       |

Limits are confirmed as final for the current plan design. Store and enforce them from a central backend configuration source. V1 does not show plan editing controls in the platform admin UI. Discount values must also be centrally configurable; do not alter limits or discounts by editing multiple screens. Document the safe backend change and audit procedure before release.

## 10. V1 import contract

The V1 import option is a guided, user-controlled bulk import—not an open-ended migration consultancy or a universal integration to every competitor.

At minimum, the V1 import design must support agreed CSV/XLSX templates for subcontractor records, their workers, and checklist/template records. Import must validate before committing, show a preview and row-level errors, handle duplicates according to an approved rule, require confirmation, record who imported and when, and provide a result summary. Source-specific legacy exports and document attachments are supported only where the source mapping and effort have been agreed at the Milestone 3 gate.

## 11. Upgrade-ready architecture requirements

- Keep the application a modular monolith with clear boundaries between authentication, organizations, team, subcontractors/workers, requirements, documents, imports, reminders, training enquiries, billing and reporting.
- Use MongoDB/Mongoose consistently. Every tenant-owned record includes `organizationId`; indexes and schema evolution follow a documented production upgrade process.
- Persist plan values centrally and resolve entitlements through a shared backend service.
- Keep roles mapped to permissions so later advanced roles can be introduced without scattering role-name checks throughout routes and UI.
- Keep the supported industry catalogue and requirement templates configurable, while only shipping approved V1 content.
- Store requirement definitions separately from assigned tenant requirements and preserve historical submissions/reviews when templates change.
- Keep file objects private and use request-scoped token permissions; never treat possession of an organization ID as authorization.
- Use durable/idempotent job records for email/reminder processing, with retries and observable failures; do not depend on a single in-memory cron callback.
- Store document metadata and future extraction provenance separately. Future extraction output is untrusted until a human confirms it.
- Keep audit records for material security, import, review, reminder, subscription and privileged-access actions.

## 12. Release acceptance and client sign-off

V1 is complete only when all five milestone acceptance criteria pass, the V1 manual scenarios and security checks have evidence, the agreed production setup and handover are available, open release-blocking decisions are closed, and the client records acceptance. A feature present in source code is not accepted until its observable flow has been demonstrated.

The milestones and relevant clarification gates above are the project’s question schedule. Ask each question shortly before that milestone starts, capture the answer and owner in the decision log, and avoid reopening settled decisions unless scope or external constraints change.

## 13. Superseded source documents

- [Developer Implementation Guide](./DEVELOPER_IMPLEMENTATION_GUIDE.md) is retained as historical domain/background material only. Where it conflicts with this document, this V1 Master Specification controls.
- [Project Scope](./PROJECT_SCOPE.md) is a navigation pointer to this baseline; it is not a second scope authority.
- [Client Clarifications and Scope Decisions](./CLIENT_CLARIFICATIONS_AND_SCOPE_DECISIONS.md) is retained as a record of the questionnaire/answers; current decisions and gates are maintained here.
- [V1 Sign-off Checklist](./SIGN_OFF_CHECKLIST.md) is the single manual test and sign-off checklist for M1–M5. The [Milestone 2](./MILESTONE_2_CHECKLIST.md) and [Milestone 3](./MILESTONE_3_CHECKLIST.md) files are pointers retained for existing links.
