# ECOMPEE optional TOTP MFA design

## Intent

Give Super Admins and Company Admin owners an optional second factor using standard TOTP apps such as Google Authenticator and Microsoft Authenticator. An account that enables MFA must complete a valid authenticator or recovery-code challenge before receiving an Auth.js session.

## Goals

- Let Super Admins and Company Admin owners enroll and disable TOTP from their own Profile → Account Security.
- Enroll by showing a QR code and setup key, and enable only after the user proves possession with a valid code.
- Require the second factor at each new sign-in for enabled users, before Auth.js issues its normal session.
- Issue one-time recovery codes at successful enrollment, store only hashes, and let each code work once.
- Provide a support reset after identity verification, with an audit record; never reveal a TOTP secret or recovery code to support.
- Preserve current email/password authentication for users who have not enabled MFA.

## Non-goals and anti-goals

- MFA is optional for Super Admins and Company Admin owners. Non-owner Company Admins and Staff Reviewers are outside this phase.
- No SMS/email codes, passkeys, organization-wide enforcement setting, MFA management for another user, or customer-facing lost-device support flow.
- Do not issue an authenticated session after only a password for an MFA-enabled account.
- Do not store plaintext TOTP secrets or recovery codes, log them, or expose them in later profile reads.
- Do not add a placeholder toggle that claims MFA is active without completing enrollment and login enforcement.

## Approaches

1. **Two-step pre-auth challenge (selected):** verify the password, create a short-lived single-use pre-auth challenge, then verify TOTP or a recovery code before Auth.js creates the normal session. This keeps the existing Auth.js JWT session and gives MFA-enabled users a clear second step.
2. **Single form with password and TOTP together:** extend the Credentials form to submit both at once. This avoids a pre-auth challenge store, but asks users without MFA to see an irrelevant code field or requires extra account-state handling at login.
3. **Replace Auth.js credential sign-in with a custom session system:** provides full control of the challenge, but duplicates session/cookie responsibilities and raises migration risk without a need to replace the existing session layer.

The user selected the two-step approach. MFA will be optional for Super Admins and Company Admin owners, and lost-device recovery will use one-time recovery codes plus the agreed identity-checked, audited reset paths.

## Design

- Extend the user record with MFA enrollment state, an encrypted TOTP secret, activation timestamp, and hashed unused recovery codes. Keep enrollment-pending data separate from active MFA state so an abandoned setup never blocks password sign-in.
- Encrypt TOTP secrets at rest with authenticated encryption and a dedicated server-only key. Validate the key at the environment boundary; never expose it to the browser. The QR/otpauth payload is shown only to the signed-in user during enrollment and is not retained in logs.
- Add self-service MFA operations under the users domain. Route handlers validate with Zod, use common API envelopes and Node runtime, and act only on the authenticated user's own account. The profile service requires an eligible role (platform Super Admin or active owner Company Admin membership); no client-supplied user ID selects the target. Non-owner Company Admins cannot open Profile or manage MFA.
- Setup creates a time-limited pending secret and returns enrollment material only once to the signed-in user. A valid TOTP confirmation activates MFA and returns a newly generated set of recovery codes once. A failed or expired setup can be restarted without affecting sign-in.
- Use standards-compatible TOTP parameters (RFC 6238, six digits, 30-second period, small bounded clock-skew window). Google Authenticator and Microsoft Authenticator need no vendor-specific integration.
- Sign-in first verifies email/password and active account/membership status. It then creates a high-entropy, hashed, short-lived, single-use pre-auth challenge with bounded attempts. The browser completes that challenge with TOTP or one recovery code. Auth.js Credentials authorize consumes the challenge atomically, verifies the second factor for MFA-enabled accounts, and only then returns the user to issue the usual JWT session. Non-MFA accounts complete the same pre-auth ticket without a code so the endpoint does not need to reveal enrollment state before a correct password.
- Challenge verification must prevent replay, expire quickly, cap attempts, and use timing-safe comparisons where applicable. Apply shared edge and application-layer rate limits to password and MFA challenge endpoints. Do not rely on process-local limits for multi-instance production traffic.
- Disabling MFA requires a fresh password and a valid TOTP or unused recovery code. On success, clear active and pending MFA state, increment `sessionVersion` to revoke existing sessions, and record an account-security audit event. Re-enrollment also invalidates prior recovery codes.
- Recovery codes are generated with sufficient entropy, displayed once after enrollment, stored only as salted hashes, consumed atomically, and cannot be replayed. Users can regenerate codes only after re-authenticating with password plus TOTP or an unused recovery code; regeneration invalidates the old set.
- A signed-in Super Admin may reset an owner Company Admin's MFA only after independently verifying the request through the organization's recorded owner contact. Implement this as an explicit, least-privilege MFA-reset action; it does not grant access to company documents or other tenant data. Record actor, affected user, organization, action, timestamp, verification reference, reason, and request correlation ID.
- If the Super Admin is locked out, a designated ECOMPEE operations owner performs the reset outside the app under a two-person break-glass procedure. Record the operator, second approver, affected account, identity-check reference, reason, and timestamp in the security audit trail. This is an operational recovery path, not a new general-purpose in-app support role.
- Either reset clears the old TOTP secret and recovery codes, invalidates existing sessions, and marks the account as requiring new TOTP enrollment before returning to the workspace. The reset process never discloses customer documents, the old secret, or recovery codes.
- Existing development-only email-verification login must not bypass MFA for an already enrolled account. Such a user completes ordinary password-plus-MFA sign-in after verification.
- Add Profile → Account Security controls with states for not enabled, setup pending, enabled, recovery codes, and disable confirmation. Do not show recovery codes again after leaving the one-time display.

