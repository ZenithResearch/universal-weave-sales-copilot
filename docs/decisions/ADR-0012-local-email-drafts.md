# ADR-0012 — Local email drafting, not sending

Accepted 2026-10-15. Owner: Sales workspace. User request: an email draft zone. US-013 / FR-032 / EC-047.

Use a typed, versioned payload on the existing outreach Document and transactional API/store. Reuse account/contact/opportunity references and the canonical Person boundary from ADR-0011. This additive extension needs no database migration and preserves existing outreach/source documents. A composer provides normal editing without exposing raw JSON.

No new identity type, mailbox credentials, automatic sender or Lead promotion. Ready for review is neither sent nor permission to contact. Existing contact points remain unchanged. Sending, provider integration, AI composition and multi-user approval require separate scope/authorization. See [operating notes](../26-email-drafts.md) for compatibility, privacy, failure behavior and tests. Revisit when actual delivery is requested.
