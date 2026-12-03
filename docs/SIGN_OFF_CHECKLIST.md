# ECOMPEE V1 Sign-off Checklist

Use this as the single manual test and sign-off checklist for all V1 milestones. Run each scenario in the application, tick it only after observing the expected result, and record failures in the test run record. The [V1 Master Specification](./V1_MASTER_SPECIFICATION.md) controls product scope and detailed acceptance criteria.

**Status reviewed:** 2 December 2026. M1 is marked complete as confirmed by the project owner. M2 and M3 are still in progress; M4 and M5 have not started. Source code being present does not count as a passed manual check.

## Test run record

- **Tester:** ____________________
- **Environment / URL:** ____________________
- **Build / commit:** ____________________
- **Test date:** ____________________

If a scenario fails, leave its checkbox empty and record the issue and retest here.

| Scenario | Expected / actual result or defect | Retest date | Passed |
| -------- | ---------------------------------- | ----------- | ------ |
|          |                                    |             |        |
|          |                                    |             |        |
|          |                                    |             |        |

## Milestone status

| Milestone                                                       | Status                      | Manual sign-off                |
| --------------------------------------------------------------- | --------------------------- | ------------------------------ |
| M1 — Approved product and Figma baseline                       | **Complete**          | Complete per project owner     |
| M2 — Platform, authentication, tenant roles and dashboards     | **In progress**       | Pending manual scenarios below |
| M3 — Subcontractors, staff, workers, checklists and imports    | **Under development** | Pending manual scenarios below |
| M4 — Requests, uploads, reviews, expiry and training enquiries | **Not started**       | Placeholder scenarios below    |
| M5 — Subscriptions, reports, operations and release            | **Not started**       | Placeholder scenarios below    |

## M1 — Approved product and Figma baseline

- [X] Client-approved design baseline, role journeys and screen inventory recorded as complete.

## M2 — Platform, authentication, tenant roles and dashboards

### Account creation and verification

- [X] Sign up a new company with a new email; receive the verification email, enter the code, and reach the correct new workspace.
- [X] Confirm signup creates one user, one organization and one membership; refreshing or resubmitting does not create duplicates.
- [X] Enter a wrong, expired, resent and rate-limited verification code; each shows a clear result and does not verify the account.
- [X] Try a duplicate email; the response does not disclose whether another account exists and does not create another organization.
- [ ] Resume a pending signup after requesting a new verification code; only the latest valid code succeeds.

### Login, logout and password reset

- [ ] Sign in with a verified account and confirm it opens that account's workspace.
- [ ] Try an incorrect password and an unverified account; access is refused with an understandable message.
- [ ] Sign out, then revisit a protected page and a protected API; both require authentication again.
- [ ] Complete password reset by email; the new password works, the old password fails, and the reset link cannot be reused.
- [ ] Try an expired or invalid reset link; it does not change the password.

### Staff invitations and role permissions

- [ ] As Company Admin, invite one Staff Reviewer and one Company Admin using separate email addresses; each receives the right invitation.
- [ ] Accept each invitation and sign in; each account receives only the assigned role and correct company workspace.
- [ ] Confirm an expired, revoked, reused or malformed invitation cannot add a member or grant access.
- [ ] As Staff Reviewer, try to add/edit/archive subcontractors, manage staff, edit settings and import data; each restricted action is denied in the UI and by direct API request.
- [ ] As Company Admin, perform the permitted staff and workspace-management actions successfully.
- [ ] Confirm platform Super Admin access is separate from customer membership and does not automatically grant access to tenant evidence.

### Tenant isolation

- [ ] Register or prepare Company A and Company B with different admin accounts; confirm each account sees only its own organization, staff and workspace data.
- [ ] While signed in as Company A, open Company B's workspace URL; access is denied or the page is not found.
- [ ] While signed in as Company A, call Company B's organization-scoped APIs for records, team, invitations and imports; each request is denied and reveals no Company B data.
- [ ] Repeat direct URL and API checks as a Staff Reviewer; confirm the reviewer's role restrictions still apply.
- [ ] Confirm changing a browser-supplied organization ID never changes the tenant resolved from the signed-in membership.

### Dashboards, navigation and setup

- [ ] Confirm Admin, Company Admin and Staff Reviewer see the expected navigation and role-specific pages.
- [ ] Check empty, loading and error states without fabricated customer data; confirm the layout at desktop, tablet and mobile widths.
- [ ] Verify local/staging setup instructions, required secrets, database indexes/upgrades, HTTPS, error reporting and operational logs with the deployment owner.
- [ ] Demonstrate signup, verification, login, invitation acceptance and cross-tenant denial against the configured MongoDB and staging environment.
- [ ] Record the Super Admin protection decision, including MFA requirement and recovery procedure.

