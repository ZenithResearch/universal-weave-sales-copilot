# General business sales workspaces

## Existing ontology, not a parallel model

Workspace exports now use **0.3.0**. The **Ontology** tab exposes the existing Zenith Person/Organization boundary and permits private import/update using the existing canonical Person JSON contract. Accounts explicitly link to Person or Organization; unresolved research is preserved. Contact identity fields are projections of a linked Person, while role, account, source and outreach policy remain contextual. New contacts offer explicit local Person creation or reuse; existing research is never automatically assigned an identity. Organization links are confirmed in the account editor. There is no name-based merge or live DevGraph directory synchronization.

The canonical vocabulary pin is Zenith ontology-v0.8.0. Existing Person wire records/fixtures remain unchanged, including their older ontology pins. Directory IDs are not authorization. Sales concepts do not become DevGraph Work types merely because their names overlap. See [ADR-0011](decisions/ADR-0011-existing-zenith-ontology.md).

Additional API routes:

- GET `/api/sales/workspaces/:businessId/ontology`: private JSON-LD inspection projection using canonical `zn:Person` / `zn:Organization` and explicitly separate application terms. Omits contact points, documents, notes and affiliations; not a public export.
- PUT `/api/sales/workspaces/:businessId/directory/people`: `{revision, person}` imports/updates an existing canonical Person projection without changing their ID, creation time or ontology pin.
- Record saves optionally include `identity: {person}` or `identity: {organization}` for one matching explicit identity update in the same transaction. Linked compatibility identity fields must match the canonical projection. Person IDs remain opaque and need not satisfy local sales record ID syntax.

Persistence adds `sales_directories`. Old 0.2 SQLite workspaces upgrade once with a full archived snapshot, appended audit event and incremented revision. Old 0.2 exports remain importable and are archived unchanged. The frozen old schema is `schemas/sales-workspace.v0.2.schema.json`; the current schema is `schemas/sales-workspace.schema.json`. New 0.3 exports include directory data. Other sections below describe the unchanged business, forecasting and original 0.1 migration features; references there to 0.2 describe their original introduction.

## What changed

The sales workspace is now business-neutral. A business can create its own local workspace, choose a reporting currency, add accounts and contacts, define offers and campaigns, and track independent opportunities. No city, industry, Chamber, named offer, or commercial model is required. The original research is one migrated configuration, not the application template.

Open `?view=research`, select **Business workspace**, or use **New business**. The route name is retained so existing links keep working. The optional `workspace` query parameter pins the selected business. The existing Sales list, canonical Person/Lead contracts, and synthetic Live call/Loom remain separate and unchanged.

This is still a private local application. Workspace scoping prevents accidental data mixing in the store; it is **not** authentication, encryption, or authorization between different people. Do not expose the server publicly or use it as a hosted multi-tenant service.

## Onboarding a business

1. Choose **New business**, supply its name and three-letter reporting currency. It starts with no accounts, contacts, campaigns, offers, documents, or invented financial assumptions.
2. In **Setup**, create the business's offers and campaigns. Offers can be fixed-price, percentage-based, free, or custom. Unknown amounts remain blank/null. Free offers explicitly use zero price.
3. Add accounts. Contacts are separate records, optionally attached to an account and optionally linked to an existing canonical Person ID through the API. Public contact details do not establish contact permission; the default is unknown.
4. Add opportunities under an account. An account may have multiple opportunities, campaigns, and offers. Record buyer urgency, a next action, follow-up date, expected value, and delivery effort only when known.
5. Configure pipeline stages visually in Setup. Rename stages without changing stable IDs. Advanced Setup accepts validated JSON for scoring profiles, typed custom fields, scenario definitions, and formulas. Default stages/scoring/funnel are editable starter templates, not universal business truths.
6. Use Forecast to edit scenario inputs and compare any metric across any configured scenarios. Null means unknown; an explicit zero is different. Save before changing views. No outreach is sent automatically.

All monetary values in a workspace use its reporting currency. Currency cannot be silently relabeled after financial values exist; make an explicitly converted new workspace instead. No exchange rate or currency conversion is inferred.

## Data model

Portable contract: `schemas/sales-workspace.schema.json`, schema version **0.2.0**. Runtime types and pure calculations: `apps/web/src/sales/model.ts`. Store: `apps/web/server/sales-store.ts`.

| Entity | Purpose |
|---|---|
| Business workspace | Stable business identity, reporting currency, revision, configuration |
| Account | An organization/prospect, sector, market, grouping key, archived flag, custom facts |
| Contact | A contextual person/contact card, optional account and canonical Person link, contact policy and source |
| Opportunity | A specific sales motion linking an account, optional offer/campaign, stage, values, scores, and next action |
| Campaign | A named market/cohort/sales motion, independent of accounts |
| Offer | A commercial offering with explicit pricing model and nullable rates/effort |
| Evidence | Sourced research or confirmed findings attached to an account/contact/opportunity |
| Document | Plans, outreach drafts, notes, structured sources, and immutable migration archives |
| Activity | Append-only edits with before/after values, notes, and preserved legacy events |
| Settings | Stages, scoring criteria, custom fields, scenarios, inputs, and safe formula definitions |

SQLite uses explicit `sales_workspaces`, `sales_accounts`, `sales_contacts`, `sales_opportunities`, `sales_campaigns`, `sales_offers`, `sales_evidence`, `sales_documents`, `sales_activities`, and `sales_migrations` tables. Business ID is part of every entity's primary key. Typed JSON records are validated at every import and mutation; references must resolve within the same business. SQL consumers can use `json_extract(data, '$.accountId')`, etc. No SQLite-specific representation leaks into the portable JSON contract.

