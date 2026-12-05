# ECOMPEE V1 Sign-off Checklist

Use this as the single manual test and sign-off checklist for all V1 milestones. Run each scenario in the application, tick it only after observing the expected result, and record failures in the test run record. The [V1 Master Specification](./V1_MASTER_SPECIFICATION.md) controls product scope and detailed acceptance criteria.

**Status reviewed:** 3 December 2026. M1 and M2 are complete. M3 is marked complete per project-owner confirmation; its individual scenario results and run metadata have not been entered in this checklist. The M4 checklist is prepared, but implementation has not started. M5 has not started. Source code being present does not count as a passed manual check.

**Scope update:** Industry-based subcontractor, worker and checklist flows replaced trade-based flows on 3 December 2026. The affected M3 scenarios below are unchecked until observed against the updated implementation.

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

| Milestone                                                       | Status                               | Manual sign-off                                  |
| --------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------ |
| M1 — Approved product and Figma baseline                       | **Complete**                   | Complete per project owner                       |
| M2 — Platform, authentication, tenant roles and dashboards     | **Complete**                   | Complete per recorded checklist                  |
| M3 — Subcontractors, staff, workers, checklists and imports    | **Complete per project owner** | Scenario-level manual evidence not recorded here |
| M4 — Requests, uploads, reviews, expiry and training enquiries | **In progress**                | ECO-5 to ECO-10 in source; manual run pending    |
| M5 — Subscriptions, reports, operations and release            | **Not started**                | Placeholder scenarios below                      |

## M1 — Approved product and Figma baseline

- [X] Client-approved design baseline, role journeys and screen inventory recorded as complete.

## M2 — Platform, authentication, tenant roles and dashboards

### Account creation and verification

- [X] Sign up a new company with a new email; receive the verification email, enter the code, and reach the correct new workspace.
- [X] Confirm signup creates one user, one organization and one membership; refreshing or resubmitting does not create duplicates.
- [X] Enter a wrong, expired, resent and rate-limited verification code; each shows a clear result and does not verify the account.
- [X] Try a duplicate email; the response does not disclose whether another account exists and does not create another organization.
- [X] Resume a pending signup after requesting a new verification code; only the latest valid code succeeds.

### Login, logout and password reset

- [X] Sign in with a verified account and confirm it opens that account's workspace.
- [X] Try an incorrect password and an unverified account; access is refused with an understandable message.
- [X] Sign out, then revisit a protected page and a protected API; both require authentication again.
- [X] Complete password reset by email; the new password works, the old password fails, and the reset link cannot be reused.
- [X] Try an expired or invalid reset link; it does not change the password.

### Staff invitations and role permissions

- [X] As Company Admin, invite one Staff Reviewer and one Company Admin using separate email addresses; each receives the right invitation.
- [X] Accept each invitation and sign in; each account receives only the assigned role and correct company workspace.
- [X] Confirm an expired, revoked, reused or malformed invitation cannot add a member or grant access.
- [X] As Staff Reviewer, try to add/edit/archive subcontractors, manage staff, edit settings and import data; each restricted action is denied in the UI and by direct API request.
- [X] As Company Admin, perform the permitted staff and workspace-management actions successfully.
- [X] Confirm platform Super Admin access is separate from customer membership and does not automatically grant access to tenant evidence.

### Tenant isolation

- [X] Register or prepare Company A and Company B with different admin accounts; confirm each account sees only its own organization, staff and workspace data.
- [X] While signed in as Company A, open Company B's workspace URL; access is denied or the page is not found.
- [X] While signed in as Company A, call Company B's organization-scoped APIs for records, team, invitations and imports; each request is denied and reveals no Company B data.
- [X] Repeat direct URL and API checks as a Staff Reviewer; confirm the reviewer's role restrictions still apply.
- [X] Confirm changing a browser-supplied organization ID never changes the tenant resolved from the signed-in membership.

### Dashboards, navigation and setup

- [X] Confirm Admin, Company Admin and Staff Reviewer see the expected navigation and role-specific pages.
- [X] Check empty, loading and error states without fabricated customer data; confirm the layout at desktop, tablet and mobile widths.
- [X] Verify local/staging setup instructions, required secrets, database indexes/upgrades, HTTPS, error reporting and operational logs with the deployment owner.
- [X] Demonstrate signup, verification, login, invitation acceptance and cross-tenant denial against the configured MongoDB and staging environment.
- [X] Record the Super Admin protection decision, including MFA requirement and recovery procedure.

