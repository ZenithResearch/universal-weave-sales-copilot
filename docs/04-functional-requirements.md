# Functional requirements

| ID | Requirement | Stories |
|---|---|---|
| FR-001 | Store a portable, versioned playbook document independent of the weave crate's internal serialization. | US-001, US-002 |
| FR-002 | Wrap `IndependentWeave` behind a replaceable `PlaybookGraph` interface. | US-001, US-002 |
| FR-003 | Support node create, edit, split, merge, move, reuse, archive, and validation operations required by the editor. | US-001 |
| FR-004 | Store application-owned eligibility/detection rules separately from graph topology. | US-001, US-003 |
| FR-005 | Publish immutable versions and pin calls to exactly one version. | US-002 |
| FR-006 | Import a script into a reviewed draft; generated structure must never auto-publish. | US-001 |
| FR-007 | Define typed lead metadata, field mappings, provenance, freshness, and per-call snapshots. | US-003 |
| FR-008 | Evaluate lead metadata only through allowlisted typed fields and rules. | US-003, US-007 |
| FR-009 | Provide a provider-neutral dialler contract for lifecycle, media, participants, and errors. | US-004 |
| FR-010 | Normalize transcript segments with speaker, interim/final state, time range, confidence, source, and idempotency key. | US-004–US-006 |
| FR-011 | Persist an append-only call event stream and rebuildable read models. | US-004–US-011 |
| FR-012 | Route historical transcript import/replay through the live state pipeline. | US-005 |
| FR-013 | Emit state proposals with ranked candidates, evidence segment IDs, confidence, and provisional/committed status. | US-005, US-006 |
| FR-014 | Commit state only from final transcript evidence or explicit human action. | US-006, US-008 |
| FR-015 | Rank eligible moves from topology, rules, call state, and the pinned lead snapshot. | US-006 |
| FR-016 | Display the live weave beside the conversation as a vertical tree of the traversed route, current committed state, reversible provisional branch, and at most three ranked moves, alongside mandatory items, confidence, and supporting evidence. | US-006 |
| FR-017 | Ground conversational answers in the pinned playbook, lead snapshot, approved sources, and bounded transcript context. | US-007 |
| FR-018 | Record accept, dismiss, correct, expire, and manual-navigation actions. | US-008, US-011 |
| FR-019 | Preserve model proposals and human corrections without overwriting source events. | US-005, US-008 |
| FR-020 | Render a post-call timeline joining transcript, path, guidance, actions, feedback, and outcome. | US-009 |
| FR-021 | Attach structured expert feedback to call, node, transition, or transcript evidence. | US-009 |
| FR-022 | Attribute exposure, use, correction, mandatory completion, and outcomes at node/transition level. | US-010, US-011 |
| FR-023 | Generate evidence-backed candidate changes and require authorized approval before publication. | US-010 |
| FR-024 | Ingest delayed CRM/downstream outcomes idempotently. | US-011 |
| FR-025 | Enforce tenant, role, consent, retention, export, correction, and deletion operations. | US-012 |
| FR-026 | Provide call/integration health, replay, and failure inspection for administrators. | US-004, US-012 |
| FR-027 | Import a bounded sales list into separate Person identity and Lead membership records; require provenance, preserve ambiguous duplicates, infer no contact authorization, and keep imported data session-only until governed persistence exists. | US-003, US-012 |
| FR-028 | Accept the ontology-pinned Rolodex Person projection without rewriting `person_id`; apply seller organization, sales-list membership, and lifecycle only to the new Lead context. | US-003, US-012 |
| FR-029 | Provide a bounded local business-account research workspace with evidence, stage/action tracking, immutable source imports, append-only corrections, editable scenario planning, and complete JSON export; keep it separate from governed Person/Lead call snapshots. | US-003, US-012 |
| FR-030 | Generalize local sales workspaces by business, with independent accounts, contacts, opportunities, offers, campaigns, evidence, and activity; configurable stages/scoring/fields/forecasts; transactional cross-reference/revision validation; and lossless migration of original research. | US-003, US-012 |
| FR-031 | Reuse existing Zenith Person/Organization semantics and canonical Person wire contracts; explicitly link sales contexts to private directory projections, preserve unresolved identities and historical pins, and migrate older workspace exports without data loss or implied Work/directory authority. | US-003, US-012 |

## Traceability rule

FR-032 (US-013, US-012): local email drafts using versioned outreach Document payloads, existing account/contact/opportunity references, explicit persistence, before/after history, reference reuse, review status, preview/copy and permission warnings; no sending integration. NFR-008/010/012/015; EC-047.

FR-033 (US-014, US-012): versioned named prospect-list Documents reference existing Accounts/Evidence; provide scoped search, assessment filters, pagination and source/qualification visibility. Bounded atomic batches validate references and expected revision, retain before/after audit, protect original archives and retry by content digest. Unknown financial/headcount/ERP data must not be promoted to confirmed qualification. NFR-008/010/015; EC-048.

Every implementation issue must cite at least one `US-*` and `FR-*`. Add the relevant `NFR-*`, `EC-*`, telemetry, migration, and privacy effects before the issue becomes Ready.
