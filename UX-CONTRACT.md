# ECOMPEE frontend UX contract

## Product context

- Audience: Irish contractor administrators and reviewers; public prospects; ECOMPEE platform admins.
- Primary jobs: explain the product and support connected evidence workflows.
- Market: Ireland; dates use Europe/Dublin and prices use EUR.
- Locale: English (Ireland).
- Accessibility: WCAG 2.2 AA target.
- Business sources: `docs/PROJECT_SCOPE.md`, `docs/SECURITY.md`, `docs/API_CONVENTIONS.md`, and the approved Figma file linked from `AGENTS.md`.

## Visual and canonical UI map

- Visual source: root `DESIGN.md`; runtime source: `src/app/globals.css`; Tailwind v4 `@theme inline` maps variables to utilities.
- Dialogs: `src/frontend/components/ui/dialog.tsx` (Radix).
- Forms: `src/frontend/components/forms/form-field.tsx`, React Hook Form and Zod where structured validation is needed.
- Tables: `src/frontend/components/ui/table.tsx`; query state stays in the page component.
- Toast: `src/frontend/components/feedback/toaster.tsx`.
- Buttons, badges, pagination and theme provider reuse existing shared primitives.
- Persisted changes must use authenticated APIs. An unconnected screen presents an unavailable state and does not simulate a successful operation.

## Navigation and roles

- Public routes are real, directly navigable App Router pages.
- Authentication uses Auth.js for enabled sign-in flows; self-service routes remain unavailable until enabled for production.
- Protected product screens require an authenticated session and active organization membership.
- `/upload/[token]` must not trust a token or imply the backend has authorized it.
- Subcontractors and workers remain records/submission participants, not sign-in roles.

## State, feedback and destructive actions

- Authenticated tenant screens use API-backed subcontractor and worker records. Search/filter/sort/pagination operate on the records loaded for the current workspace. Empty and no-results states are distinct.
- Archive/remove actions require a named confirmation. Review actions are available only when backed by an authorized API workflow.
- Forms use `noValidate`, inline field errors, preserve entered values, and prevent duplicate submission while busy.
- File upload controls remain unavailable until a secure storage workflow is connected.

## Failure and accessibility

- Use semantic headings, links, buttons, labels and table headers; all icon-only actions have accessible labels.
- Dialogs use the shared Radix owner, Escape and focus restoration. Mobile sidebars have a labeled open/close control.
- Status badges include text; errors and status changes use accessible live regions where appropriate.
- Reduced motion is respected. Tables have horizontal overflow on small screens; no layout may force page-wide horizontal scrolling.

## Verification

- Required: `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test`, `npm run test:e2e`, `npm run build`.
- Compare available Figma reference frames at desktop and responsive widths; record blocked screenshots and unverified routes in `docs/FRONTEND_IMPLEMENTATION.md`.
