# ADR-0011 — Reuse the existing Zenith identity ontology

Status: accepted for private local implementation, 2026-10-15. Owner: Sales workspace.

## Context and decision

The business-neutral workspace must use the existing Zenith ontology, not create a parallel Person or company identity model. This extends ADR-0008 and corrects the identity boundary left incomplete by ADR-0010. FR-031 and EC-046 cover the implementation.

Pin the locally verified DevGraph canonical vocabulary release **ontology-v0.8.0**, digest `756fe78e49cd2e84baa100d61b0d448efdcd6ea6ce58244bf44021940d413006`. Canonical term namespace is `https://zenith-research.ca/ontology/terms/`. Reuse `Entity → Person / Organization` semantics. These directory classes have no runtime label or directory mutation authority in that release.

Reuse the existing `schemas/person.schema.json`, generated `CanonicalPersonRecord`, and existing contract validator verbatim. Existing Rolodex exports keep their stable Person IDs, contact points, consent classifications, external references, affiliations and historical v0.2.0 ontology pins. The current vocabulary pin is not a migration of that older wire contract. New explicitly confirmed local Person projections use that same schema; they do not mint registered DevGraph identities.

Add a private `directory` projection to workspace schema **0.3.0**, persisted in `sales_directories`. `Person` records are the authoritative identity source for linked contacts. A local Organization projection uses `organization_id`, `display_name`, and `external_refs`; that wire shape is application storage, not a newly published canonical storage contract. Accounts may explicitly reference a Person or Organization. Contact cards retain sales context and materialized compatibility fields, not independent authority over linked names/contact points. Changes to identity must be explicit and audited.

## Boundaries

- Accounts, opportunities, offers, campaigns and contact contexts remain application extensions, not new canonical Zenith classes. Existing Lead/SalesList imports and immutable call snapshots retain their separate governed contract; this change does not promote research into callable Leads.
- A sales stage named Proposal is not a DevGraph Proposal. Local activity is not EventReceipt. No Work objects, memberships, privileges or ownership claims are inferred.
- Directory references are not authentication or consent. Public email addresses do not authorize outreach. A contact's recorded outreach policy is contextual and cannot authorize use of a restricted/prohibited canonical contact point.
- Canonical Person content is private local data. The ontology inspection projection omits contact points, notes, documents and affiliations; it is still private, not a public Rolodex export.
- No live DevGraph/Rolodex synchronization, directory registration, or cross-business identity merge is implemented. Matching names never merge identities. Explicitly imported stable IDs can be reused locally.

## Migration and compatibility

Existing 0.2 exports import through an additive adapter; existing SQLite workspaces upgrade once, increment revision, append an `ontology.aligned` activity, and archive an exact pre-upgrade 0.2 document. Existing contacts and accounts remain unresolved unless the user explicitly confirms or links identity. Original research archives and old 0.1 tables remain intact. Freeze the 0.2 export schema as `sales-workspace.v0.2.schema.json`. New exports are 0.3; older write clients must reload the current revision and honor canonical identity fields. A conflicting direct edit is rejected instead of silently overwriting identity.

## Alternatives and consequences

Cosmetic class labels would leave competing identity sources; rejected. Automatically treating every account name as an Organization or deduplicating names would fabricate identities; rejected. Changing the canonical ontology or silently repinning existing Person exports would break established consumers; rejected.

Directory changes are atomic with context saves and audit evidence. Canonical Person updates refresh linked local views without changing sales permissions. The UI provides explicit identity linking and canonical Person import/update. The ontology endpoint makes the boundary inspectable, not authoritative.

Verification: existing Person conformance fixture/tests unchanged; new tests cover exact old exports, one-time SQLite migration, historical pins, shared Person projections, atomic rollback, isolation, restart/restore and private graph projection. Revisit when an approved canonical directory storage/API contract or governed SalesList-to-workspace synchronization is available.
