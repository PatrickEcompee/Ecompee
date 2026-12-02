# Code Patterns

Practical guide to the post-refactor source layout. For feature status and larger data-flow context, see [current-architecture.md](current-architecture.md). The tree lists every current source file; empty directories were removed.

## Complete `src/` tree

```text
src/
├── app/
│   ├── (auth)/
│   │   ├── forgot-password/{page.tsx,sent/page.tsx}
│   │   ├── invite/page.tsx
│   │   ├── login/page.tsx
│   │   ├── reset-password/page.tsx
│   │   ├── signup/page.tsx
│   │   └── verify/page.tsx
│   ├── (external)/upload/[token]/page.tsx
│   ├── (marketing)/{page.tsx,contact/page.tsx,features/page.tsx,how-it-works/page.tsx,pricing/page.tsx}
│   ├── admin/
│   │   ├── {page.tsx,audit-logs/page.tsx,document-status/page.tsx,profile/page.tsx,requirements/page.tsx,subscriptions/page.tsx,users/page.tsx}
│   │   ├── customers/{page.tsx,[customerId]/page.tsx}
│   │   └── settings/{page.tsx,documents-reminders/page.tsx,general/page.tsx,integrations/page.tsx,notifications-email/page.tsx,plans-limits/page.tsx,security-authentication/page.tsx,uploads/page.tsx}
│   ├── api/
│   │   ├── auth/[...nextauth]/route.ts
│   │   ├── health/route.ts
│   │   ├── internal/ready/route.ts
│   │   └── v1/
│   │       ├── auth/{accept-invitation,forgot-password,register,resend-verification,reset-password,resume-registration,verify-registration}/route.ts
│   │       ├── admin/requirements/{route.ts,[trade]/route.ts}
│   │       └── organizations/[organizationId]/
│   │           ├── compliance/requirements/{route.ts,[templateId]/route.ts}
│   │           ├── imports/{route.ts,template/route.ts,[importId]/confirm/route.ts}
│   │           ├── invitations/{route.ts,[invitationId]/route.ts}
│   │           ├── subcontractors/{route.ts,[subcontractorId]/route.ts}
│   │           ├── team/[memberId]/route.ts
│   │           └── workers/{route.ts,[workerId]/route.ts}
│   ├── workspace/
│   │   ├── page.tsx
│   │   └── [organizationId]/
│   │       ├── {layout.tsx,page.tsx}
│   │       ├── billing/page.tsx
│   │       ├── compliance/page.tsx
│   │       ├── documents/{page.tsx,expiry/page.tsx,review/page.tsx,[documentId]/page.tsx}
│   │       ├── notifications/page.tsx
│   │       ├── profile/page.tsx
│   │       ├── reports/page.tsx
│   │       ├── request/{page.tsx,[requestId]/page.tsx}
│   │       ├── requests/page.tsx
│   │       ├── settings/page.tsx
│   │       ├── subcontractors/{page.tsx,[subcontractorId]/page.tsx}
│   │       ├── team/page.tsx
│   │       ├── training/page.tsx
│   │       └── workers/{page.tsx,[workerId]/page.tsx}
│   ├── {globals.css,layout.tsx,not-found.tsx}
├── backend/
│   ├── auth/{action-token.ts,index.ts,invitations.ts,password-reset.ts,registration.ts,self-service-availability.ts,session.ts,workspaces.ts}
│   ├── database/mongoose.ts
│   ├── integrations/{email/mailer.ts,storage/r2.ts,stripe/client.ts}
│   ├── modules/
│   │   ├── compliance/{model.ts,repository.ts,service.ts,starter-templates.ts,platform-library-model.ts,platform-library-repository.ts,platform-library-service.ts}
│   │   ├── imports/{import-types.ts,parse-file.ts,repository.ts,service.ts,models/import-audit-event.ts,models/import-job.ts}
│   │   ├── organizations/models/{invitation.ts,membership.ts,organization.ts}
│   │   ├── records/validation.ts
│   │   ├── shared/record-utils.ts
│   │   ├── subcontractors/{model.ts,repository.ts,service.ts}
│   │   ├── workers/{model.ts,repository.ts,service.ts}
│   │   └── users/models/{action-token.ts,pending-registration.ts,user.ts}
│   ├── security/{passwords.ts,tenant-access.ts}
│   └── utils/api-response.ts
├── config/{env.ts,public-env.ts}
├── frontend/
│   ├── components/{feedback/toaster.tsx,forms/form-field.tsx,shared/async-state.tsx,shared/empty-state.tsx,shared/theme-provider.tsx,shared/theme-toggle.tsx,ui/badge.tsx,ui/button.tsx,ui/card.tsx,ui/dialog.tsx,ui/dropdown-menu.tsx,ui/input.tsx,ui/pagination.tsx,ui/table.tsx}
│   ├── features/
│   │   ├── admin/{admin-requirements.tsx,admin-screen.tsx,admin-settings.tsx,admin-users.tsx}
│   │   ├── auth/{accept-invitation.tsx,auth-page.tsx,invite-staff-form.tsx}
│   │   ├── marketing/{how-timeline.tsx,marketing-page.tsx,workflow-illustration.tsx}
│   │   ├── subcontractors/subcontractors-page.tsx
│   │   ├── workers/workers-page.tsx
│   │   └── workspace/{authenticated-dashboard.tsx,checklist-overview.tsx,company-overview.tsx,data-grid.tsx,document-detail.tsx,documents-overview.tsx,import-wizard.tsx,reports-overview.tsx,request-wizard.tsx,requests-overview.tsx,subcontractor-detail.tsx,subcontractors-overview.tsx,team-overview.tsx,unavailable.tsx,worker-detail.tsx,workers-overview.tsx,workspace-billing.tsx,workspace-navigation.ts,workspace-profile.tsx,workspace-screen.tsx,workspace-settings.tsx,workspace-shell.tsx,workspace-state-provider.tsx,workspace-state.ts}
│   ├── layouts/dashboard-frame.tsx
│   ├── lib/api-client.ts
│   └── services/{auth.ts,imports.ts,requirements.ts,subcontractors.ts,team.ts,workers.ts}
├── shared/
│   ├── constants/{admin-settings.ts,permissions.ts}
│   ├── routes/{api.ts,pages.ts}
│   ├── types/tenant.ts
│   ├── utils/cn.ts
│   └── validations/{admin-bootstrap.ts,auth.ts,env-schema.ts}
├── types/next-auth.d.ts
└── workers/{logger.ts,scheduler.ts}
```

