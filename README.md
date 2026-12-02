# ECOMPEE

**Let's Make It Easy**

ECOMPEE is a multi-tenant B2B platform for contractor compliance and document workflows, initially targeting the Irish construction industry. This repository contains one Next.js full-stack app and an independently run TypeScript worker. The marketing site and `/dev-preview` are presentation previews. Authentication, tenant-scoped subcontractor and worker records, compliance templates, team management, and imports have API-backed paths; other workspace areas remain unavailable until their backend workflows are built.

## Technology

Next.js App Router and Route Handlers, React, TypeScript, Tailwind CSS 4, shadcn/ui-compatible primitives, Lucide React, MongoDB/Mongoose, Auth.js, Zod, Cloudflare R2 via the AWS S3 SDK, Stripe, Nodemailer/SMTP, Node-cron, Vitest and Playwright. Existing Next.js, React and Tailwind versions are retained. Forms currently use React state and native form/FormData APIs; React Hook Form is not installed. Production builds use Next.js's supported Webpack backend because the default Turbopack build worker hung on this Windows host; the development command retains Next.js's default bundler.

## Architecture

- src/app: App Router UI, layouts and API routes.
- src/frontend: reusable UI, features, centralized frontend services, API client, and isolated preview state.
- src/backend: server authentication, database, security, integrations, and domain modules for subcontractors, workers, compliance, and imports.
- src/shared: browser-safe route builders, schemas, types, constants, and utilities.
- src/workers: standalone scheduler and future jobs.
- tests: unit/integration checks and Playwright end-to-end checks.
- deployment: Nginx and PM2 starting configurations.
- docs: architecture, security, operations and agreed scope.

V1 scope, milestone deliverables and acceptance criteria are defined in [docs/V1_MASTER_SPECIFICATION.md](docs/V1_MASTER_SPECIFICATION.md). Deferred candidates are in [docs/POST_V1_PRE_V2_ROADMAP.md](docs/POST_V1_PRE_V2_ROADMAP.md). See docs/ARCHITECTURE.md for code boundaries and the [Figma reference](https://www.figma.com/design/1qns7uaLP7kUA8uUFLY1Hv/Ecompee?node-id=0-1). The file and frame inventory were accessible; detailed design context was inspected for Home, Features and Pricing. The Figma MCP limit prevented frame-by-frame inspection of all dashboard, auth and upload variants. See docs/FRONTEND_IMPLEMENTATION.md for the screen inventory, implementation status and design verification limits. The confirmed marketing tokens include dark navy (#061626), electric green (#70F000), Plus Jakarta Sans body text and Sora headings.

## Frontend preview

Public pages: `/`, `/features`, `/how-it-works`, `/pricing`, `/contact`. `/login` signs in active users and redirects to `/workspace`. Local-development signup, email verification, password reset and staff invitation flows are implemented but not yet verified; they are disabled in production. See `docs/AUTH_MANUAL_CHECKS.md`. `/dev-preview` links to mock Company Admin, Reviewer and Super Admin role screens; these routes return 404 in production. Use `/dev-preview/upload/ready`, `/dev-preview/upload/expired` and `/dev-preview/upload/invalid` to inspect safe upload states. `/upload/[token]` intentionally requires backend token validation and cannot accept a file yet.

Development-preview workspace actions use in-memory state and are not authorization controls. Production tenant layouts validate the active user and tenant membership. Subcontractors, workers, team, compliance templates, and imports have connected operations; the other tenant and platform-admin screens explicitly show that they are not connected. Document uploads and customer billing operations are not connected.

## Requirements and setup

- Node.js 24 and npm (the project retains package-lock.json).
- MongoDB is optional to start the public foundation UI. Credentials authentication and tenant checks require an available MongoDB instance configured through MONGODB_URI.

Install dependencies with npm ci. Copy .env.example to .env.local, then run npm run dev. On macOS/Linux, use cp .env.example .env.local. Do not commit .env.local or real credentials. Generate AUTH_SECRET locally with openssl rand -base64 32. No provider keys are required for the public page or /api/health.

## Environment

.env.example documents the application URL, public app name, MongoDB URI/TLS, Auth.js secret, private R2 credentials, Stripe test/production credentials, SMTP sender, training-enquiry recipient, protected readiness token and worker settings. Server-only configuration is read through src/config/env.ts; public variables are limited to the NEXT_PUBLIC_ schema in src/config/public-env.ts.

MongoDB accepts mongodb:// and mongodb+srv://. Production TLS defaults on. Multi-document transactions require a replica-set or sharded deployment. The readiness route requires INTERNAL_HEALTH_TOKEN; liveness does not reveal service configuration.

See docs/DATABASE.md, docs/API_CONVENTIONS.md and docs/SECURITY.md before adding persistence or customer-facing API routes.

## Commands

| Command                               | Purpose                      |
| ------------------------------------- | ---------------------------- |
| npm run dev                           | Next.js development server   |
| npm run build                         | Production build             |
| npm run start                         | Serve a production build     |
| npm run lint                          | ESLint                       |
| npm run format / npm run format:check | Format / verify formatting   |
| npm run typecheck                     | Strict TypeScript check      |
| npm test / npm run test:watch         | Vitest run / watch           |
| npm run test:e2e                      | Playwright end-to-end checks |
| npm run worker:dev                    | Watch the independent worker |
| npm run worker:start                  | Run the independent worker   |
| npm run admin:bootstrap               | Create the first Super Admin |

Foundation tests cover environment validation, permission/tenant boundaries and response envelopes. Frontend interaction tests are in `tests/e2e`; Playwright requires browser binaries (`npx playwright install chromium`) the first time on a new machine.

PDF.js and Recharts are planned dependencies for later document preview/report modules; the current frontend uses a document preview placeholder and simple CSS bars. They are not installed because they are not needed by the current foundation UI.

## External services

R2, Stripe, SMTP and MongoDB clients are server-only and configured lazily. Missing optional service credentials do not prevent startup; invoking an unconfigured integration returns a safe configuration error. No bucket, database, Stripe product, payment or email was provisioned or used. Configure R2 with EU jurisdiction restriction in the provider account; application settings alone cannot guarantee residency. Provider/data-processing review remains a production prerequisite.

Auth.js uses its v4 server-side email/password Credentials provider. It authenticates active records only. Local self-service signup, email verification, staff invitations and password reset require SMTP, an application URL and MongoDB replica-set transactions; they have not yet been verified and are disabled in production. MFA policy remains pending. `npm run admin:bootstrap` interactively creates the first platform Super Admin, loads MongoDB settings from `.env.local`, keeps password input hidden, and requires typing `CREATE`; it cannot add a second Super Admin. Configure and verify rate limiting and production index provisioning before enabling internet-facing self-service. Nodemailer 10 is used for SMTP; Auth.js's optional built-in email-provider peer is not used.

## Tests and checks

Run npm run lint, npm run format:check, npm run typecheck, npm test, npm run test:e2e, and npm run build. The liveness endpoint is GET /api/health; readiness is GET /api/internal/ready with a bearer token and a configured database.

## Deployment

The deployment starting point targets an EU Ubuntu 24.04 VPS with Nginx, PM2, separate web and worker processes, HTTPS and a private MongoDB connection. Review the sample configurations and docs/DEPLOYMENT.md before use. Backups, monitoring, provider region selection, rollback and access operations need explicit ownership and verification. No infrastructure is provisioned from this repository.

Infrastructure choices and cost categories are listed in docs/INFRASTRUCTURE.md; no prices are asserted. Older scope documents are retained as references and point to the V1 Master Specification for the current baseline.
