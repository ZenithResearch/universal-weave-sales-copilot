# ADR-0006 — Initial technology stack

- Status: accepted
- Date: 2026-08-28

## Context

The first walking slice needs generated contracts, deterministic replay logic, a high-fidelity browser surface, and a real `universal-weave` compatibility spike. Provider, storage, queue, STT, model, and deployment choices are still partner-dependent.

## Decision

Use a pnpm workspace with TypeScript for generated contracts, replay/state logic, and a React/Vite web client. Use Vitest for deterministic tests and Ajv for JSON Schema validation. Keep UI styling app-local with CSS tokens and no UI framework. Use Rust only in `crates/playbook-graph`, pinned to `universal-weave` 0.4.4 behind the documented port.

Do not add an ORM, auth framework, database, queue, STT, model provider, or deployment platform until the relevant partner capability decision is made.

## Consequences

The replay slice can run locally without infrastructure or customer data. Generated schemas remain the shared boundary. The graph crate can evolve or be replaced independently. A server-side runtime and storage choice will require another ADR before live ingestion.

## Revisit

Revisit when the design partner fixes deployment/identity constraints, when live transcript handling requires a different runtime, or when the Rust boundary adds more operational cost than graph safety value.
