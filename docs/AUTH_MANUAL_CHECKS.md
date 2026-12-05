# Authentication: manual checks

These checks are for a local development or staging environment. Account self-service APIs are available in production, but public launch should wait until these flows and edge rate limiting are verified.

## Before you start

- Configure local MongoDB and update `MONGODB_URI` in `.env.local`. Signup verification supports standalone MongoDB; password reset and invitation acceptance require a replica set or sharded deployment. Do not point these checks at production data.
- Configure `APP_URL` to the local address being used, `AUTH_SECRET`, a base64-encoded 32-byte `MFA_ENCRYPTION_KEY`, and SMTP settings in `.env.local`. Restart the development server after changes. Use inboxes you control; these actions send real emails to the entered addresses.
- Before production, run `npm run admin:mfa-indexes` against the intended database and verify the challenge and rate-limit TTL indexes exist. Production disables automatic Mongoose index creation.
- Run `npm run dev` and open the application. Use different email addresses for company admin and reviewer. The first Super Admin can be created separately using `npm run admin:bootstrap`.

## Company signup and verification

1. Open `/signup`. Confirm there is no Google sign-in button. Enter name, company, an email you control, and matching passwords of at least 6 characters (maximum 72 UTF-8 bytes). Submit.
2. Check that a six-digit verification code arrives. Open the verification link on screen, enter the same email and code, and submit. The account and company are created after successful verification.
3. Sign in at `/login` with the new email and password. Choose the company workspace and confirm the organization name is correct.
4. Try a wrong code and an expired code. A wrong or expired code must not create an account. After five incorrect attempts, the pending code must no longer work; wait for the 15-minute expiry before trying registration again.
5. Attempt signup with an already registered email. The response must not reveal whether the email is registered or create a second account.

## Login and sign out

1. Sign in with a verified account; confirm the workspace opens. Sign out using the workspace link.
2. Try an incorrect password and an unverified account. Neither should enter the workspace.
3. Attempt to access `/workspace` after signing out. It should redirect to login.

## Password reset

1. Open `/forgot-password`, submit a registered email and open the link received in its inbox. Submit a new password, then sign in with it.
2. The old password must no longer sign in. A previously signed-in protected session should require sign-in again.
3. Try the same reset link twice and an expired or altered link. Each must fail without changing the password.
4. Submit an unregistered email. The response should not disclose whether an account exists.

## Profile and account security

1. Sign in as a Super Admin and Company Admin owner. Open My Profile and confirm full name, job title, and contact number can be saved, while sign-in email is read-only. As a non-owner Company Admin, confirm only the WORKSPACE sidebar section is shown and `/workspace/[organizationId]/profile` is denied, including when entered directly.
2. Confirm the saved name appears in the profile and account navigation. Try a one-character name and a phone number with invalid characters or an out-of-range digit count; each must be rejected.
3. Change the password with an incorrect current password. The request must fail and the existing password must still work.
4. Change the password with the correct current password. Confirm the page signs out, the old password no longer works, the new password works, and other existing sessions require sign-in again.
5. As a Super Admin and Company Admin owner, set up MFA from Account Security. Scan the QR code in Google Authenticator or Microsoft Authenticator, confirm a valid code enables MFA, and confirm a wrong or expired setup code does not. Pending setup expires after 10 minutes and does not change ordinary sign-in unless a reset required reenrollment. Save the one-time recovery codes, sign out, and verify that password alone does not create a session.
6. Sign in with a TOTP code, then sign out and sign in with one recovery code. Reuse that code and confirm it fails. Try invalid factors across separate pre-auth tickets; after five failed factors in 15 minutes, a new ticket must not bypass the account limit.
7. Regenerate recovery codes with the current password and an existing factor. Confirm the prior codes stop working and the replacement set is shown once. Disable MFA with the current password and a valid factor; confirm existing sessions are revoked and password sign-in works again.
8. Confirm a non-owner Company Admin and a Staff Reviewer cannot open Profile or call MFA APIs directly. For a test owner account, have a Super Admin verify the request through the recorded owner contact, record the reference and reason, reset MFA, and confirm the owner is signed out and must enroll again before workspace access.
9. Confirm password challenges are generic for unknown accounts and that the MongoDB account limit blocks attempts after five failures in 15 minutes. Verify shared edge rate limiting is enabled in the deployment environment before public traffic.
10. On a transaction-capable replica-set staging database, verify successful MFA login and concurrent duplicate completion. Confirm a failed factor update does not commit challenge consumption or factor use.

## MFA operations recovery

1. Do not run break-glass recovery against production during routine checks. In a controlled environment, verify that `npm run admin:mfa-break-glass` requires a matching environment and database name, two distinct operator identities, a case/reference, a reason, and the exact typed confirmation.
2. Confirm the procedure records the primary operator, second approver, target account, reference, reason, and timestamps without logging passwords, TOTP secrets, recovery codes, or database credentials.

## Staff Reviewer workspace access

1. Sign in as a Staff Reviewer. Confirm the only sidebar section is WORKSPACE with Overview, Documents, and Review Queue. There is no Account/Profile or Organization section.
2. Open `/workspace/[organizationId]/workers`, `/workspace/[organizationId]/subcontractors`, `/workspace/[organizationId]/requests`, `/workspace/[organizationId]/compliance`, `/workspace/[organizationId]/reports`, `/workspace/[organizationId]/settings`, `/workspace/[organizationId]/notifications`, `/workspace/[organizationId]/profile`, and `/workspace/[organizationId]/documents/expiry` directly. Each must be denied. Open a different organization's workspace URL; access must also be denied.
3. Attempt reviewer-denied organization record, compliance, and reports APIs directly. Confirm they are forbidden; tenant-scoped document read/review operations remain restricted to the assigned organization and permitted review actions.

## Staff invitations and tenant isolation

1. Sign in as a Company Admin and open the company workspace. Invite an email you control as Staff / Reviewer. Open the invitation email, create the account, and confirm it signs you in and offers a “Go to dashboard” button.
2. Use the dashboard button and confirm that only the assigned workspace is shown and the invitation form is not shown to the reviewer.
3. Reuse the invitation link. It must not create another membership. For an already registered user, sign in as the invited email and reopen the link before accepting it; then use the dashboard button to open the workspace.
4. Create a second company using a different email. As a user of the first company, attempt to open the second company's workspace URL. Access must be denied.

## Known limitations

- The manual flows above still require execution in a controlled staging environment. Do not treat this document as proof they work.
- Production self-service endpoints are available. Edge rate limiting, production configuration, index provisioning, error handling, secure deployment and end-to-end security verification remain required before exposing them to public traffic.
- Workspace staff management includes role/status updates and revocation of pending invitations; verify these actions during the M2 team-management checks. Verification codes expire after 15 minutes and pending registrations after 7 days; invitation links expire after 48 hours; reset links expire after 30 minutes.
- Google sign-in is not included. SMTP connection verification does not prove email delivery or inbox placement.
