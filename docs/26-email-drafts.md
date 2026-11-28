# Local email draft zone

The Business workspace now has **Email drafts**: private composition/review, not a mailbox. Create, save, edit, archive, search and preview drafts; copy text for manual use. Link an account, contact and optional opportunity. Existing unstructured outreach documents can be copied as body references without changing their originals. No AI generation, email provider, bulk sending, mailto navigation or delivery tracking is added.

## Contract and ontology

Reuse the existing application `Document` (`kind: outreach`). The body is `content`; `title` mirrors subject on save, or Untitled email. Its optional, versioned application payload is:

```json
{
  "draftType": "email",
  "schema_version": "0.1.0",
  "accountId": null,
  "contactId": null,
  "opportunityId": null,
  "sourceDocumentId": null,
  "to": "",
  "cc": "",
  "subject": "",
  "status": "draft",
  "createdAt": "2026-10-15T20:00:00.000Z",
  "updatedAt": "2026-10-15T20:00:00.000Z"
}
```

No new root collection, canonical ontology class, Person wire shape or database migration. Old 0.3 documents without this discriminator remain unchanged. Unsupported draft payload versions are rejected. The portable workspace schema describes the extension; store validation also checks reference/account consistency, header hygiene and review completeness. Person identity remains through the linked Contact's existing `personId`; recipient text is a draft snapshot, never an identity edit or inferred affiliation.

Use existing POST/PUT `/api/sales/workspaces/:id/records/documents` with `{revision, record}`. Explicit saves are transactional, revision-checked, and append before/after activity. Drafts persist in `sales_documents` and complete JSON export/restore. No new network destination exists.

## Review and privacy

States: `draft`, `review` (Ready for review), `archived`. None means sent or approved contact. Partial drafts can be saved; review requires recipient, subject and body. Recipients are plain comma-separated addresses; header newlines are rejected. Body and reference text are untrusted, never executable HTML or instructions.

Unknown contact permission stays unknown. A linked do-not-contact contact or matching restricted/prohibited canonical email point is flagged and disables Copy email. This is a review safeguard, not complete consent/legal/deliverability infrastructure. Check purpose and permission for every To/Cc recipient manually. Clipboard failures show a selectable plain-text fallback. Copying never marks sent or changes contact policy.

The editor marks unsaved changes, prompts before switching drafts/workspace sections/businesses, and installs a browser navigation warning. Save before leaving the app: this is manual save, not autosave; a crash can lose unsaved edits. Validation/revision errors retain the editor draft. Archive instead of deleting. History and backups remain private and Git-ignored. Local workspace scoping is not multi-user authorization.

## Verification

US-013 / FR-032 / EC-047; NFR-008/010/012/015. Tests cover save/update/audit, restart/restore, foreign/mismatched references, incomplete review, header injection, unsupported versions, warnings, unchanged Person/reference data, and old-document compatibility. Browser QA covers compose/save/reopen/preview in isolated data. Existing call and Person fixtures remain unchanged.
