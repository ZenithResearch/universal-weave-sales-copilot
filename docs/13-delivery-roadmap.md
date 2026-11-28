# Six-week delivery roadmap

## Current build checkpoint — 2026-08-28

The technical risk slice for ISS-060, ISS-061, ISS-063, ISS-065, ISS-066, ISS-069, and ISS-071 is executable against synthetic fixtures. This proves the portable contract, isolated graph adapter, deterministic replay projection, lead-aware suggestions, human accept/correct precedence, and grounded reasoning UI. These issues remain open until they are validated with a design partner and labelled real-call evidence.

The next delivery gate is ISS-056–ISS-059: partner evidence, provider access, policy ownership, and a de-identified golden-call set. No dialler, STT, storage, or production model dependency should be selected before that spike.

## Days 0–3 — Evidence and pilot contract

Confirm design partner; gather evidence pack; choose motion/offer/outcome/CRM/dialler; establish consent/data boundaries; label initial golden calls; sign pilot/LOI; freeze no-gos.

**Exit:** partner access, dialler capability evidence, policy owner, and commercial gate are real.

## Week 1 — Foundation and graph spike

Initialize CI/environments/schema registry/decision log; pin and wrap `universal-weave`; validate 40-node DAG, convergence, JSON round trip, snapshot immutability, upgrade fixtures; finalize domain/events and lead contract.

**Exit:** go/no-go on graph adapter; contracts and fixtures pass.

## Week 2 — Authoring and replay walking slice

Build script import/manual editor and validator; map lead metadata; replay golden calls; build evidenced proposals, correction, and post-call path view.

**Milestone:** manager authors a real weave and corrects one real call end to end.

## Week 3 — Dialler and streaming capture

Implement one adapter; normalize lifecycle/speakers; integrate STT/provider transcript; persist interim/final/gaps; prove fail-soft behavior.

**Exit:** one live test call is replayable end to end.

## Week 4 — Live weaving copilot

Implement detector/ranking; live panel with state, ≤3 moves, mandatory items, confidence/evidence; ask/accept/dismiss/correct; latency instrumentation.

**Milestone:** rep completes a guided call without disruption.

## Week 5 — Feedback, optimization, hardening

Join review timeline; structured feedback; node/transition attribution and candidate changes; governance/security/observability/accessibility; golden, failure, latency, and provider replay tests.

**Exit:** pilot readiness passes.

## Week 6 — Design-partner pilot and decision

Onboard 3–5 reps; run 30–50 eligible calls if volume permits; review early calls daily; measure scorecard; debrief and decide continue/change/stop.

## Ordered backlog

| ID | Deliverable | Depends on |
|---|---|---|
| ISS-056 | Confirm partner, buyer, motion, access, policy owner, paid continuation | — |
| ISS-057 | Interview/observe users and populate evidence ledger | ISS-056 |
| ISS-058 | Dialler/CRM capability spike and provider decision | ISS-056 |
| ISS-059 | Golden call set and expert labels | ISS-056, ISS-057 |
| ISS-060 | Portable schemas and generated contract strategy | — |
| ISS-061 | `PlaybookGraph` adapter and compatibility fixtures | ISS-060 |
| ISS-062 | Author/import/validate/publish playbook | ISS-057, ISS-061 |
| ISS-063 | Lead mapping and immutable snapshots | ISS-057, ISS-060 |
| ISS-064 | Append-only event store and replay projections | ISS-060 |
| ISS-065 | Historical transcript import and state proposals | ISS-059, ISS-061, ISS-064 |
| ISS-066 | Human correction and post-call path timeline | ISS-065 |
| ISS-067 | One dialler adapter and lifecycle normalization | ISS-058, ISS-064 |
| ISS-068 | Streaming transcript, speaker mapping, and gaps | ISS-067 |
| ISS-069 | State detector and eligible-move ranker | ISS-059, ISS-061, ISS-068 |
| ISS-070 | Live rep panel and interaction controls | ISS-069 |
| ISS-071 | Grounded conversational reasoning and claim guard | ISS-063, ISS-069 |
| ISS-072 | Expert feedback and node/transition attribution | ISS-066, ISS-070 |
| ISS-073 | Candidate change approval and new version publish | ISS-062, ISS-072 |
| ISS-074 | Governance, hardening, pilot run, and decision | all pilot-critical items |

Each issue must use the repository issue forms and cite requirements, edge cases, telemetry, evidence/assumption IDs, and privacy effects.
