# ADR-0002 — Replay before live guidance

- Status: accepted
- Date: 2026-08-28

## Context

Graph/state/feedback validity and live latency are independent risks. Building them simultaneously obscures failures and requires provider access too early.

## Decision

Ship an offline walking slice using historical transcript events through the exact same normalized state pipeline intended for live calls. Add live dialler capture only after expert-labelled replay works.

## Consequences

The importer and live adapter share contracts. Product value can be tested post-call if live media is unavailable. No separate “demo-only” inference path is allowed.
