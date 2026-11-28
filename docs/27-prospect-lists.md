# Prospect lists and research batches

US-014 / FR-033 / EC-048; NFR-008/010/015. ADR-0013.

## Viewing and qualifying

Open `?view=research&section=lists` and choose a named list. Search business/category/municipality, filter assessment and page through results (75 per page). Each row links its Account and source evidence; sources are plain text and outbound links, not executable instructions. Accounts stay distinct from canonical Person/Lead records. The existing call/Lead screen has a Company prospect lists shortcut.

List membership does not create an Opportunity or change buying intent, contact permission, annual revenue qualifications or forecasts. Assessments are `listed` (directory inclusion only), `qualified` (documented criteria match, not a verified purchase), `candidate` (missing verification), or `excluded` (counter-evidence on this research pass; can be revisited). The UI does not automatically infer qualification. It can sum explicitly recorded analyst fit dimensions as described below. Membership is currently edited through the validated document API/import, not an inline bulk editor.

## Portable contract

Use an existing Document with `kind: plan`, explanatory `content`, and a payload discriminated by `recordType: prospect-list`, `schema_version: 0.1.0`. Fields: scope, criteria, members, sourceUrls, coverage, sourceListingCount (nullable), checkedAt. A member has accountId, status, reason, nextAction, evidenceIds. All references are workspace-scoped and evidence must be global or belong to that Account; a qualified member requires evidence. Unsupported versions and malformed references are rejected. Existing 0.3 exports without the extension remain unchanged; frozen 0.2 and Person/Lead contracts stay intact. Older applications may preserve generic payloads but do not validate or render this extension; upgraded validation is required to edit it safely.

## Atomic ingestion

`POST /api/sales/workspaces/:id/batch` with `{revision, importKey, note, records}`. Each record is `{collection: accounts|evidence|documents, action: create|update, record}`. Maximum 10,000 records; the existing 32 MB HTTP bound applies. The whole workspace validates before any data commits. A stale revision returns 409, leaving all source data unchanged. Retrying the same importKey/content returns the current workspace without another event/revision; reusing a key with different content fails. Matching by company name alone is not sufficient for merging existing research. Batch updates cannot replace linked canonical identity fields or modify source archives/email drafts.

`research.batch.imported` activity contains importKey, SHA-256 content digest and per-record before/after snapshots. This distinguishes a successful import from an empty page or partial failure and supports inspection/recovery. Export a private backup first. This API does not delete records; recovery requires explicitly reviewed record changes, or restoring the backup into a separate workspace. Local business scoping is not authentication. Bind to loopback and retain same-origin checks. Keep directory facts, backups and research exports in Git-ignored private storage; do not commit raw customer data or credentials.

## Qualification evidence

Record each list's published criteria alongside dated evidence. Keep provisional research separate from qualified accounts. Directory membership, public contact details and saved drafts do not authorize outreach.

## Consulting fit, separate from qualification

Optional Account.fields carry integer `consultingFitProcess`, `consultingFitAccess`, `consultingFitScope`, `consultingFitValue` scores (0–5 each), plus rationale, proposed outcome, recommended motion, evidence confidence, verification gaps and ranking version. Missing/invalid dimensions yield no total, not zero. These are additive application research fields within the existing scalar Fields extension; no root-schema, canonical ontology or Person/Lead contract changes. Old accounts without rankings render normally. Proposed interventions are analyst hypotheses, not known customer pain, budget, urgency or commitments.

The 20-point rubric estimates suitability for an organizational-mapping/foundation engagement: (1) repeated work that can be mapped, (2) plausibly short decision structure—not proven access, (3) bounded implementation scope that avoids an enterprise rip-and-replace, (4) a benefit that could be measured in discovery. It is not a calibrated purchase probability or expected profit/hour model. Confirm the actual buyer, baseline, integration permissions, delivery effort and budget before quoting. Existing offer prices/hours remain planning assumptions and are not rewritten by research.

Each list stores recommended member order; the viewer can alternatively sort by fit or name. Recommended order puts exclusions last. Fit scores are not qualification confidence: a well-documented enterprise can rank below an owner-led candidate, and a high-fit candidate can still fail revenue/headcount checks. Explicit still-to-verify questions cover eligibility first, then problem/buyer/budget. Confidential examples and unreliable identities rank after named actionable businesses. Source corrections are appended as new Evidence rather than rewriting old claims.

## Verification

Synthetic tests cover portable schema, foreign/duplicate references, unsupported versions, atomic rollback, revision conflicts, retry digest, before/after audit, protected archive rejection, unchanged identity/contact/opportunity data and export/restore. Test private source imports on an isolated copy before applying one live revision. Verify profile-ID coverage and retained original collections after import. Directory completeness does not imply comprehensive coverage of the two Vancouver market segments.