## Largest source files

Physical line counts, including comments and blank lines; CSS is included.

| Rank | File                                                           | Lines |
| ---: | -------------------------------------------------------------- | ----: |
|    1 | `src/app/globals.css`                                          | 2,911 |
|    2 | `src/frontend/features/workspace/workspace-screen.tsx`         | 1,496 |
|    3 | `src/frontend/features/marketing/marketing-page.tsx`           |   968 |
|    4 | `src/frontend/features/admin/admin-screen.tsx`                 |   963 |
|    5 | `src/frontend/features/auth/auth-page.tsx`                     |   554 |
|    6 | `src/backend/auth/registration.ts`                             |   445 |
|    7 | `src/frontend/features/workspace/company-overview.tsx`         |   422 |
|    8 | `src/backend/modules/imports/service.ts`                       |   384 |
|    9 | `src/frontend/features/admin/admin-settings.tsx`               |   381 |
|   10 | `src/frontend/features/workspace/checklist-overview.tsx`       |   381 |
|   11 | `src/frontend/features/workspace/workspace-shell.tsx`          |   296 |
|   12 | `src/backend/auth/invitations.ts`                              |   283 |
|   13 | `src/frontend/features/subcontractors/subcontractors-page.tsx` |   278 |
|   14 | `src/frontend/features/workspace/import-wizard.tsx`            |   277 |
|   15 | `src/frontend/features/workspace/team-overview.tsx`            |   262 |

## Subcontractor management example

### Route entry and feature

