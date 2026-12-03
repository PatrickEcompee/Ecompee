# Industry-Based Checklists Implementation Plan

> Replaces the original per-requirement industry plan after the owner clarified that trade must be removed and industry is the top-level grouping.

**Goal:** Store industry on subcontractor and worker records; show industry checklists containing document requirements.

**Built-in industries:** Construction, Manufacturing and Healthcare. Each starts with an empty checklist; Company Admins define requirements and may add workspace-specific industries.

**Spec:** `docs/superpowers/specs/2026-12-03-dynamic-workspace-trades-design.md`

## Work items

1. Replace trade with validated industry on subcontractor and worker schemas, services, records, forms, search/filter, and import columns.
2. Make tenant requirement templates unique by industry; reduce requirement rows to name plus company/worker evidence scope; leave each workspace checklist empty until configured by its Company Admin.
3. Match evidence requirements to the selected owner record's industry; remove obsolete type and row-industry display/validation.
4. Update tenant checklist to navigate industry then requirements; update import templates and descriptions.
5. Add tenant-scoped custom industry creation and validation for checklist, subcontractor, worker, evidence and import flows.
6. Add a manual, explicit-confirmation Mongo migration that maps legacy trades, merges templates while preserving requirement IDs, updates evidence snapshots, and replaces indexes.
7. Align the master specification, roadmap, and sign-off checklist with the new product structure.
8. Run the relevant static checks once after the final edit. Do not run the data migration against any database as part of local implementation.

## Constraints

- Keep industry off the organization/workspace record.
- Keep company evidence separate from worker evidence.
- Preserve tenant authorization and existing evidence metadata/expiry semantics.
- Do not seed ECOMPEE starter requirement examples. Workspace admins configure checklists from their actual requirements.
- Do not overwrite unrelated existing user changes.
