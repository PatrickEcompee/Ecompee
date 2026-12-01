# Database

## Connection

The app uses Mongoose with `MONGODB_URI`, supporting `mongodb://` and `mongodb+srv://` connection strings. Set the URI for either self-hosted MongoDB or Atlas without changing application logic. The connection is cached across Next.js development reloads and uses a bounded pool, finite server selection/connect timeouts, and production `autoIndex: false`.

TLS defaults on in production and for SRV connections. For a private local development database it defaults off; set `MONGODB_TLS=true` when a self-hosted service requires TLS. Never expose the URI to a client bundle. Logs must not print it.

No database connection is attempted at application startup. Invoke `connectDatabase()` from a server service or the protected readiness route. This keeps the public liveness endpoint and initial page available without database credentials.

## Tenant data

- Every tenant-owned model must include an indexed `organizationId` field.
- Derive the organization scope from an authenticated server-side membership check, then include it in every find, update, delete, aggregate, export and document lookup filter.
- A client-supplied organization ID is a requested scope only; it is never proof of membership.
- Use compound indexes with `organizationId` first where tenant-scoped query patterns justify them. Add indexes with each module and validate them against query plans.
- Cross-tenant platform administration must use a separate privileged path with explicit permissions and audit records.

## Authentication collections

- `users` stores normalized unique email addresses, display names, active/disabled state, a bcrypt password hash excluded from normal query selection, and the optional ECOMPEE Super Admin platform role.
- `organizations` stores the customer workspace and active/suspended state.
- `organizationmemberships` associates a user with an organization, contractor admin/reviewer role and active/invited/suspended state. A unique compound index prevents duplicate user memberships in the same organization.
- Production `autoIndex` is disabled. Create and verify these indexes through the approved deployment/migration process before launch; do not assume schema declarations have already built them on a production database.
- The bootstrap command creates the user email and unique Super Admin indexes explicitly before inserting the first platform account. The partial unique platform-role index prevents a race from creating two Super Admins.
- Credentials sign-in requires an active user and, except for platform Super Admin, at least one active organization membership. Requests recheck active user and tenant membership server-side. Self-service signup, invitations and organization onboarding are not implemented yet.

## Transactions and backups

Multi-document MongoDB transactions require a replica-set or sharded deployment, including for self-hosted development environments. A standalone MongoDB instance cannot provide these transactions. Signup verification uses idempotent, retryable writes instead, so it can complete on a standalone instance; if a write fails midway, retry verification after requesting a fresh code to finish provisioning.

For self-hosted MongoDB, plan daily consistent backups (`mongodump`/supported snapshot method), encryption before off-server transfer, restricted backup credentials, monitored completion, retention rotation, and isolated restoration drills. For Atlas, verify the selected tier's backup/PITR options and data region, then regularly export or test restores according to the approved recovery plan. Database backups do not include R2 document objects.

Daily backups, encrypted off-server storage and periodic restoration testing are proposed. Retention, recovery point/time objectives, and ownership require client approval. A restoration should be proven before a production launch and repeated on the agreed schedule.
