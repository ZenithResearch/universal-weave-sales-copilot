# Testing and acceptance strategy

## Test layers

1. **Schema/contract:** valid and invalid fixtures, round trips, backward compatibility, generated-type checks.
2. **Graph:** 40-node DAG, convergence, unreachable mandatory items, missing refs, cycles, reusable nodes, immutable snapshots, crate upgrade fixture.
3. **Event:** duplicates, reorder, delayed delivery, retry, gap, rebuild, idempotent outcomes.
4. **Golden calls:** expert-labelled stages, objections, mandatory items, acceptable alternate paths, unsupported-claim traps.
5. **Acceptance:** one scenario for every story criterion with linked FR/NFR/EC IDs.
6. **Failure injection:** dialler timeout, media drop, STT outage, model timeout/rate limit, storage/cache outage, UI reconnect.
7. **Security/privacy:** tenant isolation, roles, webhook validation, log redaction, export/deletion, consent withdrawal.
8. **Accessibility/usability:** keyboard-only, focus, screen reader labels, no color-only meaning, correction in ≤2 actions, observed rep call.
9. **Performance/cost:** final-to-visible latency, event lag, reconnect recovery, connected-minute cost.

## Golden call fixture format

Each de-identified or synthetic fixture includes:

- pinned playbook/version and lead snapshot;
- ordered lifecycle and interim/final transcript events;
- expected committed node occurrences and acceptable alternatives;
- expected evidence segments and confidence bands;
- objections, mandatory items, outcome, consent boundary, and known gaps;
- prohibited claims and expected degraded behaviors.

## Slice release gates

### Offline replay

Portable schema round trip, graph invariants, deterministic replay, correction preservation, timeline reconstruction, and expert agreement reported by stage.

### Live capture

Provider capability documented; duplicate/reorder/reconnect tests; ≥99% replayability target; no dependency fault can affect call operation.

### Live guidance

p95 ≤2.5 seconds from final receipt to visible loom and guidance update; committed route remains stable while provisional hints retract; deterministic fallback; no more than three moves; human correction ≤2 actions; zero known escaped critical claims.

### Pilot

Consent/retention/export/deletion rehearsal, tenant isolation, WCAG checks, call trace resolution, cost visibility, trained partner users, rollback/degraded-mode runbook.

## Validation meaning

Passing a test means implemented. A requirement is validated only after a representative user completes the intended outcome and telemetry proves the path occurred. Keep those statuses separate.
