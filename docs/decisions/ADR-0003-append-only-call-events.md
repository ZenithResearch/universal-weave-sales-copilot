# ADR-0003 — Append-only call events

- Status: accepted
- Date: 2026-08-28

## Context

Providers retry/reorder events, interim transcript changes, human corrections must not erase model behavior, and audits/deletion need traceability.

## Decision

Persist immutable normalized events and derive transcript/path/timeline read models. Deduplicate logical retries, retain source/arrival time, and rebuild projections deterministically.

## Consequences

Projection versioning, replay tests, tombstones, and idempotent consumers are required. Corrections are new events, never in-place edits to the original evidence.
