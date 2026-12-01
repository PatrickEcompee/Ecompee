# Post V1 and Pre V2 Roadmap

**Status:** Deferred candidates, not V1 commitments  
**Updated:** 1 December 2026  
**Scope authority:** [ECOMPEE V1 Master Specification](./V1_MASTER_SPECIFICATION.md)

## Purpose

This document keeps future product ideas visible without silently expanding the V1 commitment. “Pre V2” means a candidate to discuss with Business Development after the V1 baseline is reviewed; it does not mean approved, scheduled or included in current estimates. For each candidate, define a separate brief, cost, owner and acceptance criteria before implementation.

## Deferred candidates

| Candidate | Future direction | V1 foundation to preserve | Decisions before approval |
| --- | --- | --- | --- |
| Document OCR and automatic extraction | Extract document name, issuer, certificate number, issue date and expiry date, subject to provider cost. Human approval and manual correction remain mandatory; extraction must never declare legal compliance. | Separate file, metadata and human review decision. Preserve provenance and confirmed/unconfirmed field states. | Provider, EU/data-processing region, cost ceiling, retention, accuracy expectations, failure path and human confirmation UX. |
| Multi-industry template libraries | Add curated template sets for hospitality, manufacturing, healthcare and other approved industries. | Store industry/jurisdiction on organizations/templates; separate reusable templates from tenant-specific requirements. | Priority sectors, responsible content owner, source/approval process, localization and liability language. |
| Advanced company roles | Potential five-role model: Owner, Administrator, Compliance Manager, Standard Staff and Read-Only. | V1 authorization uses a permission map and server-side checks; keep audit events for privileged actions. | Full permission matrix, role delegation, user invitation/change workflow, data visibility and audit requirements. |
| Advanced training coordination | Turn V1 All Action Safety email enquiries into coordinated cases with provider assignment, scheduling, status, attendance and completion. | Keep V1 enquiries consent-based and store source evidence references where approved. | Provider responsibilities, customer visibility, booking/payment boundaries, notifications and operating SLA. |
| Managed compliance administration | Assigned ECOMPEE staff work queues for chasing documents and recording customer actions. | V1 platform-admin cross-tenant access is explicit, least-privilege and auditable. | Service model, assigned-tenant access, staff roles, response commitments, customer disclosures and pricing. |
| Advanced imports and migration | Broaden V1 guided CSV/XLSX import to more source systems, larger datasets, file/document attachments, repeated synchronization or migration assistance. | V1 has an import job lifecycle, validation/preview, duplicate handling and audit history. | Source platforms, mapping, volumes, file formats, cleanup, rollback, repeat schedule and priced migration effort. |
| Advanced reporting | Analytics, scheduled exports, PDF report packs, custom filters and trends. | V1 reports are tenant-scoped and export only authorized data. | Required metrics, recipients, schedule, branding and retention. |
| Separate customer invoicing | Build invoices from ECOMPEE to contractor customers only if the need is distinct from Stripe subscription invoices. | V1 subscription invoices/receipts are handled by Stripe. | Invoice issuer, VAT/tax treatment, payment collection, credit notes, accounting integration and legal review. |
| Additional communication/integrations | SMS/WhatsApp, HR/ERP integrations, SSO/SAML and other approved connectors. | Keep provider integrations behind server-side adapters and scoped credentials. | Business case, provider, consent, data scope, support owner and cost. |

## Approval path

1. Discuss the candidate with Business Development and the client after its relevant V1 milestone context is clear.
2. Confirm whether it is an immediate V1 scope change or a later release. Update the V1 Master Specification only if V1 scope is formally changed.
3. Record one-time implementation cost, recurring/provider costs, delivery impact, dependencies, data/security review and testable acceptance criteria.
4. Add approved later work to a versioned backlog or V2 specification; do not treat this roadmap as implementation authorization.

