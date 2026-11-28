# Sales research workspace

Historical 0.1 implementation notes. The current application uses [general business workspaces](25-general-business-workspaces.md), schema 0.2.0. Existing data migrates once without deleting original tables. `/api/research` is now a deprecated read-only migration snapshot; its old write operations below are historical. New installations start empty and can import the old JSON explicitly through `/api/sales/import` or the UI. Do not rely on the old automatic seed-loading instructions for the current app.

## Use

Run the existing web app with Node 24+ and `pnpm dev`. Open `http://127.0.0.1:4173/?view=research`, or choose Research in the sidebar. The existing list and Live call / Loom remain available.

Research contains:

- Prospects: searchable, filterable business dossiers with commercial priority and separate free-pilot fit. Overview, evidence, append-only activity, and every imported account field are accessible without opening Excel.
- Pipeline: stage counts and a filtered prospect browser. Save stage, owner, next date, action, outreach basis, buyer urgency, discovered financials, and reviewed scores to SQLite.
- Outreach: all five draft families and their follow-ups. Nothing sends automatically.
- Forecast: native 90-day scenario calculations, charts, editable offer/capacity/funnel/scoring assumptions, and measured-only software costs. All values are USD unless specified. This is modeled sales value, not recognized revenue or a cashflow schedule.
- Operating plan: the complete existing execution plan, including qualification, offer boundaries, sequencing, and delivery gates.
- Sources: all 15 original sheets across both workbooks, cell values, cached formula results, original formulas, and file hashes. Older assumptions are historical and do not override current records.

## One-time migration

In a fresh checkout, open Research and import a previously exported 0.1 workspace JSON. The legacy workbook converter takes explicit source files. Run it with `--help` to see the required inputs. Keep the generated JSON and source workbooks in private storage.

## Data and integration contract

Portable schema: `schemas/research-workspace.schema.json`, version `0.1.0`. Runtime types: `apps/web/src/research/model.ts`. Database boundary: `apps/web/server/research-store.ts`.

| Entity | Persistent representation |
|---|---|
| Campaign and original plan/templates | `research_campaigns` |
| Account and deduplication relationship | `research_accounts` (immutable raw record) |
| Original field values and evidence | `research_facts` |
| Original workbook/sheet/cell/formula provenance | `research_source_workbooks`, `research_source_sheets`, `research_source_cells` |
| Account corrections and planning changes | `research_events` (append-only) |
| Current planning assumptions | `research_settings` |

`annualRevenue`, `expectedCustomerValue`, and `estimatedHours` are nullable. Unknowns are not inferred from sector, company size, score, public platform links, or somebody's name. The `revenue` field is the inherited **research score**, not a currency amount. `relationship` deduplicates related businesses without deleting either original source record.

| Route | Behavior |
|---|---|
| GET `/api/research/` | Current projection, originals, sources, planning, templates, and events |
| GET `/api/research/export` | Same complete versioned JSON as a downloadable backup / pipeline input |
| PATCH `/api/research/accounts/:id` | Allowlisted discovery and pipeline edits; append an event |
| PATCH `/api/research/planning` | Validated assumptions; append an event and update settings atomically |
| POST `/api/research/import` | Atomic import into an empty campaign only; maximum body 8 MB |

Use stable `id` and `relationship` keys in downstream integrations. No DevGraph, Matrix, Burb, Guesty, email, or Loom integration is implied by the JSON endpoint; these can consume the contract in a separately authorized step. API keys do not belong in these records.

## Local privacy, backup, and operating limits

The server binds to loopback. Host and write-origin checks reject non-local / cross-origin updates. Keep the app local; do not use `--host 0.0.0.0`, a public tunnel, or public preview hosting. It has no multi-user authentication. Treat imports and research text as untrusted content: the UI renders text and HTTP(S) links, not embedded HTML or executable instructions.

The default SQLite path is ignored by Git. JSON export is the supported portable backup, including event history and original research. For a raw SQLite backup, stop the server first or use SQLite's online backup API; do not copy only the main database file while WAL writes are active. Restoring into an empty campaign retains history; it does not replace a live workspace. Research is available under the Node-backed Vite development **and preview** servers; the static `dist/` directory alone cannot provide persistence.

This first implementation does not coordinate concurrent editors, automatically refresh stale sources, auto-record outreach, send emails, or convert a prospect into a call snapshot. Account selection and view filters are session UI state. Save an edited dossier before navigating away.

## Verification

```sh
pnpm --filter @sales-copilot/web test:research
pnpm --filter @sales-copilot/web typecheck
pnpm --filter @sales-copilot/web build
```

Acceptance covers import fidelity, null versus zero, formulas, duplicate rejection, transaction rollback, immutable original data, event projection, native forecast parity, invalid score/rate/weight rejection, backup round trip, and restart persistence. UI smoke checks cover search, filters, evidence, saves, scenario chart, source browsing, responsive layout, and existing Sales list / Live call navigation. No outreach is sent in verification.
