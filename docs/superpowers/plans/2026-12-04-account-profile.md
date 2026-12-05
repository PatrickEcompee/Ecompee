# Account Profile and Password Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make personal profile details and password changes functional for Super Admins and Company Admin owners. Non-owner Company Admins have WORKSPACE-only access; Staff Reviewers are limited to Overview, Documents, and Review Queue. Keep sign-in email read-only and TOTP deferred.

**Architecture:** Add self-service `/api/v1/users/me` profile operations and `/api/v1/users/me/password` using the existing session and API envelope conventions. Keep persistence in a users repository, business rules in a users service, and reuse one client profile component from Super Admin and Company Admin owner profile views.

**Tech Stack:** Next.js 16 App Router Route Handlers, TypeScript, MongoDB/Mongoose, Auth.js v4 Credentials/JWT sessions, Zod, bcryptjs, Tailwind CSS.

**Spec:** [2026-12-04-account-profile-design.md](../specs/2026-12-04-account-profile-design.md)

## Global Constraints

- Every authenticated operation derives the target user from the trusted server session; the browser never selects the user to modify.
- Use Zod at request boundaries, API envelopes from `src/backend/utils/api-response.ts`, shared routes in `src/shared/routes/api.ts`, and browser requests through `src/frontend/lib/api-client.ts`.
- Route Handlers stay thin; database reads and writes stay in the users repository, and the users service owns auth/password rules.
- Do not change sign-in email or introduce TOTP controls in this phase.
- Password changes use the existing bcrypt helper and increment `sessionVersion` so existing sessions must sign in again.

## Review Focus

- A request without an active session or with a stale session version cannot read or update a profile.
- A forged user ID in a request body cannot affect another user.
- Staff Reviewers can open only Overview, Documents, Review Queue and allowed document details; non-owner Company Admins have WORKSPACE access only.
- Incorrect current password never changes the password; a successful change invalidates old sessions.
- Updated display names do not remain stale in the profile or account navigation after saving.

## Task 1: User profile and password APIs

**Files:**
- Modify: `src/backend/modules/users/models/user.ts`
- Create: `src/backend/modules/users/repository.ts`
- Create: `src/backend/modules/users/service.ts`
- Create: `src/shared/validations/profile.ts`
- Create: `src/app/api/v1/users/me/route.ts`
- Create: `src/app/api/v1/users/me/password/route.ts`
- Modify: `src/backend/auth/session.ts`
- Modify: `src/shared/routes/api.ts`

**Interfaces:**
- `GET /api/v1/users/me` returns the authenticated user's `name`, `email`, `jobTitle`, and `contactNumber`.
- `PATCH /api/v1/users/me` accepts `name`, `jobTitle`, and `contactNumber`; it ignores/rejects any target user ID and does not accept email changes.
- `POST /api/v1/users/me/password` accepts `currentPassword`, `newPassword`, and `confirmPassword`; the service verifies the current hash, hashes the new password, atomically updates the record, and increments `sessionVersion`.

- [x] Add optional `jobTitle` and `contactNumber` fields to the user schema. Use bounded trimmed strings and allow an empty value to clear an optional field.
- [x] Add a profile schema and password-change schema using the existing password policy. Require matching new password and confirmation before service execution.
- [x] Add repository methods to fetch profile fields, update profile fields by authenticated user ID, and change password with an optimistic filter on the verified password hash.
- [x] Add service methods that call `requireSession()`, use only `auth.user.id`, reject inactive/stale sessions, verify the current password with `verifyPassword()`, and hash via `hashPassword()`.
- [x] Include the current database-backed name and email on the authenticated user result from `requireSession()` so refreshed pages do not rely on stale JWT profile claims.
- [x] Add Node-runtime Route Handlers that parse JSON safely, validate with Zod, call the service, and map known errors to consistent API envelopes without leaking internal errors.
- [x] Add `apiRoutes.user.me` and `apiRoutes.user.password` paths.
- [x] Review the new routes and service to confirm no client-provided user ID affects persistence.

## Task 2: Shared profile and account security UI

**Files:**
- Create: `src/frontend/features/account/account-profile.tsx`
- Create: `src/frontend/services/profile.ts`
- Modify: `src/frontend/features/admin/admin-screen.tsx`
- Modify: `src/frontend/features/workspace/workspace-profile.tsx`
- Modify: `src/frontend/features/workspace/workspace-screen.tsx`
- Modify: `src/frontend/features/workspace/authenticated-dashboard.tsx`

**Interfaces:**
- Shared client component receives the profile role label and renders details plus Account security.
- `getMyProfile()`, `updateMyProfile()`, and `changeMyPassword()` call the `/me` routes with `apiRequest()` and shared `apiRoutes`.

- [x] Build the shared account component with editable full name, job title, and contact number; display sign-in email as read-only.
- [x] Build the Account security section with current password, new password, and confirmation fields. On success, tell the user the change succeeded and sign them out to the login route because `sessionVersion` invalidates the current session.
- [x] Connect the Super Admin profile view and the shared workspace profile view to the new component. Load current profile values through `getMyProfile()` and update displayed values after a successful save.
- [x] Keep profile routes unavailable to Staff Reviewers and non-owner Company Admins; do not connect MFA or broader profile preferences.
- [x] Limit non-owner Company Admins to the WORKSPACE navigation section and deny the direct profile route while retaining owner-only restrictions on organization features.
- [x] Pass a name-change callback from each dashboard shell to the shared form so navigation reflects a save immediately; on later page loads, read the current name from the authenticated database-backed session user rather than a stale JWT name claim.

## Task 3: Focused validation and documentation

**Files:**
- Modify: `docs/AUTH_MANUAL_CHECKS.md`

- [x] Add concise manual scenarios for profile edits by each role, rejecting invalid input, changing password with correct/incorrect current password, and requiring sign-in again after success.
- [x] Run `npm run typecheck` and `npm run lint` once after the final code edit; resolve findings caused by this change and report any unrelated failure as such.
- [x] Inspect the final diff to confirm the work stayed within profile details, password change, profile access, and the agreed documentation.

