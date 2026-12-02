<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# ECOMPEE development instructions

## Confirmed project requirements

- The single authority for product V1 scope, milestones, acceptance criteria, and clarification timing is `docs/V1_MASTER_SPECIFICATION.md`; deferred candidates are in `docs/POST_V1_PRE_V2_ROADMAP.md`. Do not use older scope notes when they conflict.
- Build one multi-tenant B2B application for Irish construction contractors using a modular monolith in the existing Next.js App Router application.
- Selected stack: Next.js Route Handlers, TypeScript, MongoDB/Mongoose, Auth.js, Tailwind CSS, shadcn/ui-compatible components, Lucide, Cloudflare R2 via AWS S3 SDK, Stripe, SMTP/Nodemailer, Zod, Node-cron, Vitest, Playwright, Ubuntu 24.04, Nginx, PM2 and GitHub Actions. MongoDB is final for V1; managed provider/region/backup/cost decisions remain an operations gate. Add React Hook Form when a feature needs it; do not keep unused dependencies installed.
- MVP roles: ECOMPEE Super Admin, Contractor / Company Admin, Contractor Staff / Reviewer. Subcontractors and workers have no MVP login; they submit evidence through scoped expiring links.
- V1 includes guided CSV/Excel imports for agreed data formats and a dedicated expiry calendar. Competitor-specific migration scope and file attachments must be agreed before Milestone 3.
- No AI/OCR/legal verification, advanced five-role RBAC, training booking/provider portal, managed compliance administration, subcontractor portal, native mobile app or unapproved integrations in V1 without a separately approved scope change.
- Training enquiries are consent-based and routed to All Action Safety; V1 does not include booking/provider management. Review and metadata entry are manual; OCR/extraction is deferred. The V1 expiry calendar is confirmed.
- V1 plan limits: Starter 10 subcontractors / 50 workers / 2 staff; Professional 50 / 250 / 10; Enterprise custom. Keep pricing, discounts, limits and entitlements centrally backend-configurable; do not expose editing in the V1 admin UI or hardcode values across components. Subscription invoices are handled through Stripe; no separate customer-invoicing module is included.
- Figma reference: https://www.figma.com/design/1qns7uaLP7kUA8uUFLY1Hv/Ecompee?node-id=0-1. The file and named frame inventory were inspected; detailed design context was retrieved only for Home, Features and Pricing because the Figma MCP call limit was reached. The brand baseline is navy #061626, electric green #70F000 and white. The retrieved marketing frames use Plus Jakarta Sans for body text and Sora for headings, with additional dark surface colors. See `docs/FRONTEND_IMPLEMENTATION.md`; compare each remaining detailed frame when Figma access is available.
- Roadmap is estimated at 304 hours / approximately 38 eight-hour weekdays excluding UI/UX design. The source now contains partial work beyond the initial foundation; check current source and milestone records rather than assuming a milestone is complete.

## Proposed implementation conventions

- Keep App Router code in src/app, reusable UI in src/frontend, server-only business logic and provider adapters in src/backend, common browser-safe types/schemas in src/shared, and independent process code in src/workers.
- Route Handlers stay thin: validate input, authenticate, verify authorization/tenant scope, call a service, map to the API response convention.
- Add a module's models, services, repositories, validation and permission rules only when the module needs them; avoid empty abstractions and unneeded architectural layers.
- Frontend API paths belong in `src/shared/routes/api.ts`; reusable browser page paths belong in `src/shared/routes/pages.ts`. Components must not embed API URLs. Keep `fetch`, envelope parsing and common request errors in `src/frontend/lib/api-client.ts`. Feature API operations and request/response types currently live in centralized modules under `src/frontend/services/` (not `features/<feature>/services`). Existing exception: `AdminRequirements` calls `apiRequest()` directly; do not copy that pattern for new features.
- Backend Route Handlers call module services and map their results to API envelopes. Services own authorization and business rules; repositories own Mongoose reads and writes. Route Handlers and services must not query Mongoose models directly. Keep queries tenant-scoped in repository methods and pass the verified organization ID from the service.
- Reuse shared UI primitives from `src/frontend/components`; extract repeated feature UI into components when it has a clear shared purpose. Keep data access and business operations out of presentation components.
- Current workspace routing is shared: tenant route pages call `TenantDashboard`, which authorizes and dispatches through `src/frontend/features/workspace/workspace-screen.tsx`; that component currently handles some UI state and invokes feature services. Do not assume the similarly named `features/subcontractors/subcontractors-page.tsx` or `features/workers/workers-page.tsx` is wired to App Router pages; check callers before extending it.
- Prefer Tailwind CSS utilities for component layout, spacing, typography, states and responsive styling. Keep global CSS for shared design tokens, theme variables, base styles and cases that cannot be expressed clearly with utilities. Reuse shared components and tokens; migrate existing custom component CSS gradually when working on that component, preserving its appearance and behavior.
- Use @/ as an alias to src/. Import server-only in any module that reads secrets or connects to a privileged service. Never import database or provider SDKs in a Client Component.
- Every tenant-owned record includes organizationId. Resolve membership from trusted server-side data. Never use a frontend organization ID as proof of access. Filter all reads, updates, deletes, exports and document operations by the verified tenant.
- Platform Super Admin has no implicit customer-data access in the shared tenant permission matrix. Add an explicit, least-privilege, audit-logged elevation path before privileged cross-tenant access.
- Use Zod at all request boundaries and environment boundaries. Keep public NEXT_PUBLIC values in src/config/public-env.ts; secret configuration belongs in server-only src/config/env.ts.
- Use consistent API envelopes from src/backend/utils/api-response.ts. Do not return internal errors, stack traces, credential values, session tokens or document contents.
- Keep Next.js handlers on Node runtime when using Mongoose, Auth.js, SMTP, Stripe or S3 SDKs. Keep scheduled work in the separate worker, not in web process startup.
- Do not add fake users, hard-coded credentials, bypasses, placeholder MFA, fake dashboard statistics or unapproved product pages.

