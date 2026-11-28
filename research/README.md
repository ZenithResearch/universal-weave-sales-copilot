# Research workspace

The repository stores de-identified evidence records and synthetic fixtures only. Put restricted recordings, transcripts, CRM exports, and identifiable notes in partner-approved private storage; `private/` paths are ignored as a last defense, not a security system.

## Workflow

1. Assign the next stable `EVD-NNN` in `evidence-ledger.csv`.
2. Write the observation without proposed-solution language.
3. Link a source reference that authorized team members can resolve.
4. Record real observed count, consequence, and confidence.
5. Link opportunities/requirements only after synthesis.
6. Record build/test/defer/reject/unresolved decisions.
7. Propagate consent withdrawal, correction, and deletion to notes/labels/fixtures.

Use `interviews/`, `observations/`, and `artifacts/` for de-identified Markdown indexes. Never commit the raw source content itself unless it is synthetic or explicitly approved.
