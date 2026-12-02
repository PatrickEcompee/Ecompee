# ECOMPEE Transactional Email Templates

## Intent

Give ECOMPEE's verification, team invitation, and password reset emails a clear, branded presentation that feels consistent with the web application and remains readable in common email clients.

## Goals

- Create a distinct HTML template for each of the three existing transactional email types.
- Keep each message's current purpose, dynamic values, expiration period, and security guidance intact.
- Keep a plain-text version for every email.
- Use ECOMPEE navy and electric green for brand identity, with a light body surface for email readability and a green primary action where an action link is present.
- Use table-based layout, inline styles, and system font fallbacks; avoid remote assets that may be blocked by email clients.

## Non-goals

- Add new email types, marketing messages, unsubscribe handling, or email preferences.
- Change SMTP configuration, delivery behavior, verification rules, token handling, or expiry durations.
- Add an email-template framework or dependency.
- Send real emails as part of implementation or verification.

## Approaches considered

1. **One shared visual template for all emails.** Lowest maintenance, but the verification code, invitation link, and reset link have different content priorities.
2. **Three separate templates with shared brand constants and small escaping helpers.** Chosen: each email can emphasize its own action while retaining the same ECOMPEE palette and safe HTML practices.
3. **Adopt a dedicated email framework or provider.** More capabilities, but unnecessary for the three current SMTP messages and adds dependencies or service coupling.

## Selected design

- Verification email: make the six-digit code the primary, easy-to-copy element; show its existing 15-minute expiry and the existing unrequested-email guidance.
- Invitation email: identify the organization and invitee action; provide a clear invitation link; retain the existing 48-hour expiry and safety guidance.
- Password reset email: provide a clear reset link; retain the existing 30-minute expiry and safety guidance.
- Each template uses the navy brand header, restrained electric-green accents, a light readable content surface, and a text wordmark so the email remains branded when images are blocked.
- Preserve equivalent plain-text content and all existing destinations and security semantics.

## Constraints and implementation calls

- `sendTransactionalEmail` already supports optional HTML, while all three callers currently send text only.
- Keep templates in server-only code and pass HTML and text to the existing mailer.
- Escape dynamic text and attribute values before inserting them into HTML. Continue using the existing generated links and codes without logging or exposing them elsewhere.
- Use inline CSS and semantic link/button markup for broad email-client support. No custom web fonts or external images.

## Acceptance criteria

- Each of the three existing flows sends its tailored HTML and plain-text versions through the current SMTP mailer.
- Dynamic organization name, verification code, and action URL render correctly and safely.
- Existing expiry wording, security guidance, subjects, error behavior, and delivery rollback behavior remain unchanged.
- No actual email is sent during implementation checks.