## M3 — Subcontractors, staff, workers, checklists and imports

### Subcontractor records

- [ ] As Company Admin, add a subcontractor with company name, trade, contact, email, phone, address and notes; confirm it appears in the active list and detail page.
- [ ] Search by company name, contact and worker; confirm matching records appear and non-matching records do not.
- [ ] Edit the company and contact details; save, refresh and confirm the changes persist.
- [ ] Archive a subcontractor; confirm it leaves the active list, appears in the archived view and remains readable as archived.
- [ ] Try to create a duplicate company in the same workspace; confirm a clear duplicate result and no second record.
- [ ] As Company A, try to read or update Company B's subcontractor by direct URL/API; confirm denial and no data change.

### Worker records and staff separation

- [ ] Add a worker to a selected active subcontractor; confirm the worker appears under that subcontractor and in the worker list.
- [ ] Refresh the worker record; confirm its subcontractor link, trade and role persist.
- [ ] Try a duplicate worker name under the same subcontractor; confirm it is reported without creating another worker.
- [ ] Try to create a worker with a missing, archived or other-tenant subcontractor ID; confirm validation/access denial and no orphan worker.
- [ ] Confirm workers are subcontractor people with no workspace login, while contractor staff appear only as workspace members.

### Requirement library and organization checklists

- [ ] As Super Admin, open `/admin/requirements`; confirm the ECOMPEE starter trades and requirements load.
- [ ] Create a platform template, edit its trade and requirements, reload the page, and confirm saved changes persist; archive a template and confirm it no longer appears in the active library.
- [ ] As a contractor admin, open Checklists; confirm starter templates are available and can be customized for that organization.
- [ ] Change a requirement name/type, company-versus-worker evidence scope, expiry rule and renewal window; save, refresh and confirm all values persist.
- [ ] Confirm a Company Admin's checklist edits do not change another organization's checklist or the platform starter library.
- [ ] As Staff Reviewer, try to create or edit a checklist through the UI and direct API; confirm denial.
- [ ] Review the Irish starter baseline and company/worker assignments with the client or a qualified construction adviser.
- [ ] Verify issuer, certificate number, issue date and expiry date can be entered and retained for company-level and worker-level evidence metadata.

### ECOMPEE CSV/XLSX imports

- [ ] Download each ECOMPEE template: staff roster, subcontractors, workers and requirements, in CSV and XLSX formats; confirm the headers and instructions match the selected import type.
- [ ] Complete a small valid template for each data type; upload it, preview row mappings and counts, then cancel; confirm cancellation creates no records or invitations.
- [ ] Preview valid subcontractor rows; confirm company/contact/trade/notes map correctly, explicitly confirm, then verify records and the result summary.
- [ ] Preview worker rows; confirm each maps to the named active subcontractor and retains company/worker distinction in requirement data.
- [ ] Preview requirement rows; confirm trade, document name/type, company-or-worker `evidence_scope`, no-expiry and renewal period map correctly.
- [ ] Preview staff rows; confirm each valid staff member is sent through the normal invitation flow and receives no imported password or active session.
- [ ] Include duplicate rows and existing matching records; confirm duplicates are listed, skipped and never overwrite existing data.
- [ ] Include malformed email, unknown trade, invalid scope/type, missing required fields and invalid renewal values; confirm row-specific errors explain the correction and block confirmation without partial record imports.
- [ ] Try an unsupported file type, a file over 10 MiB and a file over 5,000 data rows; confirm each is rejected with an understandable message.
- [ ] Confirm an expired or already-used preview cannot be applied twice; confirm a failed database transaction leaves no partial records.
- [ ] Confirm import history shows preview/confirmation, actor, time, row totals, duplicates, errors and completed outcome, scoped to the current organization.
- [ ] As Staff Reviewer and as a different organization, try to preview, confirm or read the import history; confirm denial.

### M3 sign-off

- [ ] Complete the record, checklist, import, role and two-tenant scenarios above in the configured MongoDB environment.
- [ ] Resolve the evidence-metadata dependency and repeat its manual check.
- [ ] Record defects, retests and client acceptance before marking M3 complete.

## M4 — Requests, uploads, reviews, expiry and training enquiries

**Status: Not started.** These are placeholders from the M4 specification; add implementation-specific steps when the milestone begins.