## M3 — Subcontractors, staff, workers, checklists and imports

**Milestone status:** Complete per project-owner confirmation on 3 December 2026. The scenario checkboxes below remain available for the detailed manual run record and have not been inferred from source-code review.

### Subcontractor records

- [ ] As Company Admin, add a subcontractor with company name, industry, contact, email, phone, address and notes; confirm it appears in the active list and detail page.
- [X] Search by company name, contact and worker; confirm matching records appear and non-matching records do not.
- [X] Edit the company and contact details; save, refresh and confirm the changes persist.
- [X] Archive a subcontractor; confirm it leaves the active list, appears in the archived view and remains readable as archived.
- [ ] Try to create a duplicate company in the same workspace; confirm a clear duplicate result and no second record.
- [X] As Company A, try to read or update Company B's subcontractor by direct URL/API; confirm denial and no data change.

### Worker records and staff separation

- [X] Add a worker to a selected active subcontractor; confirm the worker appears under that subcontractor and in the worker list.
- [ ] Refresh the worker record; confirm its subcontractor link, industry and role persist.
- [ ] Try a duplicate worker name under the same subcontractor; confirm it is reported without creating another worker.
- [ ] Try to create a worker with a missing, archived or other-tenant subcontractor ID; confirm validation/access denial and no orphan worker.
- [ ] Confirm workers are subcontractor people with no workspace login, while contractor staff appear only as workspace members.

### Requirement library and organization checklists

- [ ] As Super Admin, open `/admin/requirements`; confirm Construction, Manufacturing and Healthcare templates load.
- [ ] As Company Admin, add a custom industry; confirm it appears in the checklist and subcontractor/worker forms for this workspace only.
- [ ] Confirm another workspace cannot read or assign the custom industry, including through record APIs and import previews.
- [ ] Edit an industry's requirement names and company/worker evidence owners, reload the page, and confirm saved changes persist.
- [ ] As a contractor admin, open Checklists; confirm each built-in industry starts with an empty, tenant-owned checklist that can be configured for that organization.
- [ ] Open each industry checklist, edit requirement names and company/worker evidence owners, save and reload; confirm the organization itself has no industry setting.
- [ ] Confirm the three built-in industries and workspace-added custom industries are selectable, and no requirement row has a type code or industry selector.
- [ ] Change a requirement name and company-versus-worker evidence owner; save, refresh and confirm the template persists without setting a document expiry or renewal date.
- [ ] Confirm a Company Admin's checklist edits do not change another organization's checklist.
- [ ] As Staff Reviewer, try to create or edit a checklist through the UI and direct API; confirm denial.
- [ ] Review each workspace-configured industry checklist and its company/worker assignments with the client or a qualified construction adviser.
- [ ] Verify issuer, certificate number and issue date can be entered and retained for company-level and worker-level evidence metadata. Actual expiry is set per document during M4 review, not on this template.

### ECOMPEE CSV/XLSX imports

- [ ] Download each ECOMPEE template: staff roster, subcontractors, workers and requirements, in CSV and XLSX formats; confirm the industry columns and requirement fields match the selected import type.
- [ ] Complete a small valid template for each data type; upload it, preview row mappings and counts, then cancel; confirm cancellation creates no records or invitations.
- [ ] Preview valid subcontractor rows; confirm company/industry/contact/notes map correctly, explicitly confirm, then verify records and the result summary.
- [ ] Preview worker rows; confirm each maps to the named active subcontractor and retains company/worker distinction in requirement data.
- [ ] Preview requirement rows; confirm industry, document name and company-or-worker `evidence_scope` map correctly; requirement imports do not set evidence expiry.
- [ ] Preview staff rows; confirm each valid staff member is sent through the normal invitation flow and receives no imported password or active session.
- [ ] Include duplicate rows and existing matching records; confirm duplicates are listed, skipped and never overwrite existing data.
- [ ] Include malformed email, unsupported industry, invalid evidence scope and missing required fields; confirm row-specific errors explain the correction and block confirmation without partial record imports.
- [ ] Try an unsupported file type, a file over 10 MiB and a file over 5,000 data rows; confirm each is rejected with an understandable message.
- [ ] Confirm an expired or already-used preview cannot be applied twice; confirm a failed database transaction leaves no partial records.
- [ ] Confirm import history shows preview/confirmation, actor, time, row totals, duplicates, errors and completed outcome, scoped to the current organization.
- [ ] As Staff Reviewer and as a different organization, try to preview, confirm or read the import history; confirm denial.

