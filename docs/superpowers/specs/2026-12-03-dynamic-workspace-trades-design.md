# Industry-Based Checklists Design

## Status

Supersedes the earlier requirement-level-industry design after the owner clarified the intended grouping on 3 December 2026. Built-in industries are Construction, Manufacturing and Healthcare, each with an empty tenant-owned checklist. Company Admins can add organization-scoped industries; these are available to their subcontractors, workers, templates and imports only. ECOMPEE does not supply starter requirement templates.

## Intent

Use Industry as the classification for subcontractors, workers and evidence checklists. Remove trade as a stored or displayed product concept. Users select an industry checklist, then manage requirements within it.

## Data and behavior

- Subcontractor and worker records each store one supported industry. Industry is not stored on the contractor organization/workspace.
- Platform and tenant requirement templates are unique by industry. Each requirement contains only a document name and evidence owner (`company` or `worker`). Remove the old type code, requirement-level industry and custom industry label.
- Document evidence remains separately linked to its selected requirement and keeps issuer, certificate number, issue date, expiry and no-expiry metadata. Evidence captures the owner record's industry at creation.
- Company and worker evidence scopes remain separate. Worker industry is an explicit record field and can differ from the parent subcontractor.
- Requirement requests and evidence creation must match the requirement template to the selected evidence owner's industry and preserve tenant authorization.
- Imports use industry on subcontractor, worker and requirement rows; requirement rows carry name and company/worker evidence scope.
- Construction starter rows combine the prior construction trade examples and keep their requirement IDs where existing records are migrated. Manufacturing and Healthcare templates start empty pending client samples/review.

## Migration

The manual migration maps legacy subcontractor and worker trade values to Construction, regroups legacy requirements under their existing row industry where supported (otherwise Construction), removes requirement type fields and preserves requirement IDs so evidence references remain valid. It updates evidence industry snapshots from their owner records, drops obsolete unique indexes, and creates the industry indexes. The migration is idempotent and requires a database backup plus explicit `MIGRATE_TRADE_TO_INDUSTRY=CONFIRM`; it is not run as part of local implementation.

## Approach

Replace the trade classification and checklist key with industry end-to-end. This follows the owner's explicit request, uses the existing controlled industry list, and keeps the existing tenant boundaries and company/worker evidence distinction.

## Acceptance

- Built-in industries and workspace-specific industries are available in contractor, worker, checklist and import flows; custom industries never resolve in another tenant.
- Checklist screens show industries, then requirements; there are no trade labels, type codes or per-row industry selectors.
- Requirement requests and evidence metadata are accepted only for the matching owner industry and evidence scope.
- Tenant requirement edits remain tenant-scoped; platform library changes do not overwrite existing tenant customization.
- CSV/XLSX templates and preview use the new industry columns and requirement shape.
- Migration preserves existing requirement IDs, document metadata and expiry behavior.
