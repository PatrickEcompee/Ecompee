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
│   │   ├── {page.tsx,audit-logs/page.tsx,document-status/page.tsx,profile/page.tsx,subscriptions/page.tsx,users/page.tsx}
│   │   ├── customers/{page.tsx,[customerId]/page.tsx}
│   │   └── settings/{page.tsx,documents-reminders/page.tsx,general/page.tsx,integrations/page.tsx,notifications-email/page.tsx,plans-limits/page.tsx,security-authentication/page.tsx,uploads/page.tsx}
│   ├── api/
│   │   ├── auth/[...nextauth]/route.ts
│   │   ├── health/route.ts
│   │   ├── internal/ready/route.ts
│   │   └── v1/
│   │       ├── auth/{accept-invitation,forgot-password,register,resend-verification,reset-password,resume-registration,verify-registration}/route.ts
│   │       └── organizations/[organizationId]/
│   │           ├── compliance/requirements/{route.ts,[templateId]/route.ts}
│   │           ├── imports/{route.ts,template/route.ts,[importId]/confirm/route.ts}
│   │           ├── invitations/{route.ts,[invitationId]/route.ts}
│   │           ├── subcontractors/{route.ts,[subcontractorId]/route.ts}
│   │           ├── team/[memberId]/route.ts
│   │           └── workers/{route.ts,[workerId]/route.ts}
│   ├── dev-preview/
│   │   ├── {layout.tsx,page.tsx}
│   │   ├── [role]/[[...segments]]/page.tsx
│   │   └── upload/[state]/page.tsx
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
│   │   ├── compliance/{model.ts,repository.ts,service.ts,starter-templates.ts}
│   │   ├── imports/{import-types.ts,parse-file.ts,repository.ts,service.ts,models/import-audit-event.ts,models/import-job.ts}
│   │   ├── organizations/models/{invitation.ts,membership.ts,organization.ts}
│   │   ├── records/validation.ts
│   │   ├── shared/record-utils.ts
│   │   ├── subcontractors/{model.ts,repository.ts,service.ts}
│   │   └── users/models/{action-token.ts,pending-registration.ts,user.ts}
│   ├── security/{passwords.ts,tenant-access.ts}
│   └── utils/api-response.ts
├── config/{env.ts,public-env.ts}
├── frontend/
│   ├── components/{feedback/toaster.tsx,forms/form-field.tsx,shared/async-state.tsx,shared/empty-state.tsx,shared/theme-provider.tsx,shared/theme-toggle.tsx,ui/badge.tsx,ui/button.tsx,ui/card.tsx,ui/dialog.tsx,ui/dropdown-menu.tsx,ui/input.tsx,ui/pagination.tsx,ui/table.tsx}
│   ├── features/
│   │   ├── auth/{accept-invitation.tsx,auth-page.tsx,invite-staff-form.tsx}
│   │   ├── marketing/{how-timeline.tsx,marketing-page.tsx,workflow-preview.tsx}
│   │   ├── subcontractors/subcontractors-page.tsx
│   │   ├── workers/workers-page.tsx
│   │   └── workspace/{authenticated-dashboard.tsx,checklist-overview.tsx,import-wizard.tsx,team-overview.tsx,unavailable.tsx,workspace-navigation.ts,workspace-shell.tsx}
│   ├── layouts/dashboard-frame.tsx
│   ├── lib/api-client.ts
│   ├── preview/{company-overview.tsx,data-grid.tsx,document-detail.tsx,documents-overview.tsx,mock-data.ts,mock-workspace-provider.tsx,preview-workspace-shell.tsx,request-wizard.tsx,reports-overview.tsx,requests-overview.tsx,subcontractor-detail.tsx,subcontractors-overview.tsx,upload-preview.tsx,worker-detail.tsx,workers-overview.tsx,workspace-billing.tsx,workspace-profile.tsx,workspace-screen.tsx,workspace-settings.tsx}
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
|    2 | `src/frontend/preview/workspace-screen.tsx`                    |   980 |
|    3 | `src/frontend/features/marketing/marketing-page.tsx`           |   954 |
|    4 | `src/frontend/features/auth/auth-page.tsx`                     |   513 |
|    5 | `src/backend/auth/registration.ts`                             |   439 |
|    6 | `src/frontend/preview/company-overview.tsx`                    |   395 |
|    7 | `src/frontend/features/subcontractors/subcontractors-page.tsx` |   278 |
|    8 | `src/frontend/features/workers/workers-page.tsx`               |   250 |
|    9 | `src/frontend/preview/data-grid.tsx`                           |   232 |
|   10 | `src/frontend/preview/mock-data.ts`                            |   217 |
|   11 | `src/backend/modules/imports/service.ts`                       |   208 |
|   12 | `src/backend/modules/imports/repository.ts`                    |   200 |
|   13 | `src/backend/auth/invitations.ts`                              |   192 |
|   14 | `src/backend/modules/workers/service.ts`                       |   177 |
|   15 | `src/app/not-found.tsx`                                        |   162 |

