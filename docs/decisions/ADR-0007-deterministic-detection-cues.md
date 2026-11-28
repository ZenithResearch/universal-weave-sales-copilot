# ADR-0007 — Optional deterministic detection cues

- Status: accepted
- Date: 2026-08-28

## Context

The original playbook schema exposed an abstract `detection_rule`, but the first replay consumer needs a transparent, fixture-testable way to associate transcript evidence with nodes before model inference exists.

## Decision

Add optional `detection_cues` to a playbook node: speaker scope, any/all/none phrase lists, and minimum match count. Keep `detection_rule` readable for future structured detectors. Absence of cues remains valid and produces no automatic phrase proposal.

## Compatibility

This is additive and fallback-backed. Existing 0.1.0 playbooks remain valid, and consumers must not require the new field. Generated types, validator, deterministic detector, docs, and fixtures change together.

## Consequences

The MVP can explain exactly which phrase and segment produced a proposal. Cues are authoring aids, not a claim that keyword matching is sufficient for the live product. A statistical/model detector may later emit the same `state.proposed` contract.