### M3 sign-off

- [ ] Record the M3 tester, environment/URL, build/commit and test date above, then reconcile scenario results with the project-owner completion confirmation.
- [ ] Keep any evidence-metadata retest result, defects and retest dates with the manual run record.
- [X] Project owner confirmed M3 complete on 3 December 2026.

## M4 — Requests, uploads, reviews, expiry and training enquiries

**Status: In progress.** ECO-5 to ECO-10 are implemented in source; see the [Milestone 4 implementation notes](./MILESTONE_4_CHECKLIST.md) for ticket status, local test steps and the reminder decisions awaiting confirmation. ECO-11 to ECO-14 have not started. No scenario below is ticked until it is observed in a manual run.

### M4 clarification gate — agree before implementation

- [X] Product-owner decision: expiry is set on each evidence document during review from the submitted certificate, or explicitly marked no-expiry/lifetime. Requirement templates and imports do not determine or calculate expiry.
- [ ] Confirm which contractor/company roles can create, resend, renew and revoke requests, and which roles can review evidence.
- [ ] Confirm the recipient groups for company-level and worker-level 60-, 30- and 15-day and expiry reminders; map each record type to the correct contact and consent.
- [ ] Confirm request-link renewal/resend behavior, validity period, revocation behavior, and whether a link can accept multiple submissions or only one.
- [ ] Confirm supported upload formats, per-file size limits and any storage-region, retention or scanning requirements.
- [ ] Confirm reminder schedule customization boundaries, timezone, retry policy, duplicate handling, and how email delivery failures are shown and investigated.
- [ ] Confirm who may edit the training course list and whether it is global or organization-specific.
- [ ] Confirm the consent wording and exact training enquiry fields, including the required free-text details when “Other” is selected.
- [ ] Confirm which known certificate fields may be prefilled into a training enquiry and how a secure-link enquiry is bound to its authorized context. Prefill only stored metadata; OCR remains out of scope.
- [ ] Record the approved All Action Safety delivery route and the user-facing success/failure behavior. Confirm that an enquiry never creates a booking or provider account.

### Requests and secure links

- [ ] As an authorized Company Admin, create a company-evidence request for a valid active subcontractor; select only company-scope requirements and verify the recipient, message, expiry and request history.
- [ ] Create a worker-evidence request; verify the worker, parent subcontractor, worker-scope requirements, recipient and request history are correctly linked.
- [ ] Try to request evidence for an archived record, a mismatched requirement scope, a missing recipient or another tenant's record; confirm validation or authorization denial and no request is created.
- [ ] Confirm a new link has the approved default validity (seven days unless changed by the clarification gate), is securely generated, and exposes only the named request and permitted fields.
- [ ] Resend or renew a request using the approved behavior; confirm the prior link's status is handled as agreed and the request history records the actor and time.
- [ ] Revoke a request; confirm the link can no longer display request data or accept an upload, and the revocation is recorded.
- [ ] Open a valid link on desktop and mobile while signed out; confirm no ECOMPEE account is required and the page is usable with keyboard and screen-reader labels.
- [ ] Try an expired, revoked, altered, unrelated or cross-tenant link; confirm it cannot reveal request details, private files or unrelated records.
- [ ] Attempt repeat submission using the same link and follow the approved multiple-submission/single-submission rule; confirm there is no unintended duplicate evidence.

### Upload and private storage

- [ ] Upload each approved file type within the configured size limit; confirm the upload completes and the evidence is attached only to the requested company or worker requirement.
- [ ] Try an unsupported type, oversized file, empty file, malformed request and interrupted upload; confirm clear errors and that failed uploads do not appear as valid evidence.
- [ ] Confirm uploaded files are private, are not reachable through a public object URL, and each preview/download rechecks the link or authenticated user's permission and tenant scope.
- [ ] Confirm a secure link cannot be used to list, preview, replace or download files belonging to another request, worker, subcontractor or organization.
- [ ] Confirm successful uploads enter **Awaiting Review** with upload time and request linkage, and are never automatically marked Accepted.

### Metadata, review and replacement

