# ADR 0009: Bounded local sales-research workspace

Status: Accepted for this local implementation, 2026-10-15.

Owner: local Sales workspace. Revisit before multi-user access, cloud hosting, automatic enrichment, or conversion to governed Person/Lead snapshots. Alternatives considered: keep Excel (does not meet the user's request), browser-only localStorage (not a durable pipeline boundary), or a new hosted CRM (unnecessary scope and operating cost).

## Decision

The user explicitly requested replacing the Victoria/BC sales spreadsheets with a data-backed research view in the existing sales application, including the Loom application context. This authorizes a bounded exception to the original no-prospecting-database MVP boundary. It does not authorize a new CRM platform, automatic outreach, cloud publication, or changes to call-time identity contracts.

Use local SQLite through the web application's Node runtime, behind same-origin `/api/research` routes. Keep business accounts separate from canonical `Person`, `Lead`, and immutable call snapshots. Retain all original research and workbook cells; append account corrections and planning changes as events. Publish the versioned, provider-neutral JSON contract in `schemas/research-workspace.schema.json`.

## Consequences

- Existing Sales list, Person identity, Live call, and Loom paths remain unchanged. Research is an additive navigation item, not a company-as-Person conversion.
- SQLite and imported data are local-only and Git-ignored under `data/private/`. The source sheets are migration evidence, not the live database. Native planning functions replace the active workbook forecast.
- JSON export includes current projections, original records, provenance, source formulas, assumptions, and event history. It can be restored into an empty workspace, never used to overwrite an existing campaign silently.
- No background email, API-key collection, AI enrichment, payments, or prospect contact occurs. Scores remain research judgments; platform evidence does not establish API entitlement or buying authority.
- This is a single-user local application, not a publicly deployable service. Public deployment requires authentication, authorization, transport security, concurrency controls, operational backup, and a separate review.
- Node 24 or newer is required for the research runtime and native TypeScript tests. No new database dependency or cloud bill is introduced.

Traceability: US-003, US-012; FR-007, FR-008, FR-027, FR-028, FR-029; NFR-008, NFR-010, NFR-012, NFR-015; EC-014–017, EC-037–040, EC-042. This change does not claim that unrelated acceptance criteria are newly implemented.
