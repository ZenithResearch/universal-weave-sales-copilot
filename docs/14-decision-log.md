# Decision log

2026-10-15: [ADR-0012](decisions/ADR-0012-local-email-drafts.md) adds a local email draft zone using the existing outreach Document model; no automatic sending or mailbox integration.

| Date | Decision | Status | Record |
|---|---|---|---|
| 2026-08-28 | Use portable JSON as product contract and isolate IndependentWeave behind an adapter. | accepted | [ADR-0001](decisions/ADR-0001-portable-playbook-and-graph-adapter.md) |
| 2026-08-28 | Validate post-call replay before live dialler guidance. | accepted | [ADR-0002](decisions/ADR-0002-replay-before-live.md) |
| 2026-08-28 | Use append-only call events with rebuildable projections. | accepted | [ADR-0003](decisions/ADR-0003-append-only-call-events.md) |
| 2026-08-28 | Pin governed lead snapshots and treat metadata as untrusted. | accepted | [ADR-0004](decisions/ADR-0004-governed-lead-snapshots.md) |
| 2026-08-28 | Keep the SDR in control and require approval for playbook change. | accepted | [ADR-0005](decisions/ADR-0005-human-control.md) |
| 2026-08-28 | Use a pnpm/TypeScript web and replay workspace with Rust isolated to the graph adapter. | accepted | [ADR-0006](decisions/ADR-0006-initial-technology-stack.md) |
| 2026-08-28 | Add optional, transparent transcript detection cues to the portable playbook contract. | accepted | [ADR-0007](decisions/ADR-0007-deterministic-detection-cues.md) |
| 2026-08-31 | Keep Person identity durable and model Lead as a bounded contextual sales role. | accepted | [ADR-0008](decisions/ADR-0008-person-and-lead-identity.md) |

Add one ADR per consequential technical/product choice. Include context, decision, alternatives, consequences, evidence, date, owner, and revisit trigger.

2026-10-15: [ADR-0009](decisions/ADR-0009-local-research-workspace.md) authorizes the explicitly requested local research workspace, separate from Person/Lead call contracts. Accepted for single-user local use only.

2026-10-15: [ADR-0010](decisions/ADR-0010-business-neutral-sales-workspaces.md) generalizes the local workspace across businesses with configurable commercial models and a lossless, explicitly versioned migration. Public multi-user hosting remains out of scope.

2026-10-15: [ADR-0011](decisions/ADR-0011-existing-zenith-ontology.md) grounds identity in the existing Zenith ontology and canonical Person contract, adds explicit Person/Organization links and private projections, and preserves older exports and unresolved research through schema 0.3.0.
