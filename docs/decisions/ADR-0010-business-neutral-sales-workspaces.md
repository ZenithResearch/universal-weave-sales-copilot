# ADR-0010 — Business-neutral local sales workspaces

Status: accepted for local single-user implementation, 2026-10-15.

Owner: Sales workspace. Trigger: the user explicitly asked to generalize the existing research app so any business can step into it.

## Decision

Separate accounts, contextual contacts, opportunities, offers, campaigns, evidence, documents, and activity under an explicit business ID. Persist them in business-scoped SQLite tables and expose portable schema 0.2.0 and `/api/sales` routes. Configuration—not application code—defines stages, scoring criteria, custom fields, forecast inputs, scenarios, and arithmetic expressions. Every write validates cross-references and its expected revision in one transaction.

Keep canonical Person/Lead identity and immutable call snapshots unchanged. Contact cards may reference a known canonical Person ID but cannot generate one by inference. This is a reusable local sales workspace, not a general hosted CRM or an authenticated multi-tenant launch.

## Compatibility

Convert existing 0.1 data once through a dedicated adapter. Preserve the complete original document, source workbooks/cells/formulas, values, unknowns, historical edits, and unused assumptions. Preserve old tables and read-only exports. Reject old writes after migration rather than accepting two conflicting writable models. Duplicate workspace IDs are not overwritten or silently merged. New businesses start empty; no market or named-offer seed is required.

## Alternatives

- Renaming labels alone would retain the fixed campaign, six scores, and positional forecasts; rejected.
- Keeping one generic JSON blob would omit independent entity ownership/reference validation; rejected.
- A hosted multi-tenant CRM would require authentication, security policy, billing, and external deployment beyond this request; deferred.

## Consequences and revisit gates

The model is reusable and pipeline-ready via explicit stable IDs, versioned JSON, and separate entity collections. Source data remains local and Git-ignored. Safe formula trees avoid executable configuration. Revision conflicts stop stale saves. Source migration is additive and preserves existing data, but old write clients must move to the 0.2 API (explicit HTTP 409).

Before sharing a running server with another person or publishing it, revisit identity, authentication, authorization, encryption, retention, collaboration, and backups. Before promoting research into call guidance, implement the governed Person/Lead snapshot bridge rather than rewriting call contracts. Revisit performance and pagination before scaling beyond the current bounded local dataset.
