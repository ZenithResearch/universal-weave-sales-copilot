# Observability, analytics, and pilot scorecard

## Trace model

One `trace_id` must resolve a call across provider events, normalized events, transcript, detector runs, rule evaluation, generated guidance, UI impressions/actions, feedback, outcomes, and cost. Do not put transcript or lead values in log attributes.

## Operational signals

- provider webhook/media/STT ingest success, lag, duplicate, reorder, retry, and gap rates;
- final transcript to proposal and visible guidance latency;
- inference/rule failures and deterministic fallbacks;
- replay projection divergence;
- call/session replayability;
- queue depth, dead letters, and delayed outcomes;
- telephony/STT/model/storage cost per call and connected minute.

## Product events

Measure separate events for `eligible`, `shown`, `accepted`, `dismissed`, `expired`, `corrected`, `manual_navigation`, `aligned_to_utterance`, and `mandatory.completed`. Never use “suggestion accepted” when only exposure occurred.

Segment by playbook version, node/transition, rep, offer, lead segment/source, detector version, and provider—subject to privacy/minimum sample rules.

## Optimization interpretation

- Whole-script win rate cannot identify which move mattered.
- A dismissal is not automatically an agent error.
- Expert correction labels detector quality; expert feedback labels playbook/rep/lead issues separately.
- Report sample size and imbalance; label sparse/confounded evidence insufficient.
- Observational associations are hypotheses. Do not call them causal lift without an appropriate experiment.

## Initial pilot scorecard

| Dimension | Gate |
|---|---|
| Access | partner supplies users, calls, script, fields, and integration access |
| Commercial | signed pilot/LOI names paid continuation before live integration |
| Capture | ≥99% of eligible calls replayable |
| Latency | final segment to visible guidance p95 ≤2.5 seconds |
| State quality | ≥80% expert agreement overall, with no critical-stage blind spot |
| Safety | zero known escaped unsupported critical claims |
| Control | correction works in ≤2 actions without call disruption |
| Usefulness | majority of reps cite specific useful calls/moves |
| Optimization | expert accepts at least one evidence-backed change without auto-publish |
| Reliability | zero copilot-caused call interruption |
| Privacy | consent, retention, export, and deletion rehearsals pass |
| Economics | per-call cost and willingness to pay measured |

Thresholds are provisional until the partner baseline is captured; changes require a dated decision, never retrospective target-moving.
