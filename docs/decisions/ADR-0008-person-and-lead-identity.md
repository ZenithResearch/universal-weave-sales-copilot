# ADR-0008 — Separate Person identity from Lead context

**Status:** accepted\
**Date:** 2026-08-31

## Decision

Represent a natural person with a durable `Person` record. Represent prospecting state with a `Lead` record that references that person and is scoped to an organization, sales list, motion, and offer.

The canonical type direction is `Lead is_a Person`; not every Person is a Lead. A Person is not required to have a seller `organization_id`; the legacy field remains optional for backward compatibility. Seller organization belongs to the sales list and Lead context.

New cross-product projections may carry an optional immutable `ontology_ref` pinned to Zenith Ontology v0.2.0. A per-call lead snapshot may add `person_id` while continuing to accept legacy snapshots that only contain `lead_id`.

## Consequences

- The same Person may hold different lead states in different bounded sales contexts without duplicating identity by design.
- Lead conversion, disqualification, archive, or list removal cannot delete or replace Person identity.
- CSV import preserves ambiguous duplicates for review and infers no authorization to contact.
- The first UI import remains browser-session-only. Persistence, deduplication decisions, identity resolution, and CRM synchronization require separate governed implementations.
- Zenith Ontology v0.2.0 is the shared vocabulary authority; the copilot contract is its application projection.
- Rolodex exports only explicitly selected profile contact methods and never treats account verification as contact consent.
- The same synthetic Person fixture and SHA-256 digest must pass Rolodex producer and Sales Copilot consumer tests.
