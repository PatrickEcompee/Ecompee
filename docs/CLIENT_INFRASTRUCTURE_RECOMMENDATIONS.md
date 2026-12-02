# ECOMPEE V1 — Recommended Platforms and Infrastructure

**Subject:** ECOMPEE V1 — Recommended Platforms and Infrastructure

Hi Team,

We reviewed the ECOMPEE V1 requirements and current application architecture. Our recommendations are below.

| Service | Required for V1? | Recommended platform | When needed |
|---|---|---|---|
| Domain and DNS | Yes | Cloudflare DNS | Before staging or production |
| Hosting / VPS | Yes | Contabo VPS, running Ubuntu 24.04 | Before deployment |
| Database | Yes | MongoDB installed on the Contabo VPS | During deployment |
| Cloud document storage | Yes | Cloudflare R2 | During document-upload development; before production |
| Business and transactional email | Yes | First try the client’s existing email/SMTP service; use a dedicated email provider only if needed | During email-feature development |
| GitHub | Yes | GitHub Free with a private repository | Now |
| Authentication | Yes; no separate provider account | Auth.js with MongoDB | During development |
| Payment gateway | Yes | Stripe | During billing development; before launch |
| AI APIs / AI agents | No | None for V1 | Not needed |

## Reasons, costs, client requirements, and setup

### Domain and DNS

Cloudflare provides DNS management for the application and can also support domain registration. A `.com` domain is currently listed at **$11.17/year** through [Cloudflare Registrar](https://pricing.registrar.cloudflare.com/?q=com).

The client will confirm and purchase the domain and create the account. After that, our team can help configure DNS records.

### Hosting / VPS

We recommend Contabo as a cost-effective VPS option for the Next.js app, worker, and MongoDB. Its Cloud VPS 8 is currently listed at **€11.20/month for the first 24 months**, then **€14/month**, with 8 vCPU cores, 24 GB RAM, and 300 GB SSD. [Contabo pricing](https://contabo.com/en-us/locations/europe/)

The client will confirm the platform, create the account, and complete billing. Our team can then help configure Ubuntu, the firewall, Nginx, PM2, and deployment.

### Database

MongoDB is the confirmed V1 database. Keeping it on the same VPS avoids a separate database subscription and allows the application to connect locally, reducing network latency. The database will share the VPS’s resources with the app and worker, so resource use and backups need to be managed. There is **no separate database service fee** beyond the VPS cost.

The client will approve the VPS and billing. Our team can install and secure MongoDB, restrict access, and configure the application connection.

### Cloud document storage

Cloudflare R2 is recommended for privately storing submitted documents. Its standard tier includes **10 GB-month and request allowances at no charge**; additional standard storage is **$0.015/GB-month**. [Cloudflare R2 pricing](https://developers.cloudflare.com/r2/pricing/)

The client will create and fund the Cloudflare account. Our team can configure the private bucket, access policies, and application integration.

### Business and transactional email

We will first try to use the client’s existing business email or SMTP service for application emails. If it cannot support the required sending volume or deliverability, we can recommend a dedicated email provider. As a fallback, Resend lists a free tier of **3,000 emails/month** and a **$20/month** plan for 50,000 emails. [Resend pricing](https://resend.com/pricing)

Please confirm what email or SMTP service is already available and its sending limits. The client will own the account and billing. Once confirmed, our team can help configure and test the connection. Any credentials should be shared securely.

### GitHub

GitHub Free supports a private repository at **$0/month** and is suitable for V1 development. [GitHub plans](https://github.com/pricing)

The client will create or confirm the ECOMPEE-owned GitHub organization and invite our team using named accounts. We can configure repository permissions, branch protections, and GitHub Actions.

### Authentication

V1 uses Auth.js with application user and membership records in MongoDB, so a separate authentication provider is not needed and has no separate service fee.

The client will confirm the MFA and account-recovery policy. Our team can configure Auth.js, role checks, and tenant access controls in the application.

### Payment gateway

Stripe is recommended for subscription checkout, subscription lifecycle, and subscription invoices or receipts. Standard EEA card payments are listed at **1.5% + €0.25 per successful transaction**; fees vary by payment method. [Stripe Ireland pricing](https://stripe.com/ie/pricing)

The client will create and fund the Stripe account and confirm plan pricing and tax/VAT settings. Our team can configure checkout, webhooks, and subscription handling after those decisions are confirmed.

### AI APIs / AI agents

AI is not required for V1. OCR, AI extraction, and automated document or legal-compliance decisions are outside the agreed V1 scope. No account or cost is needed.

The client will confirm the recommended platforms, create the accounts, and complete any required purchases and billing. After that, our team can help with the setup, access keys, credentials, and technical configuration for each service.

For production, we will also agree on encrypted off-server database backups and restore checks, plus a recovery procedure for R2 documents. HTTPS certificates can be issued at no charge through [Let’s Encrypt](https://letsencrypt.org/).

For now, these are the services required or recommended for V1. If additional services are needed later, we will explain the reason before requesting them.

Regards,  
**ECOMPEE Development Team**
