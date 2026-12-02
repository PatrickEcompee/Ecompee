# API conventions

## Routes and runtime

- Put application REST endpoints under `/api/v1/<resource>` and use Next.js Route Handlers.
- Keep route files small: validate the body/query with Zod, authenticate, authorize tenant access, call a backend service, and map the result to an HTTP response.
- The current `next.config.ts` does not enable Cache Components. Most Route Handlers rely on Next.js's default Node.js runtime; some Auth.js, SMTP, team, and platform-admin handlers explicitly export `runtime = "nodejs"`. Keep database/provider handlers on Node.js and consult the matching Next.js 16 guide before changing runtime or caching configuration.
- `GET /api/health` is public liveness and returns only service name, `ok` and a timestamp. `/api/internal/ready` checks MongoDB only after bearer-token verification; it returns a generic unavailable response on failure.

## Response shape

Success: `{ "success": true, "data": ... }`. Error: `{ "success": false, "error": { "code": "...", "message": "..." } }`. Use `apiSuccess` and `apiError` from `src/backend/utils/api-response.ts`.

Use standard status codes: `200`/`201` success, `204` no body, `400` malformed input, `401` no valid session, `403` authenticated without permission, `404` inaccessible or missing resource, `409` conflict, `422` schema validation where useful, `429` rate limited, and `500`/`503` safe server/service errors. Do not return stack traces, driver messages, provider credentials or cross-tenant existence details.

## Validation and list queries

Parse every untrusted path, query and body value with a module Zod schema. Bound page size (proposed default 25 and maximum 100); prefer cursor pagination for large/changing datasets. Allowlist filter and sort keys per endpoint; never pass client-supplied MongoDB operators or raw sort objects into Mongoose. Tenant scope applies before filters, counts, aggregates and pagination.

## Authentication, audit and operations

Resolve the server session first. Resolve membership from trusted server data and check a named permission before data access. Audit privileged actions and decisions with actor, organization, action, resource, timestamp and request correlation ID; omit document contents and credentials. Rate-limit authentication, upload-link and public submission endpoints at the edge and application layer. A process-local limiter is only a single-instance fallback; shared limits need an approved external store or proxy policy.

Stripe webhook handlers must verify the raw request body and signature before parsing events. Persist processed event IDs with a unique index and commit an event's side effects idempotently before acknowledging it. This webhook handler is a future billing module, not implemented here.
