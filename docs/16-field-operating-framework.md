# FIELD operating checklist

FIELD traces field evidence into a build and investment decision:

```text
evidence → workflow failure → user story + acceptance
  → functional + quality + edge-case contracts
  → test + telemetry → pilot result → continue/change/stop
```

## F — Frame the bet

Name one partner, primary user, buyer, workflow trigger, baseline failure, user/business outcome, fixed appetite, required access, no-gos, and paid next step.

**Gate:** the partner commits real users, artifacts, system access, and pilot time.

## I — Immerse in the work

Interview primary user, manager/buyer, and system owner; observe five recent workflows; inspect 10–20 artifacts where possible; gather current scripts/policies/fields/integration constraints; include success, failure, recovery, and atypical cases.

**Gate:** the team can replay the current workflow from trigger to downstream outcome using source evidence.

## E — Evidence-map needs

Record stable `EVD-*` observations, source, actor/context, actual count, consequence, confidence, opportunity, linked requirement, and decision. One observation is not automatically a feature.

**Gate:** every proposed capability has direct evidence or is a named risk-reduction experiment.

## L — Lay down the lean product contract

Connect user story, testable acceptance, functional behavior, measurable quality, Given/When/Then edge cases, data/dependencies, tests, and telemetry. An issue is Ready only when the complete chain exists.

**Gate:** the smallest end-to-end slice is buildable without discovering a new product definition inside the ticket.

## D — Deliver, debrief, decide

Deploy the walking slice, observe real use, compare expected/actual events, collect correction and downstream outcome, update evidence/contracts, and make an explicit decision.

**Gate:** the pilot supports a defensible decision on use/pay, feasibility, and the next bounded bet.

## Cadence

- At intake: engagement brief and partner access.
- Days 1–3: interviews, observations, artifacts, integration spike.
- Twice weekly: partner replay/demo and corrections.
- Weekly: fresh customer contact, evidence/risk/scope review.
- Per story: evidence → acceptance → requirements/cases → telemetry.
- Per release: tests, telemetry review, partner debrief.
- End of appetite: continue/change/stop.

The editable source framework lives outside this repository in the hub and is returned with the repository handoff.
