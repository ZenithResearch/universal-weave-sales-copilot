# Research and pilot operating plan

This project uses FIELD: field evidence must trace into a story, requirement, test, telemetry event, and eventual continue/change/stop decision.

## Required evidence before scope freeze

- one design partner and named buyer;
- interviews with three SDRs, one manager/coach, and one RevOps/admin;
- five observed or replayed calls covering success, failure, objection, and atypical paths;
- 10–20 de-identified historical recordings/transcripts where permitted;
- current script, objection guide, disclosures, coaching rubric, and outcome taxonomy;
- CRM field schema/sample with provenance and freshness;
- dialler API documentation plus test credentials;
- recording notice, retention policy, calling geographies, and responsible policy owner;
- one primary and one downstream outcome;
- signed pilot/LOI naming the paid next step.

## Interview sequence

1. Reconstruct the most recent real call from preparation to downstream outcome.
2. Identify decisions made under time pressure.
3. Identify missing, stale, wrong, or distracting information.
4. Trace an objection and recovery path.
5. Review current coaching and script-change practices.
6. Map dialler, CRM, transcript, consent, and outcome flows.
7. Test a rough replay/weave concept only after the behavioral interview.

## Evidence records

Use `research/evidence-ledger.csv`. IDs are immutable `EVD-NNN`. Record observations without solution language. Confidence is `direct`, `corroborated`, `inferred`, or `contradicted`. Never guess frequency.

Required outputs:

- workflow/system map;
- opportunity tree;
- golden call set with expected stages, objections, mandatory items, and acceptable paths;
- lead metadata dictionary;
- dialler capability spike report;
- risk and decision log;
- pilot scorecard and data-processing boundary.

## Pilot design

- 3–5 reps, one motion, 30–50 eligible calls if volume permits.
- Review early calls daily and correct labels.
- Compare capture, latency, expert state agreement, correction load, rep usefulness, critical-claim escapes, and downstream outcome coverage.
- Do not use win rate as the first signal. First establish reliable exposure and use telemetry at node/transition level.

## Data handling during research

Keep raw partner material outside Git in approved storage. Commit only de-identified notes or synthetic fixtures. Preserve source IDs and access controls so a deletion request can reach derived labels and aggregates.
