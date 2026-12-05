# ECOMPEE account profile and password design

## Intent

Make the existing personal profile screens useful for Super Admins and Company Admin owners. Non-owner Company Admins and Staff Reviewers have workspace-only access; Staff Reviewers are limited to Overview, Documents, and Review Queue. The complete authenticator-based two-factor flow will follow as a separate step.

## Goals

- Let Super Admins and Company Admin owners edit their own name, job title, and contact number.
- Let each user change their password by confirming the current password and entering the new password twice.
- Keep sign-in email visible and read-only in this phase.
- Keep profile access owner-only for Company Admins and unavailable to Staff Reviewers; non-owner Company Admins and Reviewers cannot open `/profile` directly.
- Limit Staff Reviewer navigation and direct page access to Overview, Documents, Review Queue and document detail views. Deny other reviewer pages and unrelated API permissions.
- Save profile and password changes through authenticated, validated server APIs scoped to the signed-in user.

## Non-goals and anti-goals

- Do not implement an enable/disable 2FA switch or imply MFA is active. TOTP enrollment, QR display, verification, recovery, login enforcement, and safe disable/recovery controls are deferred together.
- Do not change sign-in email, membership roles, organization settings, notification preferences, or account-recovery policy.
- Do not allow a client-supplied user ID to select the account being edited.

## Approaches

1. **Personal profile sections (selected):** make the existing profile views functional for personal details and password changes. Keep these self-service operations next to the user’s profile. This follows the existing Super Admin and workspace profile routes and avoids making a platform-wide setting control personal accounts.
2. **One new shared Account Security route:** build a separate route used by all role-specific profile pages. This centralizes the form but adds a new page and navigation work without a current need to separate these simple self-service operations.

The user selected the profile-based approach and approved a staged rollout: profiles and password first, complete TOTP afterward.

## Design

- Add persisted optional `jobTitle` and `contactNumber` fields to the user record; keep the existing `name` field as the editable full name. Validate and trim profile values at the request boundary.
- Add self-service profile read/update operations under the users domain. Route handlers validate request bodies and use the common API envelope. The service derives the actor from the authenticated session; repository methods read and update only that user.
- Reuse the profile forms on `/admin/profile` and `/workspace/[organizationId]/profile` for Super Admins and Company Admin owners. Non-owner Company Admins and Staff Reviewers cannot open the profile route. Tenant selection is not used to choose the account being changed.
- Add an **Account security** section to each profile and place the password-change form there. The operation requires the current password. Hash the new password with the existing password helper and increment `sessionVersion`, invalidating existing sessions. After a successful change, require the user to sign in again. Keep the existing email-based forgotten-password flow for users who cannot provide their current password.
- Keep sign-in email read-only. Display profile save and password-change results without exposing internal errors.
- Do not show a TOTP enable/disable control in this phase. In the follow-up, TOTP must be implemented end-to-end before an enable/disable control is presented as usable.

## Constraints and implementation calls

- Follow the current Next.js 16 Route Handler guide before editing handlers.
- Keep database reads/writes in the users repository, authorization/business rules in its service, and UI operations in `src/frontend/services/` using shared API paths.
- Use the authenticated user's ID only; never accept a target user ID from the browser.
- Use the existing minimum password policy and bcrypt helper unless the auth policy is separately changed.
- Make the updated name and profile details visible on the current profile screen after a save; ensure the surrounding account UI does not continue showing stale profile data.
- Do not edit or claim broader platform/workspace settings are functional as part of this work.

## Acceptance

- Super Admins and Company Admin owners can view and update only their own name, job title, and contact number from their profile page.
- Non-owner Company Admins see only WORKSPACE and cannot navigate to Profile directly.
- Staff Reviewers see only Overview, Documents, and Review Queue within WORKSPACE; other direct pages and unrelated API permissions are denied.
- Sign-in email remains read-only.
- Invalid profile values are rejected with the normal API error envelope; requests cannot update another user's profile.
- Correct current password plus a valid new password changes the password; incorrect current password leaves it unchanged.
- Successful password change invalidates existing sessions and requires a new sign-in.
- The UI reports success/failure and displays saved profile values without a page reload showing stale data.
- No 2FA control indicates that TOTP is enabled or available in this phase.
