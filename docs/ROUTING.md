# Dashboard routing

The `src/app` tree is grouped by purpose without changing public URLs:

```text
src/app/
├── (marketing)/       # /, /features, /how-it-works, /pricing, /contact
├── (auth)/            # /login, /signup, /forgot-password, /reset-password, /invite
├── (external)/upload/ # /upload/[token]
├── admin/             # Platform administration
├── workspace/         # Organization selection and tenant dashboards
├── api/               # Auth.js and versioned route handlers
└── dev-preview/       # Development-only UI previews
```

Parenthesized route groups organize files but are not URL segments. The root layout
owns shared document structure and providers. Marketing and auth components currently
own their own presentation; group layouts should be introduced only when they have
actual shared responsibilities. Keep group routes unique after removing group names.

The application uses explicit Next.js App Router pages for each dashboard section.
The pages call shared server-side dashboard components, which verify the active session
and, for workspace pages, the organization membership before rendering. A URL or a
hidden navigation item does not grant access. Business APIs must independently enforce
their own permissions and tenant scoping.

## Platform administration

The dashboard is `/admin`. Main sections have their own folders under `src/app/admin`:
`customers`, `users`, `requirements`, `subscriptions`, `document-status`, `settings`, `audit-logs`, and
`profile`. Customer details use `/admin/customers/[customerId]`.

`/admin/requirements` is a V1 target route for the ECOMPEE-maintained starter requirement
library and is delivered with the requirements module in Milestone 3. It is not yet present
in the current route tree.

Settings tabs use `/admin/settings` for General, and individual paths for
`documents-reminders`, `notifications-email`, `uploads`, `plans-limits`,
`security-authentication`, and `integrations`. `/admin/settings/general` also opens
General. Unknown paths return Next.js's not-found page.

## Organization workspaces

The entry point `/workspace` resolves the signed-in user and, when necessary, lets them
select an organization. `/workspace/[organizationId]` is that organization's overview.
Each sidebar section has an explicit page under the organization folder. Subcontractor,
worker, document and request details use dynamic ID segments.

Company Admin and Reviewer share the organization URL scheme; the authenticated
membership determines the role. Reviewer accounts cannot open the company-management
sections for subcontractors, training, team, billing, or settings. These route checks
do not replace authorization in real business services or APIs.

The organization ID in a workspace URL is only a selection, not proof of access.
Membership and permissions must be checked server-side on each protected page and API
request. The ID also supports accounts belonging to multiple organizations without a
separate client-controlled active-tenant selection mechanism.

The proposed `/contractor`, `/onboarding`, `/verify-email`, and
`/accept-invitation` paths are not currently defined. Existing flows use `/workspace`,
`/signup/verify`, and `/invite`; any later URL migration must update links and preserve
working verification and invitation links where appropriate. Create pages for new
features as they are implemented and confirmed, rather than creating placeholder routes.

Dashboard data and actions currently use sample UI state. IDs and controls in the
preview are not connected to production business records. Some screen content still
shares the `AdminScreen` or `WorkspaceScreen` component; routes are separate even where
their UI implementation is shared.

Company Admin and Reviewer have distinct navigation and overview content. Sample
workspace changes are held in memory while navigating within an organization and reset
on refresh. On the Company Admin Team page, the separately labelled invitation form
uses the real invitation API; the team table itself remains sample data.

V1 scope, milestone acceptance and deferred-feature status are authoritative in
[`V1_MASTER_SPECIFICATION.md`](./V1_MASTER_SPECIFICATION.md); this file describes route
organization and the current implementation state.
