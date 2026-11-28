# ADR-0001 — Portable playbook contract and graph adapter

- Status: accepted
- Date: 2026-08-28

## Context

IndependentWeave provides useful graph operations, but its storage shape and future stability must not define the product database or API.

## Decision

Make versioned JSON in `schemas/playbook.schema.json` authoritative. Translate it through a `PlaybookGraph` interface implemented in `crates/playbook-graph`. Keep application eligibility/detection rules in the portable document, separate from graph topology.

## Consequences

We must maintain translation and round-trip fixtures. A crate can be replaced without migrating the public contract. Crate upgrades require compatibility tests and explicit migration if semantics change.

## Revisit

If the spike cannot represent 40-node DAGs, converging branches, reuse, validation, and immutable snapshots predictably, replace the crate while preserving the port.