The database remains `data/private/sales-research.sqlite` for compatibility. No credentials or API keys belong in these records. Imported data, backups, and SQLite remain Git-ignored. There are no automatic identity merges, source refreshes, consent inferences, CRM syncs, or call-snapshot mutations.

## Scoring and forecasting

Scoring profiles name their own criteria, maxima, weights, and optional offer applicability. Weights are normalized; they are not fixed at six criteria or a sum of 100. Missing required scores produce an **unscored** result, not a fabricated zero. Criteria remain human research judgments, not measured buying probability.

The forecast is a declarative arithmetic tree, never JavaScript or `eval`. Supported operations are `sum`, `product`, `subtract`, `divide`, `min`, `max`; subtract/divide require two operands. References use:

```json
{"ref":"var:prospects"}
{"ref":"metric:sales"}
{"ref":"offer:your-offer-id:price"}
{"op":"product","args":[{"ref":"var:customers"},{"ref":"offer:your-offer-id:price"}]}
```

Offer references also support `feeRate` and `deliveryHours`. References are checked, cyclic models are rejected, unknown operands remain unknown, and division by zero/non-finite results remain unknown with a visible warning. Rates are fractions bounded to 0–1. There is no fixed number of scenarios, workbook rows, offer names, cost categories, or forecast metrics (bounded safety limits still apply).

Sales scenarios do not establish bookings, recognized revenue, collection dates, or cashflow. There is no invented payroll or acquisition overhead. Measured operating costs stay unknown until entered explicitly. Existing pricing and effort inputs are linked to offer definitions where appropriate, so changing an offer does not leave a hidden second copy of its price in the imported model.

## API

All routes are same-origin and loopback-only. Request/response bodies are JSON. Writes require `Content-Type: application/json`; cross-origin/cross-site writes are rejected. Business/entity IDs use bounded alphanumeric strings with hyphens/underscores.

| Method and route | Behavior |
|---|---|
| GET `/api/sales` | Available local business profiles and current revisions |
| POST `/api/sales/workspaces` | Create clean workspace: `{ "name": "Your business", "currency": "CAD" }` |
| GET `/api/sales/workspaces/:businessId` | Complete current versioned document |
| GET `/api/sales/workspaces/:businessId/export` | Downloadable complete JSON backup/pipeline input |
| POST `/api/sales/import` | Import 0.2 backup or convert a 0.1 research document; never overwrite an existing ID |
| POST `/api/sales/workspaces/:businessId/records/:collection` | Create `{ "revision": 0, "record": { ... } }` |
| PUT `/api/sales/workspaces/:businessId/records/:collection` | Update complete record with current revision |
| PUT `/api/sales/workspaces/:businessId/settings` | Replace validated settings with `{ "revision": n, "settings": { ... } }` |
| PUT `/api/sales/workspaces/:businessId/profile` | Update profile with `{ "revision": n, "business": { ... } }`; identity/time immutable |
| POST `/api/sales/workspaces/:businessId/activities` | Append note with revision, note, entityType, entityId |

Collections are accounts, contacts, campaigns, offers, opportunities, evidence, and documents. Activities cannot be rewritten through record endpoints. Unknown routes/collections are rejected. Imports are bounded to 32 MB. UI validation failures remain visible; a stale revision returns HTTP **409** without applying the draft. Reload the current document before resolving a conflicting edit. This is concurrency protection, not multi-user access control.

For pipelines, use business ID plus entity ID; IDs are only unique within their business. Import is atomic and refuses duplicate workspace IDs rather than merging silently. JSON export includes configurations, records, sources, and audit history. Restoring into an empty database preserves the document and revision. A static `dist/` host alone cannot supply the local API: use the Node-backed Vite dev or preview server.

## Compatibility and migration

On startup, an existing 0.1 research database is migrated **once** transactionally and marked in `sales_migrations`. No legacy table is deleted or rewritten. The complete input document, original company snapshots, corrections, event history, both workbooks, all source cells, original formulas, plan, and outreach drafts remain archived. Placeholder buyer roles and ambiguous groups remain raw account research rather than invented individual Person identities. Contextual contacts default to unknown contact permission.

The migration adapter is the sole place where old market/offer names and workbook row positions become generic configuration. The new model, store, renderer, and arithmetic evaluator contain no Victoria/BC or named-offer rules. All three existing scenarios retain numerical parity. Unused legacy workbook controls remain in the complete archive rather than becoming duplicate editable current settings.

The 0.1 `/api/research` GET/export routes remain **read-only migration snapshots**, not projections of subsequent 0.2 edits. They carry a deprecation header. Old writes return HTTP 409 directing consumers to `/api/sales`; accepting them would create silently divergent records. The old schema stays unchanged. On a fresh install there is no auto-seeded Victoria dataset; create a business or import JSON through the UI/API. The old workbook importer can still produce a 0.1 document to import explicitly.

## Verification and limits

Run `pnpm --filter @sales-copilot/web test:sales`, web typecheck/build, and the portable contract tests. Tests cover empty onboarding; independent entities and multiple opportunities; workspace-isolated references; overlapping local IDs; optimistic conflicts; immutable history; invalid imports/rollback; JSON backup/reopen; arbitrary scoring; safe arbitrary formulas; unknown/zero distinctions; typed custom fields; currency guards; referenced stages; and legacy source/forecast parity. Existing Person/Lead/replay tests remain unchanged.

Public deployment, login, organization membership, billing, authorized collaboration, fine-grained permissions, encrypted storage, retention/deletion policy, and governed Person/Lead bridging are **not implemented by this change**. These require an explicit next security/product scope. No third party is contacted and no real outreach is sent during verification.

Traceability: US-003, US-012; FR-029, FR-030; NFR-008, NFR-010, NFR-012, NFR-015; EC-042–045; ADR-0010.