### Requests and secure uploads

- [ ] Create a request for a company-level document; verify the recipient, selected requirements, message, expiry and request history.
- [ ] Create a request for a worker-level document; verify it is linked to the correct worker and subcontractor.
- [ ] Open a valid secure link on desktop and mobile without an ECOMPEE account; upload supported file types and confirm the request accepts only its listed documents.
- [ ] Try an expired, revoked, altered, reused or cross-tenant link; confirm it cannot expose or upload unrelated records.
- [ ] Try unsupported and oversized uploads; confirm clear rejection and no accepted evidence is created.
- [ ] Confirm every successful upload enters Awaiting Review and is never marked Accepted automatically.

### Review, replacement, expiry and calendar

- [ ] Accept a submission as an authorized reviewer; confirm reviewer, decision, timestamp and optional note appear in the immutable activity history.
- [ ] Reject a submission with a reason; confirm the reason is recorded and the correct replacement/request flow is available.
- [ ] Upload replacement evidence; confirm the earlier file and decision remain in history and the replacement returns to Awaiting Review.
- [ ] Set controlled expiry dates; verify due, overdue, upcoming and no-expiry states on the calendar and relevant dashboard/list views.
- [ ] Verify reminders at 60, 30 and 15 days and on expiry; confirm duplicate-safe scheduling, recipients, delivery outcomes and disabled/no-expiry behavior.
- [ ] Confirm users can only preview/download evidence permitted by their role and organization.

### Training enquiry

- [ ] Submit a consented training enquiry as an employer/contractor; confirm the course, contact details and trainee count in the success state.
- [ ] Submit from a valid subcontractor secure-link context; confirm only authorized known details are prefilled.
- [ ] Select a listed course and “Other”; verify the required free-text course detail and validation.
- [ ] Confirm the enquiry is sent through the approved route to All Action Safety and does not create a booking or training-provider account.
- [ ] Test email/provider failure; confirm the user sees a clear outcome and the failure can be investigated without losing or duplicating the enquiry.

### M4 sign-off

- [ ] Complete request, upload, review, replacement, expiry/reminder/calendar and training-enquiry scenarios with role and tenant checks.
- [ ] Record defects, retests and client acceptance before marking M4 complete.

## M5 — Subscriptions, reports, operational readiness and release

**Status: Not started.** Confirm pricing, infrastructure and operations decisions at the M5 clarification gate before running these scenarios.

### Plans, Stripe and usage caps

- [ ] Complete a Stripe test-mode subscription checkout; confirm the subscription belongs to the correct organization and the invoice/receipt is available through Stripe.
- [ ] Replay a webhook event; confirm idempotency prevents duplicate subscription or entitlement changes.
- [ ] Verify Starter caps of 10 subcontractors, 50 workers and 2 staff accounts; the next creation at each cap is blocked with a clear message.
- [ ] Verify Professional caps of 50 subcontractors, 250 workers and 10 staff accounts in the same way.
- [ ] Verify an approved Enterprise configuration uses its assigned custom caps; unauthorized users cannot change plan values or discounts.
- [ ] Confirm plan values come from central backend configuration and are enforced consistently in the UI and APIs.

### Reports and exports

- [ ] Filter reports by subcontractor, worker, trade, status and date; confirm totals match exactly the visible rows.
- [ ] Export the filtered report to CSV; verify the file opens, contains the expected fields/rows and excludes other organizations' data.
- [ ] Confirm a reviewer/admin sees only reports and exports allowed by their permissions.

### Production operations and release

- [ ] Verify production deployment, HTTPS, secret injection, private document storage and approved service regions.
- [ ] Run a database backup and restore exercise; confirm measured recovery meets the client-approved targets.
- [ ] Verify monitoring, error reporting, email delivery, worker scheduling and alert ownership with the operations owner.
- [ ] Complete security/regression checks for auth, role permissions, tenant isolation, imports, uploads, reviews, reminders, billing and reports.
- [ ] Deliver setup/index/upgrade instructions, runbook, recovery procedure and handover contacts.
- [ ] Close release-blocking client decisions and record the agreed support/ongoing operations responsibilities.

### M5 and V1 sign-off

- [ ] Complete M5 acceptance scenarios and record client acceptance.
- [ ] Confirm every M1–M5 sign-off section is complete, manual/security evidence is recorded and no release-blocking items remain.
- [ ] Record final V1 client approval below.

## Final V1 acceptance

- **Client / approver:** ____________________
- **Acceptance date:** ____________________
- **Outstanding conditions:** ____________________
