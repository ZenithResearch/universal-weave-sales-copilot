# Story map and slices

## Workflow backbone

| Stage | Manager / expert | RevOps / admin | Sales rep | System |
|---|---|---|---|---|
| Frame | Choose motion, offer, rubric | Verify access and policy | Explain current workflow | Record pilot contract |
| Author | Convert script to weave | Map approved lead fields | Preview representative paths | Validate and publish version |
| Prepare | Maintain approved sources | Resolve lead identity/freshness | Review lead snapshot | Pin snapshot and playbook |
| Capture | — | Inspect provider health | Place/receive call | Normalize lifecycle and transcript |
| Weave | Define required moves | — | Listen, ask, accept/dismiss/correct | Propose state and rank moves |
| Review | Label path and coach | Inspect gaps/deletion | Reflect on call | Join evidence on timeline |
| Improve | Approve/reject candidate edit | Monitor governance | — | Attribute and propose change |
| Decide | Assess usefulness | Assess feasibility/compliance | Assess interaction load | Produce pilot scorecard |

## Slice 0 — Capability proof

Portable 40-node playbook round-trips through `PlaybookGraph`; converging branches, immutable versions, and graph validation pass. One provider capability spike proves lifecycle/media access.

## Slice 1 — Offline walking slice

Author/import a real script, create a lead snapshot, replay a labelled transcript, propose evidenced state, correct the path, attach expert feedback, and propose a human-approved edit.

## Slice 2 — Live capture

Feed the same normalized contracts from one dialler, persist speaker-labelled interim/final transcript and gaps, and prove a copilot fault cannot affect the call.

## Slice 3 — Live copilot

Show current state, no more than three moves, required items, confidence, and evidence; support ask/accept/dismiss/correct; measure p95 final-segment-to-guidance latency.

## Slice 4 — Pilot learning loop

Join downstream outcomes, node/transition exposure and use, expert feedback, candidate edits, and explicit continue/change/stop review.

Each slice must operate end to end. Do not build all backends before putting a usable slice in front of the partner.