- [ ] Keep requirement templates, starter data, forms and requirement import templates limited to required document name/type and company/worker scope; remove template-level no-expiry and renewal-month fields from the M4 behavior.
- [ ] Enter and edit issuer, certificate number and issue date for company and worker evidence; confirm scope, owner and date validation, then refresh and confirm persistence.
- [ ] During review/approval, set the actual expiry date shown on the submitted certificate, or explicitly mark the evidence no-expiry/lifetime; require exactly one of these choices before approval.
- [ ] Confirm the saved expiry/no-expiry decision belongs to that evidence record and is not inherited from its requirement template, a renewal-month value or an issue-date calculation.
- [ ] As an authorized reviewer, open the review queue and inspect only evidence allowed for that reviewer's organization and role.
- [ ] Accept a submission; confirm the decision, reviewer, timestamp and optional note are recorded and the decision history cannot be silently overwritten.
- [ ] Reject a submission with a required reason; confirm the reason is visible to the permitted users and the correct replacement flow is available.
- [ ] Try to review evidence as a role without review permission and through a direct API call; confirm both are denied.
- [ ] Upload replacement evidence after rejection or expiry; confirm the prior file and decision remain in history and the replacement returns to Awaiting Review.
- [ ] Try to alter or delete another tenant's evidence or decision history by changing a browser-supplied organization, request, worker or evidence ID; confirm denial and no data change.

### Expiry views, calendar and reminders

- [ ] Create controlled company-level and worker-level evidence dates; verify upcoming, due, overdue and expired states in lists, dashboard indicators and the dedicated expiry calendar.
- [ ] Confirm evidence marked no-expiry/lifetime does not appear as expiring and does not schedule reminders; confirm changing a requirement template does not alter existing evidence expiry.
- [ ] Verify calendar date boundaries and reminder timing using controlled dates and the approved timezone, including leap-day/month-end behavior where applicable.
- [ ] Verify one reminder at each configured 60-, 30- and 15-day point and on expiry, sent to the approved recipient groups for company and worker evidence.
- [ ] Retry or replay reminder processing; confirm duplicate-safe delivery and that delivery outcomes are recorded without duplicate reminders.
- [ ] Simulate email delivery failure; confirm the failure is observable and retryable per the approved policy without changing evidence status or losing the reminder.
- [ ] Confirm users cannot see another organization's expiry data, reminder history, recipients or evidence through the UI or direct API.

### Consent-based training enquiry

- [ ] Submit an enquiry from an authenticated contractor workspace; verify consent, selected course, “Other” details, contact information and trainee count follow the approved field rules.
- [ ] Submit an enquiry from a valid subcontractor secure-link context; confirm it is tied to that authorized context and only approved known certificate metadata is prefilled.
- [ ] Try submitting without consent, without required fields, with an invalid course, or with “Other” and no required free text; confirm clear validation and no enquiry is sent.
- [ ] Confirm the enquiry reaches the approved All Action Safety route with only the approved fields and a traceable outcome.
- [ ] Simulate delivery failure and retry; confirm a clear user result, an investigable failure record and no duplicate enquiry.
- [ ] Confirm the flow does not create a training booking, provider account, or unapproved user access.

### Roles, tenant isolation and regression

- [ ] As Company Admin, complete permitted request, upload, review, metadata, calendar and enquiry actions; confirm each action is persisted through the API.
- [ ] As Staff Reviewer, verify only approved review actions are available; request management, settings and other restricted actions are hidden or denied in the UI and denied by direct API calls.
- [ ] Repeat request, upload, preview/download, review, calendar and enquiry isolation checks across two organizations and between company-level and worker-level records.
- [ ] Verify loading, empty, success, validation, service failure, retry and revoked/expired-link states on desktop, tablet and mobile.
- [ ] Run the agreed auth, permissions, tenant-isolation, upload, review, reminder and regression checks in the configured staging environment; record the build/commit and results.

### M4 sign-off

- [ ] Complete the clarification gate and record the approved decisions before implementation sign-off.
- [ ] Complete the request, secure upload, metadata, review, replacement, expiry/calendar/reminder and training-enquiry scenarios above.
- [ ] Record defects, retests, environment, build/commit, tester and test date.
- [ ] Obtain client acceptance before marking M4 complete.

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

- [ ] Filter reports by subcontractor, worker, industry, status and date; confirm totals match exactly the visible rows.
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
