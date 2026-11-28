# User stories

## US-013 — Prepare and review a local email draft

As a business owner, I want a draft zone linked to account/contact research so I can prepare, save and review outreach without automatic sending.

Acceptance: edit To/Cc, subject and body; link existing account/contact/opportunity; save incomplete drafts or mark complete content ready for review; reuse references unchanged; reopen/edit/archive with history; preview/copy plain text; flag contact restrictions; preserve editor content on validation errors; never imply delivery.

## US-001 — Author a sales weave

As a sales manager, I want to turn our current script into a weave so the team's real call paths are explicit and reusable.

Acceptance: create/import 20–40 nodes; each node has kind, label, guidance, variants, optional deterministic detection cues, eligibility, mandatory items, and outcome/experiment metadata; reuse shared moves; block publish on cycles, missing references, empty nodes, or unreachable mandatory items.

## US-002 — Preview and version the weave

As a manager, I want to preview paths and publish immutable versions so in-flight calls cannot change.

Acceptance: traverse paths with sample lead data; publish portable JSON; pin exactly one version per call; drafts never affect pinned calls.

## US-003 — Map lead context

As RevOps, I want governed CRM attributes so guidance reflects the prospect without untraceable prompt text.

Acceptance: import a bounded CSV/CRM list into durable Person identities and contextual Lead memberships; accept the byte-pinned Rolodex Person projection without adding a seller organization or changing `person_id`; map typed fields; record source/time/freshness; preserve possible duplicates for review rather than silently merging; pin a snapshot; expose missing/stale values without blocking; metadata influences rule eligibility/ranking, never graph topology.

## US-004 — Connect one dialler

As an administrator, I want one pilot dialler connected so lifecycle and speaker media/transcripts arrive reliably.

Acceptance: capability spike passes; normalize started/connected/held/resumed/transferred/ended/failed; retain speaker distinction or mark unknown; handle duplicate/out-of-order events; copilot failure never affects call operation.

## US-005 — Replay a completed call

As an expert SDR, I want to replay a call against a weave so I can verify paths before live guidance.

Acceptance: import/reconstruct transcript; propose nodes with evidence and confidence; correct path and label objections/mandatory items/outcomes; corrections become evaluation labels without rewriting transcript.

## US-006 — Track a live call

As a sales rep, I want current state and a few useful moves so I can stay oriented while listening.

Acceptance: interim text drives reversible hints; only final text advances committed state; render the live weave beside the conversation as a compact vertical tree that distinguishes the traversed route, current committed node, provisional branch, and up to three ranked moves; show mandatory items, confidence, and evidence; accepting a branch is optional and no interaction is required for the call to operate.

## US-007 — Reason with the weaving agent

As a rep, I want to ask about the live conversation so I can reason over an objection rather than read a rigid script.

Acceptance: short typed question during/immediately after call; answer uses pinned playbook, lead snapshot, and bounded transcript; separate source evidence from inference; never invent product claims; dismissal cannot mutate committed state.

## US-008 — Correct or override the agent

As a rep, I want to accept, dismiss, correct, or navigate manually so my judgment controls the path.

Acceptance: correction in at most two actions; record old/new state, actor, time, evidence window, optional reason; refresh without losing events; ambiguous pricing/compliance/objection/close requires confirmation.

## US-009 — Review and coach

As an expert SDR, I want review linked to the weave so feedback identifies the move that helped or failed.

Acceptance: one timeline contains transcript, path, suggestions, actions, mandatory items, outcome; feedback attaches to call/node/transition/segment; classify agent error, playbook gap, rep execution, or lead mismatch.

## US-010 — Propose a playbook improvement

As a manager, I want evidence-backed candidate changes so the playbook improves without self-editing.

Acceptance: propose node/wording/rule/order/merge/split changes; cite supporting calls; label sparse/confounded evidence; authorized human approves/rejects and publishes a new version.

## US-011 — Measure node and transition outcomes

As a manager, I want outcomes tied to exposed and used guidance so I can inspect where the playbook helps or fails.

Acceptance: distinguish eligible/shown/accepted/dismissed/expired/aligned/corrected/completed; segment by lead source, segment, rep, offer, version; avoid causal wording; ingest delayed outcomes.

## US-012 — Govern call data

As an administrator, I want consent, retention, access, correction, and deletion controls so data is used for declared purposes only.

Acceptance: record disclosed purposes and consent; withdrawal stops new recording/transcription and enables manual mode; independent audio/transcript retention; authorized export/correction/deletion includes derived data; no provider training without explicit authorization.

## US-014 — Review sourced company prospect lists

As a business researcher, I want named, searchable lists of existing Accounts with explicit evidence and missing qualification questions, so directory inclusion and speculative prospects are not confused with verified buyers.

Acceptance: show list scope, coverage, criteria, checked date, candidate/matched/excluded assessments, source evidence and next action; show optional consulting-fit dimensions, rationale and explicit qualification gaps without treating fit as buying intent; preserve every imported directory profile ID while grouping only defensible duplicates; atomic, audited, retry-idempotent imports preserve existing contacts, opportunities and immutable archives. No outreach or invented Person identities.
