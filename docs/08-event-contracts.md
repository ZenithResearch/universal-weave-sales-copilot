# Event contracts

The call stream is append-only. `schemas/call-event.schema.json` defines the envelope. Payload schemas begin strict at the domain boundary and may evolve through explicit schema versions.

## Event vocabulary

```text
call.started | call.connected | call.held | call.resumed | call.transferred | call.ended | call.failed
transcript.interim | transcript.final | transcript.gap
state.proposed | state.committed | state.corrected
guidance.eligible | guidance.shown | guidance.accepted | guidance.dismissed | guidance.expired
mandatory.completed
feedback.recorded
outcome.recorded | downstream_outcome.recorded
playbook.version_published | candidate_change.proposed | candidate_change.approved | candidate_change.rejected
consent.recorded | consent.withdrawn | record.deleted
```

## Envelope rules

- `event_id` is globally unique; retrying a logical event reuses it.
- `organization_id`, `call_id`, `occurred_at`, `received_at`, `source`, `schema_version`, and `trace_id` are mandatory.
- `source_sequence` is optional but retained when a provider supplies it.
- Ingestion deduplicates by event ID and provider idempotency key.
- Store arrival order and source occurrence time. Never rewrite order to hide late events.
- Projections use deterministic conflict rules and expose capture gaps.

## Transcript rules

- Interim segments have stable hypothesis identity where provider supports it and may be superseded.
- Final segments are immutable and idempotent.
- Speaker is `agent`, `prospect`, `other`, or `unknown`; do not guess when uncertain.
- A gap carries start/end plus cause; downstream systems must not synthesize missing words.

## State and guidance rules

- Optional playbook `detection_cues` provide transparent phrase/speaker evidence for the deterministic MVP detector. Documents without them remain valid and require manual state selection or a later detector.
- `state.proposed` cites transcript segment IDs, candidate node IDs, confidence, detector version, and whether provisional.
- `state.committed` cites either final segment evidence or the human action that authorized it.
- Eligibility, display, and rep action are distinct guidance events so analytics can distinguish opportunity from use.
- Corrections preserve previous and new state plus reason/evidence window.

## Compatibility

Consumers must ignore unknown event types only at explicitly tolerant boundaries and alert on them. Breaking envelope or semantic changes require a new schema version, fixtures for old and new data, and an ADR/migration plan.

## Local sales research activity

The separate local Sales workspace Activity contract (not the call-event envelope) adds `research.batch.imported`. Its changes contain `importKey`, SHA-256 `digest`, and `records` entries `{collection, before, after}`. The workspace revision advances once after whole-batch validation/commit; errors append nothing. An identical-key/content retry returns the current workspace without another event. This is research provenance, not a call-state event, contact permission or sales outcome. See ADR-0013 and the prospect-list operating notes.
