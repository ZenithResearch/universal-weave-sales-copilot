# Security, privacy, and compliance baseline

This is a product engineering checklist, not jurisdiction-specific legal advice. The partner must identify the policy/legal owner and calling jurisdictions before any recording pilot.

## Purpose and consent

- Disclose recording, transcription, live guidance, coaching/optimization, retention, and relevant processors—not only “quality assurance.”
- Record notice version, purpose set, legal/consent basis, actor, time, jurisdiction context, and withdrawal boundary.
- Withdrawal stops new audio/transcript capture immediately and degrades to manual playbook navigation.

## Data classification

- Restricted: raw audio, transcript, lead identifiers/contact data, CRM free text, credentials.
- Confidential: derived labels, feedback, outcomes, playbook business logic.
- Internal: de-identified aggregates, synthetic fixtures, implementation telemetry without content.

Do not put restricted or partner-confidential data in Git, exception traces, analytics properties, model-debug logs, or issue trackers.

## Trust boundaries and controls

- Verify provider webhook signatures and reject replays outside the provider policy.
- Treat CRM values, transcripts, imported scripts, and retrieved text as untrusted content.
- Allowlist typed lead fields; isolate untrusted free text from instructions.
- Treat imported sales-list files and contact points as restricted data; parse locally, retain provenance, infer no contact authorization, and do not persist until the organization has approved storage and deletion paths.
- A Rolodex adapter must export only explicitly selected contact methods, must never copy authentication email implicitly, and must treat verification/profile visibility as distinct from consent to contact.
- Ground generated claims in approved sources and block unsupported pricing, guarantee, legal/compliance, and product assertions.
- Scope every query, cache key, object path, event, and background job by organization.
- Roles: rep reads assigned calls and acts during them; manager authors/reviews; admin manages integrations/policy/export/deletion.
- Encrypt transport and storage; use managed secret storage and least-privilege service identities.
- Audit authentication, integration changes, version publish, consent, export, correction, deletion, and candidate approval.

## Retention and rights

- Configure raw audio and transcript retention independently.
- Propagate deletion/correction to labels, embeddings, caches, provider stores where contractually possible, and derived analyses.
- Retain a non-identifying tombstone where necessary to prevent resurrection from delayed events.
- Test export and deletion end to end before pilot; record completion evidence.

## Provider review

For dialler, STT, model, storage, and observability vendors record: regions, subprocessors, encryption, data retention, training defaults/opt-outs, deletion API, incident terms, access controls, and contract owner. No customer data is used for provider model training without explicit authorization.

## Threat scenarios required before pilot

Tenant ID tampering, forged/replayed webhooks, prompt injection in CRM/transcript, unauthorized call lookup, leaked signed media URL, over-retained audio, deleted-call resurrection, unsupported generated claim, transcript in logs, stale rep access, and compromised integration token.
