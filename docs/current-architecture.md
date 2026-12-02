# Current Architecture

This describes the implementation after the structure cleanup. The code remains a Next.js modular monolith; connected workflows and preview or unavailable screens are called out separately.

## Project structure

The stack is Next.js 16 App Router and Route Handlers, React 19, TypeScript, Tailwind CSS 4, Radix UI primitives, Lucide, Auth.js v4 Credentials, MongoDB/Mongoose, Zod, Nodemailer/SMTP, Stripe, R2 through the AWS S3 SDK, ExcelJS and Node-cron. Vitest and Playwright are present. Current forms use React state and native form/FormData; React Hook Form is not installed.

```text
src/app/        URL pages, layouts, and HTTP Route Handlers
src/frontend/   UI features, shared components, API client, services, and isolated preview state
src/backend/    Auth/security, database, domain modules, and provider integrations
src/shared/     Browser-safe route builders, constants, types, validation, and utilities
src/config/     Validated public and server environment access
src/workers/    Separate scheduler process
tests/          Vitest and Playwright tests
docs/           Scope, architecture, API, security, operations, and onboarding notes
```

Backend business modules now separate `subcontractors/`, `workers/`, and `compliance/` service/repository/model files. `imports/` remains a cross-domain module because import confirmation writes more than one record type. Organizations and user identity models remain under their modules. `records/validation.ts` holds record schemas reused by API boundaries and imports.

## Frontend and routes

`src/app` owns URL structure. `(marketing)`, `(auth)`, and `(external)` are route groups; they do not add URL segments. The root layout loads fonts, global CSS, theme state, and toast UI. The tenant workspace layout at `src/app/workspace/[organizationId]/layout.tsx` verifies the active tenant and membership on the server, loads the organization name, and mounts the shared `WorkspaceShell`.

Authenticated tenant pages now render feature components directly. Subcontractor and worker pages use API-backed feature components; compliance and team pages render their connected feature components. Other tenant pages display an explicit “not connected” state. Platform `/admin/*` routes still require a Super Admin session but currently render an unavailable state rather than fabricated customer or billing data.

`src/app/dev-preview` is isolated from production. Its layout mounts `MockWorkspaceProvider`; `src/frontend/preview/` contains its reducer, mock data, shell adapter, dispatcher, and preview-only views. The preview dispatcher remains large, but production tenant routes no longer import it or consume preview state.

Marketing pages still share the large client component `src/frontend/features/marketing/marketing-page.tsx`, selected by a `page` prop. Marketing copy/pricing are presentation content. The contact form only validates locally and shows a preview confirmation. Auth routes share `AuthPage(screen=...)`; login uses Auth.js `signIn`, while matching self-service API flows are disabled in production until their security controls are verified.

Feature UI lives in `src/frontend/features`; reusable primitives and shared UI are in `src/frontend/components`. Connected API operations live in `src/frontend/services/{auth,subcontractors,workers,requirements,imports,team}.ts`. Components use local React state and effects; there is no data cache/query library or custom hook layer.

```text
Page -> feature -> frontend service -> apiRequest/apiDownload
     -> shared/routes/api.ts -> apiFetch -> Route Handler
```

`src/frontend/lib/api-client.ts` handles fetch, API envelope parsing, and `ApiClientError`. Auth-specific `postAuth()` uses the same `apiFetch` transport but preserves response status and payload fields used by verification UI. `src/shared/routes/api.ts` owns API path construction and URL-encodes dynamic segments. `src/shared/routes/pages.ts` holds commonly reused page paths, including organization workspaces. One-off links remain local to their UI.

Public environment values come from `src/config/public-env.ts`; secret/server configuration is validated in `src/config/env.ts` using `src/shared/validations/env-schema.ts`. Server-only database and provider modules stay under `src/backend`.

## Backend request flow

Next Route Handlers under `src/app/api` are the HTTP boundary; there is no controller layer. Handlers parse route/query/body inputs with Zod, call a backend service, and return the `{ success, data }` or `{ success: false, error }` envelope from `src/backend/utils/api-response.ts`. Services apply identity, tenant, permission, and business rules. Repositories own tenant-scoped Mongoose reads/writes. Models own schemas and indexes.

```text
Route Handler -> domain service -> repository -> Mongoose model -> MongoDB
```