## Constraints and implementation calls

- Follow the installed Next.js 16 Route Handler and authentication guides before coding unfamiliar APIs.
- Keep browser operations in `src/frontend/services/`, paths in `src/shared/routes/api.ts`, schemas in `src/shared/validations/`, and persistence/business rules in the users/auth backend modules.
- Use a persistent, atomic challenge store with TTL cleanup; do not put reusable challenge state in a client-controlled value or rely on a single server process.
- Add a dedicated secret encryption key to server-only environment validation and deployment documentation; do not reuse the Auth.js signing key for secret encryption.
- Do not claim production-ready login throttling until the deployed edge/shared rate limit is configured and verified. Record the applicable operations gate in `docs/SECURITY.md`.
- Implement the owner Company Admin reset as an isolated, audited Super Admin action with organization-owner verification. Document the two-person ECOMPEE operations procedure for Super Admin lockout; do not add a general support role or customer-data access as part of recovery.
- Add focused checks for enrollment verification, login gating, challenge expiry/replay/attempt caps, recovery-code single use, self-service authorization, session invalidation, and support-reset auditing before calling the security boundary complete.

## Acceptance

- Super Admins and Company Admin owners can enroll TOTP from their own Account Security profile; non-owner Company Admins and Reviewers cannot enroll through this feature or open the Profile route.
- MFA remains optional. Users without active MFA can sign in with their password; enabled users cannot receive an authenticated session without TOTP or a valid unused recovery code.
- Enrollment activates only after a valid TOTP code; expired or abandoned setup does not lock the user out.
- TOTP secrets are encrypted at rest; recovery codes are hashed, shown once, and each can be used only once.
- Challenges expire, have bounded attempts, and cannot be replayed; passwords and MFA values are never logged.
- Disabling or recovering an account invalidates existing sessions. Disabling requires recent password and second-factor proof.
- Cross-user enrollment/disable attempts are denied. Company owner membership/role eligibility is loaded from trusted server data.
- A Super Admin can reset an owner Company Admin's MFA only after verifying through the organization's recorded owner contact; the operation is scoped to MFA state and audit logged.
- A Super Admin lockout can be recovered only through the documented two-person ECOMPEE operations break-glass procedure, with an audit record.
- Either support reset invalidates sessions and requires new TOTP enrollment before workspace access resumes.
- The login and profile UI communicates setup, challenge, recovery-code display, and disable outcomes without implying MFA is active prematurely.