The page is a thin route wrapper. `TenantDashboard` performs tenant authorization and sends the route segment to the shared `WorkspaceScreen` dispatcher. The layout also verifies access and supplies the shell/provider.

```tsx
// src/app/workspace/[organizationId]/subcontractors/page.tsx
export default async function Page({ params }: { params: Promise<{ organizationId: string }> }) {
  const { organizationId } = await params;
  return <TenantDashboard organizationId={organizationId} path={["subcontractors"]} />;
}
```

`TenantDashboard` in `src/frontend/features/workspace/authenticated-dashboard.tsx` checks `organization:read` and passes the verified tenant ID to `WorkspaceScreen`. `WorkspaceScreen` loads live subcontractor/worker records into `WorkspaceStateProvider`, branches on `path.join("/")`, and renders `SubcontractorsOverview`; its form handlers call `src/frontend/services/subcontractors.ts`. The separate `src/frontend/features/subcontractors/subcontractors-page.tsx` is present but has no current caller, so it is not the active route flow.

```tsx
// src/frontend/features/workspace/workspace-screen.tsx (excerpt)
const [activePayload, archivedPayload] = await Promise.all([
  listSubcontractors(organizationId),
  listSubcontractors(organizationId, "archived"),
]);
dispatch({
  type: "load-subcontractors",
  records: [...activePayload.subcontractors, ...archivedPayload.subcontractors],
});
```

### Reusable UI

Shared UI is under `src/frontend/components/ui`; feature pages can use the existing `Button`/`Dialog`/`Input` primitives.

```tsx
// src/frontend/components/ui/button.tsx
export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonStyles({ variant, size }), className)} {...props} />;
}

// src/frontend/features/admin/admin-requirements.tsx
<Button variant="secondary" onClick={() => void save()}>
  <Save size={14} /> Save template
</Button>;
```

### Frontend service, API client, and routes

```ts
// src/frontend/services/subcontractors.ts
export async function saveSubcontractor(
  organizationId: string,
  input: Record<string, unknown>,
  id?: string,
) {
  const routes = apiRoutes.organization(organizationId);
  const payload = await apiRequest<{ subcontractor: SubcontractorRecord }>(
    id ? routes.subcontractor(id) : routes.subcontractors(),
    { method: id ? "PATCH" : "POST", body: jsonBody(input) },
  );
  return { record: payload.subcontractor };
}
```

`apiRequest()` sets JSON content type when needed, reads the shared envelope, and throws `ApiClientError` for failed or malformed responses. `apiDownload()` handles file responses. Both use `apiFetch()` in `src/frontend/lib/api-client.ts`.

```ts
// src/shared/routes/api.ts
const segment = (value: string) => encodeURIComponent(value);
const base = `/api/v1/organizations/${segment(organizationId)}`;
return {
  subcontractors: (options) => withQuery(`${base}/subcontractors`, options),
  subcontractor: (id: string) => `${base}/subcontractors/${segment(id)}`,
};
```

### Route Handler through MongoDB

```ts
// src/app/api/v1/organizations/[organizationId]/subcontractors/route.ts
const parsed = subcontractorInputSchema.safeParse(body);
if (!parsed.success) return apiError("VALIDATION_ERROR", "Enter valid subcontractor details.", 400);
const result = await createSubcontractor(organizationId, parsed.data);
if (!result.allowed) {
  if (result.reason === "duplicate")
    return apiError("CONFLICT", "A subcontractor with this company name already exists.", 409);
  return tenantAccessErrorResponse(result)!;
}
return apiSuccess({ subcontractor: result.record }, 201);
```

```ts
// src/backend/modules/subcontractors/service.ts
const access = await authorizeCurrentTenantAccess(organizationId, "organization:manage");
if (!access.allowed) return access;
const auth = await requireSession();
if (!auth.authenticated) return { allowed: false as const, reason: "unauthenticated" as const };
const record = await recordsRepository.createSubcontractorRecord({
  ...input,
  organizationId: access.organizationId,
  normalizedName: normalizeName(input.name),
  createdBy: auth.user.id,
  updatedBy: auth.user.id,
});
```