`src/backend/database/mongoose.ts` caches the connection/promise on `globalThis`. Auth/session, organization lookup, and some security operations intentionally query Mongoose directly; they do not all use repository wrappers. `src/backend/modules/imports/service.ts` coordinates parsing, preview, audit records, and confirmed writes through import and domain repositories. Email, storage, and Stripe clients are lazy adapters. Stripe and R2 do not currently have customer billing or document business routes.

## Implemented data flows

### Login

```text
src/app/(auth)/login/page.tsx
 -> src/frontend/features/auth/auth-page.tsx (AuthPage screen="login")
 -> next-auth/react signIn("credentials")
 -> src/app/api/auth/[...nextauth]/route.ts
 -> src/backend/auth/index.ts authorize()
 -> connectDatabase(), credentials validation, User lookup, verifyPassword(), active membership check
 -> JWT/session callbacks; redirect to /workspace
 -> src/app/workspace/page.tsx getCurrentWorkspaceAccess()
 -> workspace picker or organization route
```

`requireSession()` in `src/backend/auth/session.ts` re-reads the active user and checks `sessionVersion`; tenant page layouts and API services independently authorize tenant access. Registration, verification, reset, and invitation code exists, but self-service routes are disabled in production.

### Tenant subcontractor create/list/update/archive

```text
src/app/workspace/[organizationId]/subcontractors/page.tsx
 -> authorizeCurrentTenantAccess(..., "organization:manage")
 -> src/frontend/features/subcontractors/subcontractors-page.tsx
 -> src/frontend/services/subcontractors.ts
 -> apiRequest() + apiRoutes.organization(id).subcontractors()/subcontractor(id)
 -> src/app/api/v1/organizations/[organizationId]/subcontractors/route.ts
    or [subcontractorId]/route.ts
 -> src/backend/modules/subcontractors/service.ts
 -> src/backend/modules/subcontractors/repository.ts
 -> src/backend/modules/subcontractors/model.ts -> MongoDB
 -> API envelope -> component local state and table
```

The page fetches active or archived lists, creates/edits through POST/PATCH, and archives through DELETE. The route validates the request, the service checks `organization:manage` and resolves the session actor, and the repository scopes writes by verified organization. The unique organization/name index remains unchanged. `SubcontractorPage` does not calculate document completeness because there is no production document data path.

Workers follow the same route/service/repository/model flow in `src/backend/modules/workers/`; worker services verify that the parent subcontractor is active and belongs to the verified tenant. Compliance checklist reads/writes use `src/backend/modules/compliance/`. Team and import frontends use `src/frontend/services/team.ts` and `imports.ts`.

### Preview and unavailable pages

`/dev-preview` renders `src/frontend/preview/workspace-screen.tsx` with `mockWorkspaceReducer` state from `src/frontend/preview/mock-data.ts`. Those screens are in-memory examples and do not control access or persist changes. Production document review/upload, requests, reports, billing, notifications, detail pages, training, and most settings are not connected; their tenant pages now say so rather than showing preview business records. `/upload/[token]` remains a safe placeholder without token-backed upload.

## Tenant access

`User` is a platform identity. `OrganizationMembership` links a user to an organization as `contractor_admin` or `contractor_reviewer`; `platform_super_admin` does not get implicit tenant access. `authorizeCurrentTenantAccess()` verifies active identity, organization, membership, and requested permission using trusted server-side records. A URL organization ID is a lookup key, not authorization. Domain repositories filter by the verified organization ID. Worker writes also validate the linked subcontractor under that same organization. There are no subcontractor or worker logins.

## Maintainability notes

- The strongest boundaries are thin Route Handlers, Zod input validation, shared API envelopes/path builders, explicit tenant authorization, and service/repository splits in the domain modules.
- Preview data is now isolated under `frontend/preview`; its 980-line dispatcher remains the main refactoring concentration point. Marketing (954 lines) and auth (513 lines) still contain several screens in large client files, although marketing route selection now lives in the App Router pages.
- `globals.css` is 2,911 lines and still mixes global tokens with a large set of legacy workspace styles. Migrate styles selectively while preserving appearance.
- Some feature data logic still sits in client components; there is no shared query/cache abstraction. Keep local state unless more than one feature needs the same behavior.
- Many UI areas remain intentionally unavailable until server workflows exist. Do not infer backend connectivity from the presence of a preview panel, adapter, or marketing claim.
