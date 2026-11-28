# Non-functional requirements

| ID | Requirement | Pilot measure |
|---|---|---|
| NFR-001 | Fail-soft: the copilot cannot interrupt, hang up, or block the call. | Fault injection for every dependency |
| NFR-002 | Final transcript receipt to visible guidance update. | p95 ≤ 2.5 seconds; instrument every event |
| NFR-003 | Final transcript and lifecycle events are durable and idempotent. | ≥99% of eligible calls replayable; every failure visible |
| NFR-004 | State proposals are explained and correctable. | ≥80% agreement with expert-labelled golden calls before live pilot, reported by stage |
| NFR-005 | Guidance may degrade while capture and call operation continue. | 99.5% during agreed pilot calling hours; no hidden data loss |
| NFR-006 | Critical rep actions are fast and keyboard accessible. | accept/dismiss/correct in ≤2 actions; observe three reps |
| NFR-007 | TLS, encrypted storage, secret isolation, tenant scoping, least privilege, audit log. | checklist and tenant-isolation tests pass |
| NFR-008 | Purpose, consent, provenance, retention, export, correction, and deletion are first-class. | end-to-end export/deletion rehearsal; no call data in Git/logs |
| NFR-009 | Customer data is not used for provider training without explicit authorization. | vendor configuration and contract recorded |
| NFR-010 | Playbooks and labelled calls export via versioned JSON schemas. | fixture round-trip tests pass |
| NFR-011 | One trace joins provider, transcript, inference, UI, feedback, and outcome. | trace ID resolves a pilot call end to end |
| NFR-012 | Core workflows meet WCAG 2.2 AA and do not rely on color or pointer alone. | automated plus keyboard/manual review |
| NFR-013 | Guidance cannot silently add facts, prices, guarantees, or compliance claims absent from approved sources. | prohibited-claim golden tests; zero critical escapes |
| NFR-014 | STT, model, telephony, and storage costs are recorded per call. | cost per call and connected minute reported |
| NFR-015 | Provider/crate upgrades cannot reinterpret stored data without a migration. | compatibility fixtures and migration tests pass |

These are release gates, not aspirations. If an initial threshold proves wrong, update it through a dated decision with partner evidence.
