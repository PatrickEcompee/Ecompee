# Optional TOTP MFA Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add optional authenticator-app MFA for Super Admins and Company Admin owners, with secure enrollment, login challenges, recovery codes, and audited lost-device recovery.

**Architecture:** Keep Auth.js as the session issuer. Verify the password in a pre-auth route, persist a short-lived hashed challenge, and let Credentials authorize consume that challenge only after TOTP/recovery verification. Store encrypted TOTP secrets and hashed recovery codes in MongoDB; keep enrollment/recovery services under users/security modules and UI in the existing profile/admin screens.

**Tech Stack:** Existing Next.js 16 App Router, Auth.js v4 Credentials/JWT, TypeScript, MongoDB/Mongoose, Zod, Vitest; [`otpauth`](https://github.com/hectorm/otpauth) for RFC 6238 TOTP and [`qrcode`](https://github.com/soldair/node-qrcode) for browser QR rendering.

**Spec:** [2026-12-04-optional-totp-mfa-design.md](../specs/2026-12-04-optional-totp-mfa-design.md)

## Global Constraints

- MFA is optional for platform Super Admins and Company Admin owners; non-owner Company Admins and Reviewers cannot manage MFA or open Profile.
- Active MFA must be verified before Auth.js issues the normal JWT session.
- TOTP secrets are encrypted at rest with a dedicated server-only key; recovery codes are shown once and stored as salted hashes.
- Route Handlers validate input with Zod, use common API envelopes, run on Node, and call services; services own auth/business rules and repositories own Mongoose operations.
- The signed-in user is the target for self-service settings; the client never chooses a self-service user ID.
- Keep cross-tenant Super Admin MFA resets narrowly scoped, identity checked, and audit logged without customer-document access.
- MFA challenge/password flows need persistent attempt limits and verified shared edge throttling before production exposure.
- `MFA_ENCRYPTION_KEY` may be absent in environments that do not use MFA, but every MFA encrypt/decrypt operation fails closed unless it is a valid base64-encoded 32-byte key.

## Review Focus

- Wrong, expired, replayed, or over-attempted pre-auth challenges must not produce a session; cover challenge expiry, atomic consumption, and attempt caps in Task 2.
- A non-owner Company Admin, Reviewer, unauthenticated user, or forged user ID must not reach self-service MFA APIs; cover each role boundary in Task 3.
- Invalid/expired TOTP enrollment must leave sign-in unchanged; cover setup confirmation and pending expiry in Task 3.
- Reused or invalid recovery codes must not authenticate, and one successful recovery code must be consumed atomically; cover in Task 4.
- Unauthorized or incomplete support reset attempts must not change account state; successful reset must audit the actor and force re-enrollment; cover in Task 5.

---

### Task 1: TOTP, encryption, recovery-code, and audit primitives

**Files:**
- Modify: `package.json`, `package-lock.json`
- Modify: `src/shared/validations/env-schema.ts`, `src/config/env.ts`, `.env.example`
- Modify: `src/backend/modules/users/models/user.ts`
- Create: `src/backend/security/totp.ts`
- Create: `src/backend/security/mfa-encryption.ts`
- Create: `src/backend/security/recovery-codes.ts`
- Create: `src/backend/modules/security/models/security-audit-event.ts`
- Create: `src/backend/modules/security/repository.ts`
- Test: `tests/unit/mfa-primitives.test.ts`
- Test: `tests/unit/env.test.ts`

**Interfaces:**
- `generateTotpEnrollment(email: string): { secret: string; otpauthUri: string }` uses issuer `ECOMPEE`, SHA1, six digits, and a 30-second period.
- `verifyTotp(secret: string, token: string, now?: Date): number | null` returns the matched time counter within a one-step clock-skew window or `null`.
- `encryptMfaSecret(secret: string): EncryptedMfaSecret` and `decryptMfaSecret(value: EncryptedMfaSecret): string` use AES-256-GCM with a decoded 32-byte `MFA_ENCRYPTION_KEY`.
- `createRecoveryCodes(): { codes: string[]; hashes: string[] }` returns ten high-entropy display codes and salted hashes; `verifyRecoveryCode(code, storedHashes)` returns the matched hash for atomic removal.
- `writeSecurityAuditEvent(input)` persists actor, target, optional organization, action, timestamp, reason/reference, and correlation ID without secrets.

- [ ] Add `otpauth` and browser-compatible `qrcode` dependencies (plus QR types if needed). Keep TOTP secret generation/encryption server-only; import QR rendering only in the account feature component.
- [ ] Add failing primitive tests for known valid/invalid TOTP tokens, the accepted clock-skew window, encryption round-trip/tamper/wrong-key failure, and one-time salted recovery-code verification.
- [ ] Add the optional `MFA_ENCRYPTION_KEY` schema test: accept a base64-encoded 32-byte key, reject malformed/wrong-length values when set, and ensure no public-env export includes it; keep ordinary app startup possible when it is absent.
- [ ] Add optional active/pending MFA fields to the user record: encrypted active secret, enabled timestamp, last accepted TOTP counter, encrypted pending secret/expiry, recovery hashes, and a recovery-enrollment-required flag. Keep MFA secrets excluded from ordinary model selection.
- [ ] Implement the helpers and security audit repository; audit writes must omit TOTP secrets, codes, passwords, and session/challenge tokens.
- [ ] Run `npx vitest run tests/unit/mfa-primitives.test.ts tests/unit/env.test.ts` and confirm the new tests pass.

### Task 2: Persisted pre-auth challenge and Auth.js login gate

**Files:**
- Create: `src/backend/auth/models/pre-auth-challenge.ts`
- Create: `src/backend/auth/models/auth-rate-limit.ts`
- Create: `src/backend/auth/pre-auth.ts`
- Create: `src/backend/auth/pre-auth-repository.ts`
- Create: `src/app/api/v1/auth/pre-auth/route.ts`
- Modify: `src/backend/auth/index.ts`, `src/backend/auth/session.ts`, `src/types/next-auth.d.ts`
- Modify: `src/shared/validations/auth.ts`, `src/shared/routes/api.ts`, `src/shared/routes/pages.ts`
- Modify: `src/frontend/features/auth/auth-page.tsx`, `src/frontend/features/auth/accept-invitation.tsx`
- Create: `tests/unit/pre-auth.test.ts`

**Interfaces:**
- `POST /api/v1/auth/pre-auth` accepts `{ email, password }` and returns `{ challengeToken, mfaRequired, enrollmentRequired }` only after verifying an active account and membership.
- `authorize()` accepts `{ preAuthToken, totpCode?, recoveryCode? }`; it consumes a valid challenge, checks required MFA, and returns the Auth.js user only after the required factor passes.
- Pre-auth challenge records store only a token hash, user ID, captured `sessionVersion`, expiry, attempt count, and consumption time; use a five-minute expiry and five failed second-factor attempts.
- Password/pre-auth attempts use a Mongo-backed account-keyed limit of five failed password attempts per normalized account in a sliding 15-minute window, in addition to deployment edge throttling; clear the account counter after successful password verification and return generic credential failures without revealing whether an email exists.
- `requireSession({ allowMfaSetup?: boolean })` denies normal access for accounts marked as requiring re-enrollment; only the dedicated enrollment page and MFA setup APIs pass `allowMfaSetup: true`.

- [ ] Add failing tests for wrong password/no challenge, disabled user/no challenge, inactive membership/no challenge, account rate-limit threshold/reset, MFA-required challenge, non-MFA challenge, expiry, failed-factor cap, one-time consume, and stale `sessionVersion`.
- [ ] Implement hashed challenge persistence with atomic attempt increments/consume and TTL cleanup. Add an account-keyed shared Mongo sliding-window limiter for failed password checks; do not trust unverified client IP headers.
- [ ] Add the pre-auth Route Handler and API path. Use one generic invalid-credentials response and do not log credentials or challenge tokens.
- [ ] Change Credentials authorize to reject direct email/password sign-in and accept only a valid pre-auth challenge, except the existing development verification cookie path for non-MFA accounts. Preserve the eight-hour Auth.js JWT session.
- [ ] Add the pending-enrollment session claim and `requireSession()` setup-only option; the default must block workspace and ordinary API access while enrollment is required.
- [ ] Change login and invitation acceptance to use the pre-auth flow. Show a TOTP/recovery-code step only when the verified password challenge requires it; route forced re-enrollment into a restricted setup view. Preserve registration-resume behavior only for the initial credential failure, never for a failed MFA challenge.
- [ ] Run `npx vitest run tests/unit/pre-auth.test.ts tests/unit/auth-schema.test.ts` and confirm all login gates pass.

### Task 3: Self-service enrollment and Account Security UI

**Files:**
- Create: `src/app/api/v1/users/me/mfa/route.ts`
- Create: `src/app/api/v1/users/me/mfa/enrollment/route.ts`
- Create: `src/app/api/v1/users/me/mfa/enrollment/confirm/route.ts`
- Create: `src/app/api/v1/users/me/mfa/recovery-codes/route.ts`
- Create: `src/app/mfa-setup/page.tsx`
- Create: `src/frontend/features/account/mfa-settings.tsx`
- Create: `src/frontend/services/mfa.ts`
- Modify: `src/backend/modules/users/service.ts`, `src/backend/modules/users/repository.ts`
- Modify: `src/shared/validations/profile.ts`, `src/shared/routes/api.ts`, `src/shared/routes/pages.ts`
- Modify: `src/frontend/features/account/account-profile.tsx`, `src/frontend/features/workspace/authenticated-dashboard.tsx`, `src/frontend/features/admin/admin-screen.tsx`
- Create: `tests/unit/mfa-eligibility.test.ts`

**Interfaces:**
- `GET /api/v1/users/me/mfa` returns only `{ enabled, enabledAt, recoveryCodesRemaining, enrollmentRequired }`.
- `POST /api/v1/users/me/mfa/enrollment` accepts `{ currentPassword }` and returns `{ secret, otpauthUri, expiresAt }` once for the current setup.
- `POST /api/v1/users/me/mfa/enrollment/confirm` accepts `{ token }`, activates only after valid TOTP, and returns `{ recoveryCodes }` once.
- `POST /api/v1/users/me/mfa/recovery-codes` accepts `{ currentPassword, tokenOrRecoveryCode }`, invalidates the old set, and returns a fresh set once.
- User service authorization permits only a platform Super Admin or a user whose ID matches `Organization.ownerUserId` and has an active `contractor_admin` membership; non-owner Company Admins and Reviewers are denied. The MFA status operation allows the setup-only session so recovery-enrollment state can be rendered.

- [ ] Add failing eligibility tests for Super Admin, Company Admin owner, non-owner Company Admin, Reviewer, unauthenticated user, and attempts to supply another target user ID.
- [ ] Implement status, setup, confirm, and recovery-code regeneration through repository/service methods. Encrypt pending/active secrets; use atomic confirmation, code consumption, and recovery-code replacement. Audit enrollment and recovery changes.
- [ ] On successful enrollment, increment `sessionVersion` after returning the one-time recovery codes so the user saves the codes and then signs in again through the MFA challenge.
- [ ] Add profile UI states for not enabled, QR/setup key, code confirmation, enabled, one-time recovery-code display, regeneration, and disable action. Generate QR data URL in the browser from the returned otpauth URI; clear secret and displayed codes when leaving the setup state. After successful enrollment, show recovery codes once, then sign out because `sessionVersion` changed.
- [ ] Reuse the Account Security component on `/admin/profile` and the owner-only workspace Profile. Add a standalone restricted `/mfa-setup` path for post-reset enrollment; only setup APIs and that page may use the setup-only session.
- [ ] Add manual checks for enrollment, QR scan with a standard authenticator, invalid/expired setup, recovery-code display-once, and role denial.
- [ ] Run `npx vitest run tests/unit/mfa-eligibility.test.ts tests/unit/mfa-primitives.test.ts` and confirm all role and enrollment assertions pass.

### Task 4: Factor verification, disable, and session invalidation

**Files:**
- Modify: `src/backend/auth/pre-auth.ts`, `src/backend/auth/pre-auth-repository.ts`
- Modify: `src/backend/modules/users/service.ts`, `src/backend/modules/users/repository.ts`
- Create: `src/app/api/v1/users/me/mfa/disable/route.ts`
- Modify: `src/frontend/features/account/mfa-settings.tsx`, `src/frontend/services/mfa.ts`
- Create: `tests/unit/mfa-verification.test.ts`

**Interfaces:**
- `verifyLoginFactor(challengeToken, factor)` atomically validates TOTP or removes one recovery hash and consumes the challenge before Auth.js issues the JWT.
- `POST /api/v1/users/me/mfa/disable` accepts `{ currentPassword, tokenOrRecoveryCode }`, clears all MFA state, increments `sessionVersion`, and reports that the user must sign in again.

- [ ] Add failing tests for valid/invalid TOTP, bounded clock skew, duplicate accepted TOTP counter, recovery-code single use, challenge replay, and session-version invalidation.
- [ ] Implement atomic factor verification. Invalid codes increment challenge attempts without consuming the ticket; a successful TOTP must advance the stored counter so the same time-step code cannot be reused, while successful TOTP/recovery verification consumes the challenge atomically. A successful recovery code removes only the matching hash.
- [ ] Implement disable with a fresh password plus TOTP or unused recovery code, clear active/pending secrets and hashes, increment `sessionVersion`, and write an audit event. Reject non-owner and reviewer requests.
- [ ] Update login UI errors and profile UI confirmation to avoid revealing account state, secret material, or recovery code values in logs or messages.
- [ ] Run `npx vitest run tests/unit/mfa-verification.test.ts tests/unit/pre-auth.test.ts` and confirm replay and session-revocation assertions pass.

### Task 5: Audited Company Admin reset and Super Admin break-glass recovery

**Files:**
- Create: `src/app/api/v1/admin/users/mfa-reset/route.ts`
- Create: `src/backend/modules/security/service.ts`
- Modify: `src/backend/modules/security/repository.ts`, `src/shared/routes/api.ts`
- Modify: `src/frontend/features/admin/admin-users.tsx`, `src/frontend/services/mfa.ts`
- Create: `scripts/recover-super-admin-mfa.ts`
- Modify: `package.json`, `docs/SECURITY.md`, `docs/AUTH_MANUAL_CHECKS.md`
- Create: `tests/unit/mfa-reset.test.ts`

**Interfaces:**
- `POST /api/v1/admin/users/mfa-reset` accepts `{ email, verificationReference, reason }`, requires a signed-in platform Super Admin, resolves only an active owner Company Admin, clears their factor/recovery codes, increments `sessionVersion`, marks re-enrollment required, and records the audit event.
- `npm run admin:mfa-break-glass` runs only from an authorized server terminal, requires the intended database, target Super Admin, two operator identities, case/reference, and explicit confirmation; it clears factor state, invalidates sessions, marks re-enrollment required, and writes a durable audit record.
- Both reset flows return no TOTP secret or recovery code and grant no access to customer documents.

- [ ] Add failing tests for unauthenticated reset, non-Super-Admin reset, non-owner target, missing verification reference/reason, successful scoped reset, session invalidation, re-enrollment gate, and audit contents.
- [ ] Implement the isolated reset service/route. Require identity-check reference and reason, record the actor/target/organization/correlation ID, and constrain the target to Company Admin owners.
- [ ] Add a focused MFA reset form to the existing Super Admin Users & Roles panel; do not create a general support role or expose customer document data.
- [ ] Implement the break-glass CLI with hidden/validated operator inputs and explicit confirmation. Document the two-person verification steps and never accept reset secrets or MFA codes as inputs.
- [ ] Update security documentation with key setup/rotation, required edge rate limiting, Company Admin identity verification, and the Super Admin two-person break-glass procedure.
- [ ] Run `npx vitest run tests/unit/mfa-reset.test.ts tests/unit/authorization.test.ts` and confirm failed reset attempts leave state unchanged and successful resets are audited.

### Task 6: End-to-end review and focused verification

**Files:**
- Modify: `docs/AUTH_MANUAL_CHECKS.md`
- Test: `tests/e2e/frontend.spec.ts` or a focused new `tests/e2e/mfa.spec.ts`

- [ ] Add manual login/enrollment/recovery/reset scenarios for Super Admin and Company Admin owner; verify non-owner Company Admin and Reviewer denial.
- [ ] If an existing controlled browser-test environment is available, add a focused browser test for the login MFA step and profile enrollment states; do not add test credentials or production bypasses. Otherwise cover these flows in the manual checklist and unit tests.
- [ ] Run focused MFA unit tests, `npm run typecheck`, and `npm run lint` once after the final code edit; resolve findings caused by this work.
- [ ] Inspect the complete diff, verify `.env.local` and generated secrets are not included, and verify no secret, challenge token, code, or customer document is logged or returned outside the authorized flow.
- [ ] Record any deployment-only requirement (MFA encryption key, edge rate limiting, operations identity checks) in `docs/SECURITY.md`; do not deploy or modify production infrastructure.
