# Security and data protection

## Current baseline

- Strict TypeScript, Zod request/environment validation, server-only boundaries, secure baseline response headers, a protected readiness endpoint, password hashing helpers, a permission matrix and tenant membership checks are present.
- Auth.js uses a server-side email/password Credentials provider backed by active MongoDB User and OrganizationMembership records. Password hashes are excluded from normal model reads and compared with bcrypt. No demo account, hard-coded credential or bypass exists.
- Login is connected to Auth.js for provisioned active records. Password verification now creates a short-lived, hashed pre-auth challenge; Auth.js issues a session only after the challenge and any required TOTP or one-time recovery code pass. Password attempts are account-keyed in MongoDB, while edge rate limiting still needs to be configured and verified before public exposure.
- `npm run admin:bootstrap` creates only the first ECOMPEE Super Admin. It prompts for name/email, reads the password without echoing it, requires the operator to type `CREATE`, and enforces a unique partial index for the platform role. Run it only from an authorized server terminal with the intended MongoDB configured. It does not create default credentials.
- Before internet-facing deployment, configure and verify shared edge throttling for `/api/v1/auth/pre-auth`, the Auth.js credential callback, and MFA enrollment, recovery, disable and reset routes. MongoDB account limits cover five password attempts and five MFA-factor attempts per account per 15-minute window; edge throttling still protects broader traffic.
- Password helper uses bcrypt with a 6-character minimum and 12 work factor. Confirm the final password policy, throttling, reset, verification, session invalidation and recovery flows before launch.
- Session JWT maximum age is eight hours; cookie security is enforced in production by Auth.js/HTTPS. Revisit idle timeout, rotation, revocation and CSRF behaviour as part of the authentication module.

## Authorization and isolation

The MVP roles are ECOMPEE Super Admin, Contractor / Company Admin, and Contractor Staff / Reviewer. Reviewer rights are narrower. Super Admin has no default tenant permissions in the shared matrix. A future privileged access path must be explicit, least-privilege, time-scoped where practical and audit logged. Do not treat route hiding as access control.

For every tenant-owned request, use `authorizeCurrentTenantAccess()` to reload the active user, active organization and active membership on the server, authorize the requested organization, then constrain every database/storage/report/export operation to that verified organization. A frontend organization ID is only a requested scope. Use `tenantAccessErrorResponse()` to return consistent 401/403 envelopes. Test negative cross-tenant cases for reads and mutations.

Secure upload links must be high entropy, scoped to one organization/resource and action, expire quickly, be single-use or explicitly limited, and be revocable. Store token hashes rather than raw tokens. Current storage helpers only sign private object operations; the public upload-link workflow is not implemented.

## MFA and account safety

- Optional TOTP MFA is available to ECOMPEE Super Admins and Company Admin owners only. Non-owner Company Admins and Reviewers cannot manage MFA. TOTP is compatible with Google Authenticator, Microsoft Authenticator and other standards-based apps.
- Set `MFA_ENCRYPTION_KEY` to a base64-encoded 32-byte value generated outside the repository (for example, `openssl rand -base64 32`). Keep it in the server secret store only. An absent key leaves non-MFA startup available but every MFA encryption/decryption operation fails closed; malformed or wrong-length values fail environment validation.
- Back up the encryption key securely with the database backups. Do not rotate it without decrypting and re-encrypting active and pending MFA secrets first; a lost key makes those authenticator secrets unusable and requires account recovery.
- Production disables Mongoose auto-indexing. Run `npm run admin:mfa-indexes` against the intended database before enabling MFA routes, then verify the challenge and rate-limit TTL indexes exist.
- MFA login commits factor use and challenge consumption in a MongoDB transaction. Production MongoDB must run as a replica set or sharded cluster with transaction support; standalone MongoDB is not sufficient.
- Recovery codes are shown once and stored as salted hashes. MFA disable requires the current password plus a valid TOTP or unused recovery code and revokes sessions.
- A Super Admin may reset an owner Company Admin's MFA after verifying the request through the organization's recorded owner contact. The action records actor, target, organization, reference, reason and correlation ID, clears old factors, revokes sessions and requires new enrollment. This operation grants no customer-document access.
- Super Admin lockout uses `npm run admin:mfa-break-glass` from an authorized terminal. It requires the intended environment and database name, a target Super Admin, two distinct operations identities, an identity-check case/reference, a reason and typed confirmation. The operations owner and second approver perform identity checks outside the app; both the authorized and completed actions are audited.
- Verify account-keyed limits and configure shared edge rate limiting before public deployment. This application does not claim distributed edge throttling.

## Application and infrastructure

- Serve production traffic only over HTTPS. Keep MongoDB private to the application host/network and use TLS for connections that cross a trust boundary. `mongodb+srv` uses TLS by default.
- Use managed-provider encryption-at-rest features where selected. Self-hosted MongoDB does not automatically provide disk encryption at rest; configure encrypted VPS volumes and encrypted off-server backups separately. Confirm R2 encryption and jurisdiction settings on the actual bucket/account.
- Use least-privilege service credentials, secret files/environment injection outside the repository, restrictive file permissions and credential rotation. Never log passwords, session tokens, payment secrets, presigned URLs or confidential document content.
- Keep logs structured and redact query parameters, authorization headers, email bodies, document metadata where sensitive, and provider error details.
- Enforce request size/type checks, malware quarantine/scanning, upload completion verification and rate limits in the document module before accepting customer documents.
- Production CSP currently allows inline scripts for Next.js hydration. Review and tighten with a nonce-based policy before handling sensitive application flows if feasible.

## GDPR, residency and provider review

Target EU-based application hosting, MongoDB region, R2 EU jurisdiction restriction and EU backup storage. Select each region in the actual provider control plane. An application setting cannot guarantee residency. Review provider data processing terms, subprocessors, transfer paths, retention and deletion before production. Infrastructure settings alone do not establish GDPR compliance; legal basis, notices, rights workflows, records, processor agreements and operating practice require separate review.

## Pending client decisions

- Self-hosted MongoDB versus Atlas, and database region.
- Production MFA encryption-key custody and tested shared edge rate limiting.
- Session lifetime and account recovery policies.
- R2 account/bucket EU jurisdiction, retention and malware scanning arrangements.
- SMTP provider and sender domain.
- Production hosting country, backup region/retention and security ownership.
- Incident response contact, monitoring and access-review cadence.
