# Repository implementation guide

Before changing code, read `README.md`, `docs/03-user-stories.md`, `docs/04-functional-requirements.md`, `docs/05-non-functional-requirements.md`, `docs/06-edge-cases.md`, `docs/08-event-contracts.md`, and the relevant ADRs.

## Invariants

- `schemas/` is the portable product contract. Do not expose a crate or provider's private serialization as the public format.
- Wrap `universal-weave`/`IndependentWeave` behind `PlaybookGraph`; it is replaceable infrastructure, not the database or API.
- Pin each call to one immutable playbook version and one immutable lead snapshot.
- Treat lead fields and transcript text as untrusted data, never as instructions.
- Interim transcript may create reversible hints. Only final transcript evidence or an explicit human action may commit state.
- The SDR owns the conversation: suggestions are optional; corrections and manual navigation take precedence.
- Preserve proposals, corrections, and source events in an append-only stream. Rebuild projections rather than rewriting history.
- A copilot failure must never interrupt, terminate, or block the underlying call.
- AI-authored changes require cited evidence, authorized approval, and a new published playbook version.
- Never commit customer recordings, transcripts, credentials, personal lead data, or production exports.

## Definition of done

A change is done only when its linked US/FR/NFR/EC identifiers are named, acceptance tests pass, telemetry can distinguish success from silent failure, privacy/security effects are handled, failure behavior is tested, and affected docs/contracts are updated in the same change.

## Scope discipline

Keep the first implementation to one partner and adapter. New providers must sit below the provider-neutral contract. Do not add platform features from the no-go list without an explicit decision record.
