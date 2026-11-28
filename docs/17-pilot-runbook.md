# Design-partner pilot runbook

## Before onboarding

- Signed pilot/LOI, named buyer, policy owner, support contacts, calling hours, eligibility definition, scorecard, and stop conditions.
- Dialler/CRM credentials scoped to the minimum permissions and tested in the pilot environment.
- Approved script, sources, disclosures, lead fields, outcome taxonomy, retention windows, and call notice.
- Golden-set, failure, tenant-isolation, claim-safety, accessibility, export, deletion, and rollback gates pass.
- Dashboards and one-call trace lookup work; costs and provider limits are visible.

## Rep onboarding

Explain the product is optional guidance, not an autonomous authority. Practice preview, ask, dismiss, correct, manual navigation, required items, degraded state, consent withdrawal, and how to report harmful/incorrect guidance. Capture baseline and accessibility needs.

## Daily operation

1. Verify provider/capture/guidance health before calling hours.
2. Review every early pilot call; sample later calls based on agreed policy.
3. Correct labels without rewriting source events.
4. Triage incidents by call safety, privacy/security, claim safety, data loss, then usefulness.
5. Update evidence, risk, and decision records; do not silently expand scope.

## Degraded modes

- Model unavailable: deterministic eligible moves.
- Transcript unavailable/low confidence: manual playbook navigation and visible gap.
- Copilot unavailable: dialler call continues with a status notice.
- Consent withdrawn: stop new capture and use manual navigation only.
- Provider replay uncertain: quarantine duplicate/late events for reconciliation without hiding them.

## Stop immediately

Pause affected capture/guidance for a suspected tenant leak, undisclosed recording, escaped high-risk unsupported claim, inability to honor withdrawal/deletion, copilot impact on call operation, or unreconciled data loss. Preserve non-content diagnostic evidence and follow partner incident contacts.

## Closeout

Reconcile eligible calls; complete expert labels; join delayed outcomes; report scorecard with sample/segment caveats; calculate cost; interview reps/manager/admin; review candidate changes; rehearse export/deletion; record explicit continue/change/stop and the next commercial bet.
