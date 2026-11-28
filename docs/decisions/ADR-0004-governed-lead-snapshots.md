# ADR-0004 — Governed lead snapshots

- Status: accepted
- Date: 2026-08-28

## Context

Lead metadata changes useful trajectory, but CRM data can be stale, conflicting, sensitive, or prompt-injecting. Mid-call mutation makes evaluation irreproducible.

## Decision

Map allowlisted fields to typed values with source/freshness/consent metadata and pin an immutable snapshot per call. Values drive explicit eligibility/ranking rules only. Free text remains quoted untrusted content.

## Consequences

Missing/stale values are normal and visible. Mid-call CRM changes do not silently alter guidance. Each analytical comparison can reproduce the context used.