```ts
// src/backend/modules/subcontractors/repository.ts
export const updateSubcontractorRecord = (
  organizationId: string,
  id: string,
  values: Record<string, unknown>,
) =>
  Subcontractor.findOneAndUpdate({ _id: id, organizationId, status: "active" }, values, {
    new: true,
    runValidators: true,
  })
    .lean()
    .exec();
```

`src/backend/modules/subcontractors/model.ts` defines the existing `Subcontractor` Mongoose model. It requires `organizationId`, creator/updater IDs, and a unique compound index on `{ organizationId, normalizedName }`. The repository keeps the tenant ID in its query filters. The worker service also checks that a linked subcontractor is active and belongs to that organization.

### Tenant authorization

`authorizeCurrentTenantAccess()` in `src/backend/security/tenant-access.ts` derives the actor from the current server session and database membership. `hasPermission()` in `src/shared/constants/permissions.ts` applies the role matrix. The page gate is useful for routing, while each API service independently checks permissions before database work.

```ts
// src/shared/constants/permissions.ts
export function hasPermission(role: UserRole, permission: Permission): boolean {
  return role !== "platform_super_admin" && rolePermissions[role].includes(permission);
}
```

The URL organization ID is not proof of access. The service passes the verified organization ID to repositories. Super Admin has no implicit tenant permission.

### Workspace state

`src/app/workspace/[organizationId]/layout.tsx` verifies membership and mounts `WorkspaceStateProvider` plus `WorkspaceShell`. Tenant pages dispatch through `WorkspaceScreen` and use the shared workspace reducer for UI state.

```tsx
// src/frontend/features/workspace/workspace-state-provider.tsx
const [state, dispatch] = useReducer(workspaceReducer, initialWorkspaceState);
return (
  <WorkspaceStateContext.Provider value={{ state, dispatch }}>
    {children}
  </WorkspaceStateContext.Provider>
);
```

The provider/reducer implementation is in `src/frontend/features/workspace/workspace-state{,-provider}.ts*`. It caches API-backed subcontractor and worker records for the authenticated tenant screens. Unconnected workflows display unavailable states and do not create client-side records.

## Adding code in the current style

### Add a page or feature

1. Add a thin App Router `page.tsx` under `src/app`. A dynamic Next 16 page awaits `params: Promise<...>`.
2. Put stateful UI in `src/frontend/features/<area>/`; use primitives from `src/frontend/components`.
3. For tenant pages, use the verified organization ID supplied by server authorization. Keep API authorization independent of the layout gate.
4. Reuse `WorkspaceShell` via the tenant layout.

### Add a connected API operation

1. Add a Zod-validated Route Handler under `src/app/api/v1/...`, returning `apiSuccess`/`apiError`.
2. Add a path builder in `src/shared/routes/api.ts` and a typed operation in `src/frontend/services/<domain>.ts`.
3. Put permission/business logic in the relevant backend domain service. Keep tenant-scoped Mongoose queries in its repository and use its model.
4. Call the frontend service from the feature and update local state/error UI. Avoid direct fetches, hardcoded API paths, service classes, or a query hook for a one-off operation.

## Patterns to keep in mind

- Tenant route pages dispatch through `TenantDashboard` and the shared `WorkspaceScreen`; some direct domain page components exist but are currently unused. Connected records use centralized services; unimplemented flows show unavailable UI. Most `/admin/*` panels are unconnected, with `/admin/requirements` as the current API-backed exception.
- Marketing and auth still use multi-screen components selected by props. Split them when changing those areas if it improves the local flow; avoid a broad visual rewrite.
- API request/error handling is centralized; Auth.js `signIn`/`signOut` remains separate. `postAuth()` uses `apiFetch()` because verification UI needs status and error payload fields.
- `src/backend/modules/records/validation.ts` remains shared across subcontractor/worker schemas and import parsing. Domain services/repositories/models are split under their domain module; import confirmation remains cross-domain.
