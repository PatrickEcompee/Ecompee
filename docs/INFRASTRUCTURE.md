# Infrastructure options, cost and operations

No provider has been selected and no prices are quoted here. Obtain current written quotes for the expected workload and EU regions before committing. The following categories have recurring or usage-based costs.

| Area              | Self-hosted / usage factors                                                                              | Managed / usage factors                                                                     |
| ----------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Application VPS   | EU VPS CPU, RAM, disk, snapshots, bandwidth and support                                                  | Not selected for this architecture; one Next.js app remains on the VPS initially            |
| MongoDB           | VPS resources or a separate EU database server; encrypted disks, monitoring, patching and backup storage | Atlas tier/region, storage, backups/PITR, network and support plan                          |
| Documents         | Cloudflare R2 storage, operations and egress; EU jurisdiction configuration                              | Same R2 usage categories; actual account/bucket jurisdiction must be verified               |
| SMTP              | Provider tier, sending volume, dedicated IP/domain reputation and inbound support                        | Client-selected SMTP-compatible provider; confirm data location and retention               |
| Stripe            | Stripe transaction and payment-method fees vary by country, method and contract                          | Confirm current Ireland/EEA fee schedule directly with Stripe; do not hard-code assumptions |
| Backup/monitoring | Off-server encrypted capacity, monitoring/alerting service, restoration time and staff operation         | Provider plans plus independent restore testing and alert handling                          |
| Operations        | Patch windows, TLS, access reviews, incident response and recovery drills                                | Managed services reduce some operational tasks but do not remove app/security ownership     |

## Database choice

Self-hosting offers control and may lower direct service charges, but ECOMPEE owns patching, replication, access control, TLS, disk encryption, failover, backup verification, restore drills, monitoring and incident response. Atlas can provide managed operations, region choices and tiered backup capabilities, at a provider-dependent recurring cost; the application still needs secure networking, index/query work, backup policy review and cost monitoring. The final selection, EU region and budget are subject to client approval. Transactions require a replica-set or sharded deployment either way.

## Backups and scaling

Proposed baseline: daily database backups, encryption before off-server storage, restricted backup identity, defined retention/expiry, alerting on missed runs and regular restoration tests. Agree retention and recovery point/time objectives before launch. MongoDB backups do not protect R2 objects; version/delete protection and separately scoped object backups or recovery procedures must be agreed. Store application configuration encrypted and maintain a tested secret recovery process.

Scale first with VPS CPU/RAM and disk upgrades, query/index review, right-sizing MongoDB/Atlas tiers, and worker capacity tuned independently. Add web instances only after measuring statelessness, shared session/auth requirements and process-level limits. Do not add Redis, Kubernetes or microservices without separate scope approval.

## Support boundaries

The development agreement includes two months of post-launch MVP bug-fixing support. That is distinct from ongoing server administration, infrastructure monitoring, security patching, backup monitoring/restoration, long-term maintenance and new feature development. Do not assume those continuing operations are included; scope responsibilities, service windows and fees separately.
