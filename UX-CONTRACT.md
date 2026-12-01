# ECOMPEE frontend UX contract

## Product context

- Audience: Irish contractor administrators and reviewers; public prospects; ECOMPEE platform admins.
- Primary jobs: explain the product, request a demo, and preview evidence workflows.
- Market: Ireland; mock dates use Europe/Dublin and prices use EUR.
- Locale: English (Ireland).
- Accessibility: WCAG 2.2 AA target.
- Business sources: `docs/PROJECT_SCOPE.md`, `docs/SECURITY.md`, `docs/API_CONVENTIONS.md`, and the approved Figma file linked from `AGENTS.md`.

## Visual and canonical UI map

- Visual source: root `DESIGN.md`; runtime source: `src/app/globals.css`; Tailwind v4 `@theme inline` maps variables to utilities.
- Dialogs: `src/frontend/components/ui/dialog.tsx` (Radix).
- Forms: `src/frontend/components/forms/form-field.tsx`, React Hook Form and Zod where structured validation is needed.
- Tables: `src/frontend/components/ui/table.tsx`; query state stays in the page component for the current mock-only frontend.
- Toast: `src/frontend/components/feedback/toaster.tsx`.
- Buttons, badges, pagination and theme provider reuse existing shared primitives.
- No backend/API mutations are called from preview UI. All changes stay in in-memory mock state and are labeled as a preview.

## Navigation and role preview

- Public routes are real, directly navigable App Router pages.
- Auth routes validate and show simulated outcomes only; they do not create sessions, send messages or alter Auth.js.
- Product screens live under `/dev-preview/{contractor|reviewer|admin}` and are unavailable when `NODE_ENV=production`.
- Upload previews live under `/dev-preview/upload/{active|expired|invalid}`. `/upload/[token]` must not trust a token or imply the backend has authorized it.
- Subcontractors and workers remain records/submission participants, not sign-in roles.

## State, feedback and destructive actions

- Contractor/admin tables share one mock workspace provider so create/edit/archive and document decisions update related counts and queues.
- Search/filter/sort/pagination operate on the in-memory collection. Empty and no-results states are distinct.
- Mock mutations show a persistent page result or toast and are never described as saved to a real account.
- Archive/remove actions require a named confirmation. Document accept/reject actions show the resulting status. Rejection requires a reason.
- Forms use `noValidate`, inline field errors, preserve entered values, and prevent duplicate submission while busy.
- Upload validation demonstrates file type and size checks; selected bytes are not transmitted or stored.

## Failure and accessibility

- Use semantic headings, links, buttons, labels and table headers; all icon-only actions have accessible labels.
- Dialogs use the shared Radix owner, Escape and focus restoration. Mobile sidebars have a labeled open/close control.
- Status badges include text; errors and status changes use accessible live regions where appropriate.
- Reduced motion is respected. Tables have horizontal overflow on small screens; no layout may force page-wide horizontal scrolling.

## Verification

- Required: `npm run lint`, `npm run format:check`, `npm run typecheck`, `npm test`, `npm run test:e2e`, `npm run build`.
- Compare available Figma reference frames at desktop and responsive widths; record blocked screenshots and unverified routes in `docs/FRONTEND_IMPLEMENTATION.md`.