## Subcontractor management example

### Route entry and feature

The App Router page validates tenant manage access before returning the client feature. The parent layout separately verifies active tenant membership and provides navigation.

```tsx
// src/app/workspace/[organizationId]/subcontractors/page.tsx
const access = await authorizeCurrentTenantAccess(organizationId, "organization:manage");
if (!access.allowed) {
  if (access.reason === "unauthenticated") redirect(pageRoutes.login);
  notFound();
}
return (
  <SubcontractorsPage
    organizationId={access.organizationId}
    basePath={pageRoutes.workspaceForOrganization(access.organizationId)}
  />
);
```

`src/frontend/features/subcontractors/subcontractors-page.tsx` owns list/filter/dialog UI and calls typed service functions. It does not read preview context. The preview’s visually similar table remains under `src/frontend/preview/subcontractors-overview.tsx`.

```tsx
// src/frontend/features/subcontractors/subcontractors-page.tsx (excerpt)
const result = await listSubcontractors(organizationId, status);
setRecords(result.subcontractors);
// on submit:
await saveSubcontractor(organizationId, form, editing?.id);
await refresh();
```

### Reusable UI

Shared UI is under `src/frontend/components/ui`; feature pages can use the existing `Button`/`Dialog`/`Input` primitives.

```tsx
// src/frontend/components/ui/button.tsx
export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonStyles({ variant, size }), className)} {...props} />;
}

// src/frontend/features/subcontractors/subcontractors-page.tsx
<Button onClick={() => openForm()}>
  <Plus size={16} /> Add subcontractor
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

### Workspace and preview state

`src/app/workspace/[organizationId]/layout.tsx` verifies membership and renders `WorkspaceShell`; it does not mount a mock provider. `WorkspaceShell` derives the current section from `usePathname()` and uses verified tenant display data passed by the layout.

```tsx
// src/app/dev-preview/layout.tsx
if (process.env.NODE_ENV === "production") notFound();
return <MockWorkspaceProvider>{children}</MockWorkspaceProvider>;

// src/frontend/preview/mock-workspace-provider.tsx
const [state, dispatch] = useReducer(mockWorkspaceReducer, initialMockWorkspace);
return (
  <MockWorkspaceContext.Provider value={{ state, dispatch }}>
    {children}
  </MockWorkspaceContext.Provider>
);
```

Only `/dev-preview` mounts that provider. Its state, reducer, and preview-only views are under `src/frontend/preview`; tenant routes load API-backed data locally in their feature pages. Connected team/compliance/import features also remain usable in their relevant workspace routes. Other production tenant pages render `WorkspaceUnavailable` until a backend workflow exists.

## Adding code in the current style

### Add a page or feature

1. Add a thin App Router `page.tsx` under `src/app`. A dynamic Next 16 page awaits `params: Promise<...>`.
2. Put stateful UI in `src/frontend/features/<area>/`; use primitives from `src/frontend/components`.
3. For tenant pages, use the verified organization ID supplied by server authorization. Keep API authorization independent of the layout gate.
4. Reuse `WorkspaceShell` via the tenant layout. Do not add preview context to production pages.

### Add a connected API operation

1. Add a Zod-validated Route Handler under `src/app/api/v1/...`, returning `apiSuccess`/`apiError`.
2. Add a path builder in `src/shared/routes/api.ts` and a typed operation in `src/frontend/services/<domain>.ts`.
3. Put permission/business logic in the relevant backend domain service. Keep tenant-scoped Mongoose queries in its repository and use its model.
4. Call the frontend service from the feature and update local state/error UI. Avoid direct fetches, hardcoded API paths, service classes, or a query hook for a one-off operation.

## Patterns to keep in mind

- Production pages are direct feature entries for connected subcontractors, workers, team, and compliance paths; unimplemented production routes display a clear unavailable state. `/admin/*` remains protected but its screens are currently unavailable.
- `/dev-preview` still uses a large path dispatcher and in-memory state. It is deliberately isolated and must not be used as an authorization or persistence example.
- Marketing and auth still use multi-screen components selected by props. Split them when changing those areas if it improves the local flow; avoid a broad visual rewrite.
- API request/error handling is centralized; Auth.js `signIn`/`signOut` remains separate. `postAuth()` uses `apiFetch()` because verification UI needs status and error payload fields.
- `src/backend/modules/records/validation.ts` remains shared across subcontractor/worker schemas and import parsing. Domain services/repositories/models are split under their domain module; import confirmation remains cross-domain.
