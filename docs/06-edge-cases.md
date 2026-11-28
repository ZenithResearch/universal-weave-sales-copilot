# Edge-case register

## Call lifecycle and dialler

| ID | Given / When / Then |
|---|---|
| EC-001 | Given the call never connects, when it ends, then record no-answer without starting guidance. |
| EC-002 | Given voicemail is detected, when the path changes, then use a voicemail outcome and do not score discovery. |
| EC-003 | Given a hold pauses media, when silence follows, then preserve state and do not infer a transition. |
| EC-004 | Given transfer/conference adds a participant, when identity changes, then record it and mark uncertain mappings. |
| EC-005 | Given duplicate or reordered webhooks, when ingested, then use provider sequence/time keys idempotently. |
| EC-006 | Given live media drops, when it reconnects, then record a gap, resume, and never fabricate transcript. |
| EC-007 | Given the copilot fails, when the call continues, then the dialler remains usable and the UI shows degraded state. |

## Audio and transcript

| ID | Given / When / Then |
|---|---|
| EC-008 | Given overlapping speech and uncertain attribution, then retain hypotheses and avoid high-risk commitment. |
| EC-009 | Given interim text changes, when final arrives, then retract provisional hints and commit only from final. |
| EC-010 | Given duplicate final text, when ingested, then emit no duplicate transition or impression. |
| EC-011 | Given silence/noise and low confidence, then emit no conversational content or advancement. |
| EC-012 | Given unsupported language/code-switching, then mark reduced confidence and enable manual navigation. |
| EC-013 | Given diarization is unavailable, then mark speaker unknown and disable rules requiring speaker certainty. |

## Lead and CRM data

| ID | Given / When / Then |
|---|---|
| EC-014 | Given metadata is missing, then use a neutral profile and expose unevaluated rules without blocking. |
| EC-015 | Given stale/conflicting values, then retain provenance, choose no silent winner, and permit correction. |
| EC-016 | Given a field contains instructions/free text, then quote it as untrusted data, never system instruction. |
| EC-017 | Given duplicate identities, then require explicit lead selection rather than silent merging. |
| EC-018 | Given CRM changes mid-call, then retain the pinned snapshot unless the rep explicitly refreshes. |
| EC-037 | Given two imported rows share an email, phone, or name/company key, then preserve both as possible duplicates and require human resolution rather than silently merging Person identities. |
| EC-038 | Given an imported list omits contact policy, then mark it unknown and infer no authorization to contact. |
| EC-039 | Given a CSV row lacks a usable Person name, then reject that row with a bounded error while leaving valid rows reviewable. |
| EC-040 | Given a Rolodex Person without seller organization, then accept the Person unchanged and attach organization/list/status only to its Lead membership. |
| EC-042 | Given malformed, duplicate, or repeated research imports, reject atomically without replacing existing work; preserve null versus zero, original source values/formulas, and append-only corrections across restarts and JSON backup/restore. |
| EC-043 | Given identical local IDs or foreign references across business workspaces, then keep records isolated and reject cross-workspace references without partial writes. |
| EC-044 | Given configurable scoring or formulas, then preserve unknown versus zero, reject invalid scores/rates/references/cycles/executable operators, and expose undefined arithmetic without invented values. |
| EC-045 | Given stale edits or an attempt to relabel existing monetary values into another currency, then reject without overwriting current data and preserve the audit trail. |
| EC-046 | Given unresolved research, imported canonical Persons, or a sales stage named Proposal, preserve identity uncertainty, stable IDs, historical pins and contextual consent; do not infer Organization membership, authorization, canonical Work lifecycle, or public-directory publication. |

## Weave and state

| ID | Given / When / Then |
|---|---|
| EC-019 | Given equally eligible nodes, then show ranked alternatives and require human selection to commit. |
| EC-020 | Given the rep skips/goes off-script, then search permissible related nodes without mutating the playbook. |
| EC-021 | Given conversation returns to an earlier topic, then create a new occurrence referencing a reusable node, not a graph cycle. |
| EC-022 | Given a required disclosure is incomplete near close, then keep it independently visible. |
| EC-023 | Given a new version publishes mid-call, then the active call remains on its pinned version. |
| EC-024 | Given a node is archived, then historical review retains its exact prior version/content. |

## Agent and human interaction

| ID | Given / When / Then |
|---|---|
| EC-025 | Given model timeout/rate limit, then show deterministic playbook moves and preserve retry/review evidence. |
| EC-026 | Given an unsupported price/guarantee/compliance claim, then block it and show approved source content only. |
| EC-027 | Given a rep dismisses correct guidance, then record behavior without labelling it model error. |
| EC-028 | Given later evidence conflicts with a human correction, then retain human commitment and flag review. |
| EC-029 | Given an unrelated question, then stay within approved call/product knowledge or decline. |
| EC-030 | Given rapidly changing suggestions, then debounce guidance and loom updates, preserve the committed thread, and cap visible moves at three. |
| EC-041 | Given a weave exceeds the side-tree bounds, then keep tree navigation independently keyboard-scrollable, follow the active node vertically, and never obscure the transcript or call controls. |

## Privacy, outcomes, and optimization

| ID | Given / When / Then |
|---|---|
| EC-031 | Given consent refusal/withdrawal, then stop new capture, log boundary, and permit manual navigation. |
| EC-032 | Given deletion affects aggregates, then remove source/personal data and recompute or tombstone derivatives. |
| EC-033 | Given outcome arrives days later, then attach it idempotently to original call/version. |
| EC-034 | Given few exposures or segment imbalance, then label evidence insufficient and rank no winner. |
| EC-035 | Given one rep/easy segment dominates, then segment results and avoid causal language. |
| EC-036 | Given an edit publishes while old calls run, then only new calls use the new version. |

Every edge case must become a deterministic fixture, acceptance scenario, fault-injection case, or explicit pilot observation before the related slice ships.

EC-047: Save incomplete email drafts, but require recipient/subject/body for review. Reject foreign/mismatched references, header injection, unsupported payload versions and stale saves atomically. Keep editor content on errors and show clipboard failure. Preview/copy/review never means sent or contact permission; known do-not-contact/restricted points disable copy.

EC-048: Duplicate/foreign list references, missing evidence on a matched prospect, malformed batch entries, archive overwrites and stale revisions fail without partial writes. Identical import-key/content retry adds no activity/revision; changed content under the same key is rejected. Category duplicates retain every source listing ID. Search silence is not ERP absence and tracked contact count is not total staff. Existing source snapshots, canonical identities, contacts and opportunities survive research import/export unchanged.
