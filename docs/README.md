# Implementation documentation

These documents form one traceable product contract.

| Document | Purpose |
|---|---|
| [00-product-brief.md](00-product-brief.md) | Bet, users, boundaries, commercial gate |
| [01-research-and-pilot.md](01-research-and-pilot.md) | Required partner evidence and field-work method |
| [02-story-map.md](02-story-map.md) | Workflow backbone and walking slices |
| [03-user-stories.md](03-user-stories.md) | User value and acceptance criteria |
| [04-functional-requirements.md](04-functional-requirements.md) | Required system behavior |
| [05-non-functional-requirements.md](05-non-functional-requirements.md) | Measurable quality gates |
| [06-edge-cases.md](06-edge-cases.md) | Failure and atypical scenarios |
| [07-domain-model.md](07-domain-model.md) | Entities, ownership, and invariants |
| [08-event-contracts.md](08-event-contracts.md) | Normalized event vocabulary and ordering rules |
| [09-architecture.md](09-architecture.md) | Boundaries, components, and sequence |
| [10-security-privacy-compliance.md](10-security-privacy-compliance.md) | Pilot controls and threat boundaries |
| [11-testing-and-acceptance.md](11-testing-and-acceptance.md) | Verification strategy and release gates |
| [12-observability-and-metrics.md](12-observability-and-metrics.md) | Telemetry, scorecard, and attribution rules |
| [13-delivery-roadmap.md](13-delivery-roadmap.md) | Six-week execution plan and backlog |
| [14-decision-log.md](14-decision-log.md) | Accepted decisions and ADR index |
| [15-open-decisions.md](15-open-decisions.md) | Choices to resolve before scope freeze |
| [16-field-operating-framework.md](16-field-operating-framework.md) | Repo-local FIELD execution checklist |
| [17-pilot-runbook.md](17-pilot-runbook.md) | Onboarding, live operation, incident, and closeout |
| [18-rolodex-person-conformance.md](18-rolodex-person-conformance.md) | Cross-product Person-to-Lead ontology test |
| [19-sales-list-import.md](19-sales-list-import.md) | Workbook decisionmaker mapping and local-data governance |
| [20-mock-live-call.md](20-mock-live-call.md) | Audio-synchronized live transcript and read-only loom slice |
| [21-lead-ontology-graph.md](21-lead-ontology-graph.md) | Read-only Lead graph projection with intermediary context nodes |
| [22-playbook-viewer-product-roundtable.md](22-playbook-viewer-product-roundtable.md) | Ontology-led product brief and prioritized Playbook Viewer backlog |
| [23-playbook-viewer-implementation-plan.md](23-playbook-viewer-implementation-plan.md) | Cross-functional design decision and mergeable implementation plan |
| [research-basis.md](research-basis.md) | Product/technical theses inherited from discovery |
| [24-research-workspace.md](24-research-workspace.md) | Local account research, pipeline, evidence, forecasts, and JSON API |
| [25-general-business-workspaces.md](25-general-business-workspaces.md) | Business-neutral onboarding, existing Zenith identities, configurable models, 0.3 API, and compatibility |
| [26-email-drafts.md](26-email-drafts.md) | Local email composition, account/contact links, review, reference reuse and no-send boundary |
| [28-twilio-voice-pilot.md](28-twilio-voice-pilot.md) | Local browser dialer, consenting test calls, and manual tracking |
| [29-bc-cold-calling-review.md](29-bc-cold-calling-review.md) | Provider options and open checks for BC business calling |

`schemas/` is authoritative for interoperable data shapes. Markdown explains intent and invariants; if prose and a schema disagree, stop and resolve the mismatch with an ADR before implementation.