## Refactored implementation path

Use the paths that exist after the structure cleanup; do not recreate the legacy `src/shared/api/`, `src/frontend/features/<feature>/services/`, or combined `src/backend/modules/records/{service,repository,models}` layout.

- For a tenant workspace URL, add a thin `src/app/workspace/[organizationId]/.../page.tsx` wrapper that passes `organizationId` and path segments to `TenantDashboard`. The active flow is `TenantDashboard` -> `WorkspaceScreen` -> focused workspace view. Add or update the dispatcher branch and view rather than creating another unreferenced domain page component. The similarly named `features/subcontractors/subcontractors-page.tsx` and `features/workers/workers-page.tsx` currently have no App Router callers.
- Put browser API operations in `src/frontend/services/<domain>.ts`; call `apiRequest()`/`apiDownload()` from `src/frontend/lib/api-client.ts` and get paths from `src/shared/routes/api.ts`. Use `src/shared/routes/pages.ts` for reused app-navigation paths. The current `AdminRequirements` direct API call is an exception, not a template for new code.
- Put domain persistence under its domain folder, for example `src/backend/modules/subcontractors/{model,repository,service}.ts`, `workers/`, and `compliance/`. Keep cross-domain import orchestration in `modules/imports/`; shared record schemas remain in `modules/records/validation.ts`, and shared normalization helpers remain in `modules/shared/record-utils.ts`.
- For platform pages, use `PlatformDashboard` -> `AdminScreen`; the connected requirement-library flow is under `features/admin/admin-requirements.tsx`, `/api/v1/admin/requirements`, and the compliance `platform-library-*` service/repository/model files. Other admin panels remain unavailable until their API paths exist.
- Workspace state provider and reducer live in `src/frontend/features/workspace/`. Treat browser state as UI state only; use authenticated, tenant-scoped APIs for persisted operations.

## Efficient development workflow

- Handle one user-requested outcome at a time. Do not expand a task into unrelated audits, cleanup or implementation.
- Reuse decisions and information already provided in the conversation. Ask only when a missing answer changes a security boundary, user-visible behavior or data operation.
- Before editing, read these instructions and inspect only the relevant files and callers. Avoid repeating full-file reads or searches unless new evidence requires them.
- Make the smallest complete change in one implementation pass. Do not add speculative layers, duplicate documentation or extra status narration.
- Run only checks relevant to the changed code, once after the final edit. Do not repeat checks that already passed unless a later edit affects their coverage. A production build is needed when the task changes build configuration or the user asks for deployment/build verification.
- For authentication, authorization, tenant isolation, database writes or other security-sensitive changes, keep focused tests and checks that verify the security boundary; efficiency must not weaken these protections.
- If a check fails, investigate the cause once. Do not retry the same unchanged command repeatedly; fix an implementation issue or report an environment limitation clearly.
- Give a short final report naming what changed, the checks actually run, and any unresolved blocker. Do not claim unrun checks passed.

## Security and quality

- Maintain strict TypeScript, ESLint, Prettier, Vitest and Playwright. Add meaningful tests for authorization and cross-tenant denial when changing tenant rules. Choose verification according to the workflow above instead of automatically running every check for every change.
- Never log secrets, auth tokens, payment credentials, presigned URLs or confidential document contents. Keep service clients lazy so optional credentials do not block startup.
- Use private storage and short-lived signed operations only. Validate file size/type, scan/quarantine, verify upload completion and authorize each download in the future documents module.
- Use password hashing; do not store plaintext. Auth.js Credentials sign-in verifies active MongoDB users and memberships. The one-time `npm run admin:bootstrap` command creates only the first Super Admin through hidden password input and explicit confirmation. Local self-service signup, verification, reset and invitation flows are unverified and disabled in production until security controls and verification are complete. Do not create demo accounts or bypass authentication.
- Production traffic uses HTTPS. Verify MongoDB TLS/private network, provider encryption-at-rest, EU data-region choices and off-server encrypted backups in actual infrastructure. Self-hosted MongoDB does not encrypt disks at rest automatically. Infrastructure configuration alone does not establish GDPR compliance.
- MFA method, required roles, enrollment, account recovery and enforcement remain unconfirmed. Ask/record those decisions within the authentication work; never invent or implement insecure MFA.
- Database hosting choice, production regions, R2 jurisdiction, SMTP, Stripe plans, recovery objectives, backup retention, monitoring ownership and ongoing infrastructure maintenance remain client decisions. Two months of MVP bug-fix support is distinct from ongoing operations and feature work.
- Nodemailer 10.6.1 is intentionally used for upstream security fixes although Auth.js v4 declares an optional Nodemailer 7 peer; the project does not use Auth.js's built-in EmailProvider. `.npmrc` retains npm reproducibility. Review this compatibility boundary before changing auth email behavior.
- Auth and upload routes do not trust upload tokens. Never wire frontend controls to production operations without server-side authorization and tenant verification.
- Keep marketing/auth/workspace UI in `src/frontend/features`, reusable primitives in `src/frontend/components`, and route entry points thin. Preserve the ECOMPEE Figma visual reference; record frame inspection limits in `docs/FRONTEND_IMPLEMENTATION.md` rather than claiming unverified fidelity.
- Read the matching guide in node_modules/next/dist/docs/ for Next.js 16 APIs before using unfamiliar or version-sensitive conventions. Preserve compatible existing configuration and dependency versions.
- Do not deploy, provision external infrastructure, send emails, create payment products or make production changes from local development tasks.

More architecture details and pending decisions are in docs/.
