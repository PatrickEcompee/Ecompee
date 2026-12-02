# Dashboard routing

The App Router file structure determines URLs. Parenthesized route groups organize related files without appearing in the URL.

```text
src/app/
├── (marketing)/       # /, /features, /how-it-works, /pricing, /contact
├── (auth)/            # /login, /signup, /verify, /invite, password flows
├── (external)/upload/ # /upload/[token] placeholder
├── admin/             # Platform administrator screens
├── workspace/         # Workspace selection and organization routes
├── api/               # Auth.js, health/readiness, and versioned Route Handlers
```

## Route handling pattern

Most `/workspace/[organizationId]/...` pages are thin wrappers that pass the organization ID and path segments to `TenantDashboard` in `src/frontend/features/workspace/authenticated-dashboard.tsx`. The tenant layout also checks membership, loads the organization name, and mounts `WorkspaceStateProvider` and `WorkspaceShell`. `TenantDashboard` checks access again, rejects reviewer access to company-admin sections, and renders the shared `WorkspaceScreen` dispatcher. The duplicate layout/dashboard access check is present in the current implementation.

`/workspace` resolves the current user's organizations and selects the sole organization or presents a workspace chooser. The organization ID in the URL is a requested tenant scope, never proof of access. Route guards do not replace authorization in each API operation.

Platform routes use the parallel `PlatformDashboard` server wrapper, which requires `platform_super_admin` and renders `AdminScreen` with a route segment. The dashboard and navigation are available; only `/admin/requirements` currently has connected data operations. Other platform panels show empty/unavailable states until their milestone APIs exist; they do not load customer sample records. `/admin/requirements` is connected: `AdminScreen` renders `AdminRequirements`, whose API uses `/api/v1/admin/requirements` to manage the platform starter requirement library.

## Current route groups

### Platform administration

`/admin` is the overview. Sections include customers and customer details, users, requirements, subscriptions, document status, audit logs, profile, and settings. Settings have explicit URLs for general, document reminders, integrations, email notifications, plans/limits, security/authentication, and uploads. The admin screen is shared across those route pages; only the requirements library currently has connected data operations.

### Organization workspaces

`/workspace/[organizationId]` is the organization overview. Explicit nested pages exist for subcontractors and details, workers and details, compliance, team, imports through the workspace UI, documents/review/expiry, requests, reports, billing, training, notifications, profile, and settings. The tenant layout supplies the shared shell; thin page wrappers supply path segments to the dispatcher.

Connected tenant API operations currently cover subcontractors, workers, evidence metadata, organization compliance requirement templates, team invitations/membership actions, and CSV/Excel imports. Document storage/review, public upload tokens, reports, billing, expiry notifications, and training booking are not connected end-to-end. Those navigation destinations render unavailable states. Check the feature service and matching Route Handler before assuming a visible screen persists data.

### External upload

`/upload/[token]` is a safe placeholder and does not validate a token, establish a session, or accept a file.

V1 scope and milestone status are authoritative in [V1_MASTER_SPECIFICATION.md](./V1_MASTER_SPECIFICATION.md); this file records current route organization and implementation state.
