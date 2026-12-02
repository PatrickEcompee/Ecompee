# ECOMPEE Email Templates Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Send distinct, branded HTML and plain-text versions for verification, team invitation, and password reset emails.

**Architecture:** Add one server-only transactional template module with three separate render functions and shared escaping/brand helpers. Pass each render result through the existing `sendTransactionalEmail` API from its current caller; do not change SMTP transport or email-flow behavior.

**Tech Stack:** TypeScript, Node.js server-only modules, Nodemailer HTML/text message support, inline email-safe HTML.

**Spec:** `docs/superpowers/specs/2026-12-02-ecompee-email-templates-design.md`

## Global Constraints

- Create a distinct HTML template for each of the three existing transactional email types.
- Keep each message's current purpose, dynamic values, expiration period, and security guidance intact.
- Keep a plain-text version for every email.
- Use ECOMPEE navy and electric green for brand identity, with a light body surface for email readability and a green primary action where an action link is present.
- Use table-based layout, inline styles, and system font fallbacks; avoid remote assets that may be blocked by email clients.
- Do not add email types, a template dependency, or change SMTP, token handling, or expiry durations.
- Do not send real emails during implementation checks.

## Review Focus

- A verification code beginning with zero remains six digits in both formats.
- Organization names containing `<`, `>`, `&`, quotes, or apostrophes display safely in HTML.
- Invitation and reset URLs containing query parameters remain valid after HTML-attribute escaping.
- The 15-minute, 48-hour, and 30-minute expiry copy stays aligned with the existing token lifetimes.
- HTML remains readable when remote images and custom fonts are unavailable.

---

### Task 1: Create and connect the three transactional templates

**Files:**
- Create: `src/backend/integrations/email/transactional-templates.ts`
- Modify: `src/backend/auth/registration.ts`
- Modify: `src/backend/auth/invitations.ts`
- Modify: `src/backend/auth/password-reset.ts`

**Interfaces:**
- `createVerificationEmailTemplate(code: string): EmailTemplateContent`
- `createInvitationEmailTemplate(input: { organizationName: string; invitationUrl: string }): EmailTemplateContent`
- `createPasswordResetEmailTemplate(resetUrl: string): EmailTemplateContent`
- `EmailTemplateContent` contains required `text: string` and `html: string` values.

- [x] Implement the three distinct email render functions and shared HTML escaping in `transactional-templates.ts`. Keep the verification code as a string, escape all dynamic HTML text and URL attributes, use inline/table-based markup, and include plain-text copy matching the approved spec.
- [x] Wire `deliverCode`, `inviteStaff`, and `requestPasswordReset` to pass both `text` and `html` to `sendTransactionalEmail`; retain existing subjects, links, error handling, token rollback, and expiration copy.
- [x] Run `npx prettier --check` on changed TypeScript files, `npm run typecheck`, and `git diff --check`. Confirm the existing mailer accepts the new `html` field and do not send email. Do not add or run tests unless the user asks.

---

## Self-review

- Spec coverage: the three templates, matching text fallbacks, safe dynamic interpolation, brand palette, existing SMTP flow, expiration/security copy, and no-send constraint are covered by Task 1.
- Type consistency: all three render functions return the same `EmailTemplateContent` shape accepted by `sendTransactionalEmail`.
- Review focus: leading-zero, HTML escaping, URL escaping, expiry-copy, and blocked-asset cases are explicitly called out for implementation review.
- Proportion: one focused module and three call sites match the small approved change; no new dependency or broader mailer refactor is planned.

