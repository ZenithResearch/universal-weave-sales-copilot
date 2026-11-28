# ADR-0013 — Sourced prospect lists and atomic research ingestion

Accepted 2026-11-26 for this local Sales application. US-014 / FR-033 / EC-048.

Represent named prospect lists as versioned application Document payloads, referencing existing Accounts and Evidence. Reuse the existing ontology boundary: companies are not inferred Persons or call-ready Leads. No canonical ontology classes, call snapshots, identities or database tables change.

Add a bounded, expected-revision, retry-idempotent batch route for explicit Account/Evidence/Document creates or updates. Commit all changes in one validated transaction, with before/after activity and a content digest. Reject conflicting IDs, foreign references, stale revisions, and attempts to rewrite source archives or email drafts. Preserve existing research, commercial forecasts and contact permissions. Export/restore carries lists and their provenance.

The local dataset now includes a full public-directory snapshot (~1,400 entries), so paginate the dedicated list viewer. Public-directory inclusion is not consent, buying intent, verified legal identity or a complete private membership roster. Keep sourced matches distinct from research candidates and evidence-based exclusions. Unknown revenue/headcount/ERP remain unknown; never infer ERP absence from search silence.

This remains a local, single-user research tool, not a hosted CRM, scraper service, outreach sender or financial-data verifier. See [operating notes](../27-prospect-lists.md). Revisit access controls, pagination/API query scaling and retention before multi-user or materially larger imports.
