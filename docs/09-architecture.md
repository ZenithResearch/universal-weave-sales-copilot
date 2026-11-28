# Architecture

## System flow

```text
dialler or transcript import
  → provider adapter
  → normalized lifecycle/transcript events
  → append-only call store → rebuildable projections
  → state detector
  → PlaybookGraph + deterministic rule evaluator
  → guidance ranker / conversational agent
  → rep UI
  → review + expert feedback
  → attribution + candidate changes
  → human approval → new playbook version
```

## Components

- `apps/web`: authoring, replay, live panel, review, governance UI.
- `services/api`: tenant/auth boundary, playbook lifecycle, call/query APIs, outcomes, governance.
- `services/call-worker`: one provider adapter, webhook/media ingestion, STT integration, normalization, retry/gap reporting.
- `services/inference-worker`: state proposals, move ranking, grounded Q&A, policy checks, candidate-change proposals.
- `crates/playbook-graph`: the sole `IndependentWeave` dependency boundary and graph validation/translation.
- `packages/contracts`: generated types/validators derived from `schemas/`.

## Provider-neutral dialler port

The adapter must expose lifecycle events, participant identity where available, separate speaker tracks or explicit unknown attribution, media/transcript chunks, provider IDs, ordering/idempotency data, and terminal errors. No provider-specific types cross this port.

Perform a capability spike before choosing implementation mode:

1. Can the provider send real-time media or sufficiently timely transcripts?
2. Are agent/prospect tracks separable?
3. What are webhook ordering, retry, signature, and rate-limit semantics?
4. Can calls be replayed/reconciled after a disconnect?
5. Does integration require the product to become the dialler, or can it attach safely?

If live media is unavailable, use post-call import. Never capture a local microphone secretly.

## `PlaybookGraph` port

Minimum operations: validate, load/export portable document, publish snapshot, list roots/children/related nodes, identify mandatory reachable items, evaluate topology constraints, and create reusable node references. Application rules remain outside the graph.

## Processing semantics

- At-least-once input with idempotent effects.
- Append first, project second.
- Interim transcript updates ephemeral UI state only.
- Final transcript invokes detector and can produce an automatic commit only where policy allows; high-risk/ambiguous states require human confirmation.
- LLM failure falls back to deterministic eligible moves.
- The dialler call path is operationally independent of every copilot service.

## Deployment boundary

Use separate failure domains for provider ingestion/capture and guidance. Secrets are per environment and integration. Store raw audio separately from transcript and derived events so retention can differ. Exact infrastructure and language choices remain open until ADR-0006.
