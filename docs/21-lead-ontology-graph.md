# Lead ontology graph

The sales-list Graph view is a read-only projection of the existing Person and Lead contracts. It makes contextual grouping visible without inventing direct relationships between people.

## Projection

The display uses five node kinds:

1. `SalesList` — seller, motion, offer, and import context.
2. `Segment` — a grouping derived from `Lead.segment`.
3. `Account` — the account referenced by `Lead.account_id/account_name` and the Person affiliation.
4. `Lead` — the contextual sales role and lifecycle state.
5. `Person` — the durable identity referenced by `Lead.person_id`.

The rendered path is:

```text
SalesList → Segment → Account → Lead → Person
                                  is_a
```

Segment and Account are intermediary projection nodes. They explain why lead paths share context; they do not assert that two people know one another. `Lead is_a Person` remains the terminal ontology relationship, and changing a Lead never mutates its Person.

## Interaction and density

- Graph is the default sales-list view; Table remains available from the same toolbar.
- Search and status filters apply to both views.
- Selecting any node highlights exactly the edges incident to that node.
- Selecting a Lead or Person also updates the canonical Person and Lead detail rail.
- At most 14 paths render at once. The footer reports omitted filtered paths and directs the user to narrow the filters.
- The graph is horizontally and vertically scrollable and remains keyboard operable.

## Data and governance

The graph is computed in memory from the current `SalesListDocument`, including local CSV imports. It adds no schema fields, persistence, deduplication, contact authority, or relationship inference. Missing segment and account values become explicit `Unspecified` and `Independent` grouping nodes rather than disappearing.
