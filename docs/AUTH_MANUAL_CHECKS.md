# Authentication: manual checks

These checks are for a local development or staging environment. Account self-service APIs are available in production, but public launch should wait until these flows and edge rate limiting are verified.

## Before you start

- Configure local MongoDB and update `MONGODB_URI` in `.env.local`. Signup verification supports standalone MongoDB; password reset and invitation acceptance require a replica set or sharded deployment. Do not point these checks at production data.
- Configure `APP_URL` to the local address being used, `AUTH_SECRET`, and SMTP settings in `.env.local`. Restart the development server after changes. Use inboxes you control; these actions send real emails to the entered addresses.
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

## Staff invitations and tenant isolation

1. Sign in as a Company Admin and open the company workspace. Invite an email you control as Staff / Reviewer. Open the invitation email, create the account, and confirm it signs you in and offers a “Go to dashboard” button.
2. Use the dashboard button and confirm that only the assigned workspace is shown and the invitation form is not shown to the reviewer.
3. Reuse the invitation link. It must not create another membership. For an already registered user, sign in as the invited email and reopen the link before accepting it; then use the dashboard button to open the workspace.
4. Create a second company using a different email. As a user of the first company, attempt to open the second company's workspace URL. Access must be denied.

## Known limitations

- These flows have not been manually or automatically verified yet. Do not treat this document as proof they work.
- Production self-service endpoints are available. Edge rate limiting, production configuration, index provisioning, error handling, secure deployment and end-to-end security verification remain required before exposing them to public traffic.
- Workspace staff management includes role/status updates and revocation of pending invitations; verify these actions during the M2 team-management checks. Verification codes expire after 15 minutes and pending registrations after 7 days; invitation links expire after 48 hours; reset links expire after 30 minutes.
- Google sign-in is not included. SMTP connection verification does not prove email delivery or inbox placement.
