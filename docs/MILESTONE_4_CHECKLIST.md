# Milestone 4 — Implementation Notes

M4 manual test steps and sign-off status are maintained in one place: the [V1 Sign-off Checklist, M4 section](./SIGN_OFF_CHECKLIST.md#m4--requests-uploads-reviews-expiry-and-training-enquiries). Tick scenarios there, not here.

This file records which M4 tickets are implemented, how to test them locally, and the decisions that still need confirmation.

## Ticket status

| Ticket | Scope                                                        | Source status | Main locations                                                                                                                                                                      |
| ------ | ------------------------------------------------------------ | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ECO-5  | Document requests and signed expiring upload links (backend) | Implemented   | `src/backend/modules/requests/`, `src/app/api/v1/organizations/[organizationId]/requests/`                                                                                          |
| ECO-6  | Request pages and email notifications (workspace UI)         | Implemented   | `src/frontend/features/workspace/requests-overview.tsx`, `request-documents-dialog.tsx`                                                                                             |
| ECO-7  | Private document storage and upload validation (backend)     | Implemented   | `src/backend/integrations/storage/r2.ts`, `src/backend/modules/documents/`, `src/app/api/v1/upload-links/`                                                                          |
| ECO-8  | No-login subcontractor upload page                           | Implemented   | `src/app/(external)/upload/[token]/page.tsx`, `src/frontend/features/upload/upload-request-page.tsx`                                                                                |
| ECO-9  | Reviewer queue and document detail (accept / reject)         | Implemented   | `documents-overview.tsx`, `document-detail.tsx`, `src/app/api/v1/organizations/[organizationId]/documents/`                                                                         |
| ECO-10 | Expiry reminders worker                                      | Implemented   | `src/workers/scheduler.ts`, `src/backend/modules/reminders/`                                                                                                                        |
| ECO-11 | Expiry calendar page and dashboard status counts             | Implemented   | `expiry-calendar.tsx`, `company-overview.tsx`, `reports-overview.tsx`, `notifications-overview.tsx`, `src/backend/modules/documents/service.ts`                                     |
| ECO-12 | Training enquiry to All Action Safety                        | Implemented   | `training-enquiry.tsx`, `src/backend/modules/training/`, `src/app/api/v1/organizations/[organizationId]/training-enquiries/`                                                        |
| ECO-13 | Admin settings for uploads and reminders, plus audit events  | Implemented   | `admin-settings.tsx`, `admin-screen.tsx` (audit logs), `src/backend/modules/platform-settings/`, `src/backend/modules/audit/`, `/api/v1/admin/settings`, `/api/v1/admin/audit-logs` |
| ECO-14 | Tenant isolation and acceptance tests                        | Not started   |                                                                                                                                                                                     |

## ECO-10 decisions awaiting confirmation

The V1 clarification gate for reminders is still open. ECO-10 uses the conservative defaults below, kept in one place (`src/backend/modules/reminders/schedule.ts`) so they can change without touching the worker:

| Decision           | Current default                                                                                                             |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| Recipients         | Active **Company Admin** members of the workspace. No emails to subcontractors, workers or reviewers.                       |
| Schedule           | 60, 30 and 15 days before expiry, and on the expiry day. The Super Admin can switch stages off platform-wide (ECO-13).      |
| Timezone           | `WORKER_TIMEZONE` (default `Europe/Dublin`); days are calendar days.                                                        |
| Missed runs        | If the worker was down, only the latest due stage is sent. An expired document still gets its expiry-day notice for 7 days. |
| Duplicates         | One record per document, expiry date, stage and recipient (unique index). Re-running the job never sends a stage twice.     |
| Email failure      | Recorded as `failed` with a short reason; retried every 60 minutes, up to 3 attempts. Evidence status never changes.        |
| No-expiry evidence | Never reminded. Reminders are cancelled if the expiry changes, the document is no longer accepted or the admin leaves.      |
| Replaced evidence  | A document is not reminded when a newer accepted document exists for the same requirement and owner.                        |

Reminder records are stored in the `expiryreminders` collection. Their history will show on the expiry page in ECO-11.

## ECO-12 decisions

| Decision           | Current choice                                                                                                     |
| ------------------ | ------------------------------------------------------------------------------------------------------------------ |
| Course list        | One central list in `src/shared/constants/training-courses.ts`, ending with **Other**. No editing screen in V1.    |
| "Other" course     | A required **Course name** text box (up to 120 characters).                                                        |
| Who can send       | Company Admin only, from the Training page or the subcontractor/worker detail pages.                               |
| Prefill            | Company name from the subcontractor the enquiry was opened from.                                                   |
| Secure upload link | Not included yet; follow-up once the team lead confirms how a link-based enquiry should work.                      |
| Recipient          | `ALL_ACTION_SAFETY_EMAIL`. Without it, or if the email fails, the user sees an error; the attempt is still stored. |

## ECO-13 decisions

| Decision          | Current choice                                                                                                                                           |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Who can change    | Super Admin only. Settings are platform-wide and stored in the `platformsettings` collection; defaults apply until the first save.                       |
| Upload file types | PDF, JPG and PNG (at least one). DOCX is not offered because the server's file check does not support it.                                                |
| Upload size       | 1 to 25 MB per file; default 10 MB. Applies to new uploads through secure request links.                                                                 |
| Reminder stages   | 60, 30, 15 days before and on the expiry date; each can be switched off, at least one stays on. Reminders already queued are still sent.                 |
| Audit events      | Request sent, cancelled or reissued; document uploaded, accepted, rejected or details updated; training enquiry sent or not delivered; settings changed. |
| Audit detail      | Summary only: time, workspace name, actor name, action and target type. No file names, document titles, worker names, reasons, emails or links.          |
| Audit page        | `/admin/audit-logs`, Super Admin only, newest 500 events for the chosen range.                                                                           |

## Local test setup

1. `.env.local` must contain MongoDB, Auth, R2 (`R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`) and Resend values (`RESEND_API_KEY`, `RESEND_FROM_EMAIL`).
2. The R2 bucket CORS policy must allow `http://localhost:3000` with methods `PUT, GET, HEAD` and header `Content-Type`.
3. Start the app with `npm run dev`, and sign in as a Company Admin of a test workspace.
4. Send request emails only to mailboxes you own.

## How to test each ticket locally

**ECO-5 / ECO-6 — Requests**

1. Open **Subcontractors**, choose an active subcontractor, then **Request documents**. Select company documents, add a message and send.
2. Open **Requests**; the request shows as Sent with its expiry date. The recipient receives the email with the upload link.
3. Repeat from a worker's detail page for worker documents.
4. Resend or revoke the request from **Requests**; a revoked link must stop working.

**ECO-7 / ECO-8 — Upload page**

1. Open the emailed link in a private browser window (no sign-in).
2. Check it on a phone width as well as desktop.
3. Choose a PDF, JPG or PNG for one or more documents and press **Submit**. Each submitted document shows **Awaiting review**.
4. Try a `.docx` file, a file over the size limit and an empty file; each shows an error and nothing is stored.
5. Open an expired, revoked or edited link; it shows the matching message and accepts no uploads.

**ECO-9 — Review**

1. Open **Review Queue**; the uploaded documents are listed, oldest first.
2. Open one. The secure preview shows the file and **Download** saves it.
3. **Accept**: the dialog requires an expiry date or **No expiry**. After accepting, the history shows who accepted it and when.
4. **Reject**: a reason is required. The upload link shows the reason and lets the subcontractor upload a replacement, which returns to Awaiting Review.
5. **Edit details** on an accepted document; the correction is added to the history.
6. Sign in as a Staff Reviewer and repeat the review steps; then confirm a reviewer cannot manage requests.

**ECO-10 — Reminders**

1. Accept a test document with an expiry date exactly 60 days from today.
2. Run `npm run worker:run-once`. The output line `reminders.run` shows `scheduled` and `sent` counts, and the Company Admin receives one email.
3. Run it again; nothing is sent a second time.
4. Test other stages without waiting, using a controlled date (not allowed in production):
   `npm run worker:run-once -- --date=YYYY-MM-DD`, for example 30 days, 15 days and 0 days before the expiry date.
5. Accept another document with **No expiry**; it never appears in the counts.
6. For continuous running, set `WORKER_ENABLED=true` and run `npm run worker:dev`; the job runs at start-up and then every hour.

## Automated checks

| Command                                                                               | Covers                                                                                           |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `npm test`                                                                            | Unit tests, including request, upload, review and reminder rules                                 |
| `npx vitest run tests/unit/expiry-reminders.test.ts`                                  | Reminder stages, controlled dates, duplicates, retries, cancellation                             |
| `npm run test:e2e -- tests/e2e/upload-link.spec.ts tests/e2e/document-review.spec.ts` | Upload link states, accept and reject in the browser                                             |
| `npm run test:e2e -- tests/e2e/expiry-calendar.spec.ts`                               | Expiry calendar counts, reminder states, history, month navigation and tenant isolation          |
| `npm run test:e2e -- tests/e2e/training-enquiry.spec.ts`                              | Training form, consent, "Other" course, confirmation and reviewer denial (no real email is sent) |
| `npm run lint` and `npm run typecheck`                                                | Code style and types                                                                             |

The end-to-end tests create their own temporary workspace and remove it afterwards. They need `MONGODB_URI` and a running app.
