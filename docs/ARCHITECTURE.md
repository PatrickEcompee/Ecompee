# Architecture

## Confirmed constraints

- One repository and one Next.js App Router application, implemented as a modular monolith.
- TypeScript frontend, Next.js Route Handlers, MongoDB and Mongoose.
- Browser components live under `src/frontend`; Route Handlers live under `src/app/api`; server modules live under `src/backend`; shared types and schemas live under `src/shared`.
- The independent scheduler runs as a separate Node process from `src/workers/scheduler.ts`.
- REST endpoints are versioned under `/api/v1`. Liveness is `/api/health`; database readiness is protected under `/api/internal/ready`.
- Subcontractors and workers have no MVP login. Their document submissions use scoped, expiring links.

## Proposed implementation conventions

- Route Handlers parse and authenticate requests, call backend services, and return the shared response envelope. Add a module's models, repositories, services, validation and permission rules together when that module is built; do not add layers without a use case.
- Mongoose connections are cached process-wide and pooled. Provider clients are lazy and server-only, so missing SMTP, Stripe or R2 credentials do not block a public page or liveness check.
- Nodemailer 10 is used to include upstream SMTP security fixes. Auth.js v4 marks Nodemailer as an optional peer at v7; this foundation does not enable the built-in Auth.js email provider and sends future transactional mail through its own SMTP integration. `.npmrc` records this optional-peer mismatch so npm install/ci can reproduce the lockfile. Revisit before adding an Auth.js email provider.
- Use `@/` as an alias to `src/`. Use `import "server-only"` for modules that read secrets or perform privileged I/O.
- Shared types must not import Mongoose or provider SDKs. Persisted tenant-owned records carry `organizationId`.
- The worker is an independent process. Do not run cron jobs inside the Next.js request process.

## Figma reference

Primary design: [ECOMPEE — Figma](https://www.figma.com/design/1qns7uaLP7kUA8uUFLY1Hv/Ecompee?node-id=0-1). The reference was accessible and inspected on 27 November 2026. The public design uses `#061626` navy, `#70F000` electric green, `#FFFFFF`, and supporting deep-blue surfaces including `#061728`, `#05131F`, `#0A1F33` and `#0A2033`, with `#1F3647` borders. Typography is Plus Jakarta Sans for body text and Sora for headings. The current app implements the public marketing pages and a partial workspace UI, plus connected authentication and selected tenant operations; it does not implement the complete document, billing, reminder, or admin workflows depicted in the design. Fonts are bundled locally so builds do not depend on Google Fonts availability. Check the implementation status in `docs/current-architecture.md` and compare each remaining detailed frame when Figma access is available.

## System overview

```text
Browser
  └─ Next.js App Router ── Route Handlers (/api/v1)
       ├─ Auth.js session and authorization helpers
       ├─ Backend modules and Mongoose ── MongoDB (private network/TLS)
       ├─ Storage integration ── private EU-restricted Cloudflare R2 bucket
       ├─ Email integration ── client-selected SMTP provider
       └─ Stripe integration ── signed webhook endpoint (future module)

PM2 process group
  ├─ Next.js web process
  └─ Independent Node-cron worker ── backend services / MongoDB / SMTP
```

The web app currently connects Auth.js, MongoDB-backed identity and selected tenant modules. Stripe, R2, and SMTP adapters exist, but production provider accounts are not provisioned and most billing, document, and reminder workflows remain future work. The diagram's Stripe webhook and scheduled worker business jobs are planned connections. Keep all provider secrets and storage/database operations out of Client Components.

## Worker delivery guarantees to add later

`node-cron` is only a trigger; it is not a durable job queue. Before enabling expiry reminders or email jobs, add persistent job records, atomic claim/lease locking, idempotency or deduplication keys, bounded retries with backoff and a terminal-failure path, missed-run recovery after downtime, and monitoring for stale locks and job age. Define timezone and daylight-saving behavior for each schedule. Do not rely on an in-memory cron callback to guarantee delivery or duplicate prevention across multiple worker instances.
