# Rolodex → Sales Copilot Person conformance

This is the cross-product acceptance test for the shared Zenith ontology.

## Contract

Rolodex projects one application-owned `User` into a portable `Person`. Sales Copilot accepts that record unchanged and creates a contextual `Lead` membership for its own seller, list, motion, and offer.

```text
Rolodex User
  → Person { person_id, ontology_ref, provenance, selected contacts, affiliations }
  → Sales Copilot Lead { person_id, seller organization, list, status }
```

The test passes only when:

1. Rolodex and Sales Copilot fixtures are byte-identical with SHA-256 `5c065553c4a626703dc075257c30defa1f6b30b672a25d0781674ba89bbfcdd4`.
2. `ontology_ref` pins Zenith Ontology v0.2.0 and bundle digest `9c9647e9e62f2d6de15fae983b581fee492f3fed49cd129196a71364522e8d5d`.
3. The Person validates without `organization_id`.
4. The Lead membership references the exact same `person_id`.
5. Adding, converting, disqualifying, suppressing, or archiving the Lead never rewrites the Person.
6. Login email, hidden contact points, consent, and contact authorization are never inferred during projection.

## Verification coverage

- Producer: Rolodex mapper output must deep-equal the shared fixture.
- Consumer: Sales Copilot Person and SalesList validators must accept the fixture and preserve identity.
- Live artifact: both repositories pin the same fixture bytes and ontology bundle digest.

This is contract conformance, not automatic account linking, CRM synchronization, deduplication, consent, or authority to contact.
