# Milestone 2 Checklist

**Scope:** Core platform, accounts, V1 roles and separate company dashboards, based on [Milestone 2 in the V1 Master Specification](./V1_MASTER_SPECIFICATION.md#milestone-2-platform-authentication-tenant-roles-and-dashboards). The master specification controls scope; this file tracks implementation evidence only.

**Status reviewed:** 1 December 2026. `[x]` means the implementation is present in the source; it does **not** mean the flow has passed an end-to-end check. `[ ]` means work, a decision, or acceptance evidence remains.

## 1. Platform foundation

- [X] Next.js App Router, Route Handlers, Auth.js, MongoDB/Mongoose models and a separate worker foundation are present.
- [X] MongoDB/Mongoose is the selected V1 database. Provider, region, backup and operational cost decisions remain open for Milestone 5.
- [ ] Document and provide a repeatable production schema/index setup and upgrade procedure. Production Mongoose auto-indexing is disabled.
- [ ] Configure a staging deployment workflow and provide a stable staging URL.
- [ ] Provide staging environment setup instructions and verify secrets are injected outside source control.
- [ ] Configure HTTPS/TLS, error reporting and operational logs in staging.

## 2. Authentication and account protection

- [X] Email/password sign-in, session checks, sign-out routes and role-aware entry routing are present.
- [X] Company signup, email-code verification, resend and pending-registration resume endpoints are present.
- [X] Forgot-password and reset-password pages and endpoints are present.
- [X] Staff invitation acceptance and team invitation/member-management UI and APIs are present.
- [X] Super Admin bootstrap and platform-role checks are present.
- [ ] Manually complete signup with a new email; confirm the verification email arrives, the code verifies, and one user, organization and membership are created.
- [ ] Confirm wrong, expired, resent and rate-limited verification codes show understandable results and do not create duplicate accounts.
- [ ] Confirm duplicate-email signup does not reveal whether an account exists.
- [ ] Confirm verified login succeeds; wrong-password and unverified login are refused; unverified login resumes verification; sign-out blocks protected routes.
- [ ] Complete password reset by email. Confirm the new password works, the old one fails, and expired/reused links fail without changing the password.
- [ ] Invite a reviewer and a company admin; accept each invitation, sign in, verify the assigned role, and confirm reused, expired and revoked invitation links fail safely.
- [ ] Recheck invitation acceptance against the configured local MongoDB. The latest reported local result was `POST /api/v1/auth/accept-invitation 503` with `MongoServerError`; this remains unresolved until a successful manual run.
- [ ] Configure and verify credential-login rate limiting before enabling self-service on a production-configured environment. Current auth self-service endpoints deliberately return `503` when `NODE_ENV=production`.
- [ ] Record the privileged-account protection decision, including whether MFA is required and how recovery is handled.

## 3. Tenant separation and authorization

- [X] Organization and membership models exist, and workspace access is checked server-side against the signed-in user’s active membership and role.
- [X] Reviewer access is restricted from company-admin-only workspace sections.
- [ ] Register two separate test companies with different accounts and confirm each sees only its own workspace and user menu.
- [ ] As Company A, try Company B’s workspace URL and organization ID; confirm access is denied/not found.
- [ ] Repeat the cross-company check through every available organization-scoped API, including team and invitation endpoints.
- [ ] Confirm reviewers cannot invite/manage members or access company-admin-only sections; confirm company admins can perform the allowed actions.
- [ ] Add persistent audit-event recording for material account, team and platform actions. The Audit Logs UI exists, but no persistent audit-event model/service was found in the current source.

## 4. Dashboards and admin navigation

- [X] Role-specific admin and company/reviewer dashboard routes and navigation are present.
- [X] Dashboard metrics and lists use zero/empty states instead of seeded customer records.
- [ ] Confirm platform admin navigation matches the M2 route inventory; the editable requirement library is delivered in M3 per the V1 Master Specification.
- [ ] Review dashboard and navigation at desktop, tablet and mobile widths; confirm the company and reviewer views differ as intended.
- [ ] Keep M2 dashboard widgets as empty/placeholder data until real business modules are connected; do not use fabricated customer records.

## 5. Milestone 2 acceptance demonstration

- [ ] Two independent test companies can register, verify email and sign in.
- [ ] Each company lands in its own workspace and cannot access the other company through URLs or APIs.
- [ ] Contractor admin and restricted reviewer permissions are visibly and server-side different.
- [ ] Password-reset and email-confirmation journeys work end to end.
- [ ] Staging URL, source repository, database setup/index instructions and reproducible environment/README are available for review.
- [ ] Record test results, unresolved issues and client review/sign-off before marking Milestone 2 complete.

## Decisions and known verification gaps

- The historical implementation guide names PostgreSQL; the V1 Master Specification supersedes that choice and confirms MongoDB/Mongoose.
- Auth UI, API and service code being present is not proof of working flows. Verification-code provisioning previously returned a `503 missing_identifiers` in local testing; identifier recovery is now present in the code but still needs a fresh manual check.
- Invitation acceptance most recently returned a local `503 MongoServerError`, so the invitation acceptance checklist remains open.
- No tests or manual flows were run while preparing this checklist. Use it to record your own manual verification results.
