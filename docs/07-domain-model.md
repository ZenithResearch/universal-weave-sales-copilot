# Domain model

## Aggregate boundaries

### Organization

Tenant and policy boundary. Owns users, integrations, retention settings, approved sources, playbooks, and calls. Cross-tenant reads are forbidden.

### Playbook

Identity and draft workspace for a market, motion, offer, and owner. A `PlaybookVersion` is an immutable portable JSON artifact. A `PlaybookNode` describes a conversational move; repeated occurrences in a call reference the same node without creating graph cycles.

### Person and Lead

`Person` is durable identity independent of tenant ownership and sales lifecycle. Its legacy `organization_id` field is optional and cannot be used as identity authority. `Lead` is a seller-, motion-, and offer-scoped role of a Person (`Lead is_a Person`; the inverse is false). `SalesList` contains Lead memberships and never owns or replaces Person identity. `LeadProfile` is mutable typed metadata from governed mappings. `LeadSnapshot` is the immutable subset captured for one call, including `person_id`, `lead_id`, source, retrieval time, freshness, and consent classification for each field. Missing values are valid.

### Call

`CallSession` owns provider IDs, participants, lifecycle, pinned playbook version, pinned lead snapshot, consent state, and append-only events. Derived transcript/path/timeline views may be rebuilt.

### Learning

`ExpertFeedback` attaches to a call, node, transition, or segment. `Outcome` may be immediate or delayed. `CandidateChange` describes an evidence-backed mutation and authorization state; approval produces a different immutable version.

## Core records

- `Organization`
- `User` with rep, manager/coach, or admin role
- `IntegrationConnection`
- `Person`, `ContactPoint`, `Affiliation`, `SalesList`, `LeadMembership`, `LeadProfile`, `LeadFieldValue`, `LeadSnapshot`
- `Playbook`, `PlaybookVersion`, `PlaybookNode`, `PlaybookEdge`
- `CallSession`, `Participant`, `TranscriptSegment`
- `StateProposal`, `StateCommit`, `NodeOccurrence`
- `GuidanceEvent`, `MandatoryItemCompletion`
- `ExpertFeedback`, `Outcome`, `CandidateChange`
- `ConsentRecord`, `DeletionTombstone`, `AuditEvent`

## Invariants

1. A call has one organization, lead snapshot, and playbook version.
2. Published versions never mutate.
3. The portable playbook schema is authoritative; crate representations are derived.
4. Graph topology is acyclic; conversational revisits create occurrences.
5. Lead fields affect explicit rules/ranking, not topology or system instructions.
6. Transcript source events never change; revisions are new events linked to prior hypotheses.
7. Committed state comes from final evidence or a human.
8. Human correction outranks later automatic proposals until explicitly changed.
9. Candidate changes never publish themselves.
10. Deletion reaches personal source data and identifiable derived data while retaining a non-identifying tombstone where required.
11. Lead lifecycle and list membership never overwrite Person identity or imply consent to contact.
12. Possible duplicate people remain distinct until an authorized human resolves them with source evidence.
13. A Rolodex-to-copilot transfer preserves the exact `person_id` and ontology pin; seller organization exists on the list/Lead context, not as a required Person owner.
