# Universal Weave Sales Copilot

Greenfield MVP for a human-controlled sales copilot that turns a sales script into a branchable playbook, follows a dialler call through real-time transcripts and lead context, helps the SDR reason over the conversation, and learns from expert review without silently rewriting the playbook.

This repository is documentation-led and now includes the first executable walking slice: deterministic transcript projection, lead-aware weave traversal, and an audio-synchronized mock live-call surface with a live transcript and read-only loom.

## MVP boundary

Build for one design partner, one sales motion, one offer, one CRM/dialler environment, and one downstream outcome in a six-week appetite.

The walking slice is:

```text
real script → portable playbook JSON → IndependentWeave adapter
  → lead snapshot → recorded transcript replay → state proposals
  → human correction → post-call review → candidate playbook edit
```

Live dialler capture is added only after the replay slice works against labelled calls.

## Start here

1. Read [AGENTS.md](AGENTS.md) for product invariants.
2. Read the [documentation index](docs/README.md).
3. Run the replay walking slice locally.
4. Resolve the remaining provider choices in [open decisions](docs/15-open-decisions.md) with the design partner.
5. Continue from the ordered backlog in [the delivery roadmap](docs/13-delivery-roadmap.md).

## Run the walking slice

Prerequisites: Node.js 24+, pnpm 10.20, and a stable Rust toolchain.

```bash
pnpm install --frozen-lockfile
pnpm check
pnpm dev
```

Open `http://127.0.0.1:4173/?view=live`. The synthetic call fixture drives transcript and weave-state events. The [Sales list](http://127.0.0.1:4173/?view=leads) starts empty. Choose **Import sales list** to open a CSV from your computer for the current browser session.

The [business sales workspace](docs/25-general-business-workspaces.md) is available at `http://127.0.0.1:4173/?view=research`: create a business, choose its currency, and add independent accounts, contacts, opportunities, campaigns, offers, evidence, and plans. Stages, scoring, custom fields, and forecast formulas are configurable. Existing local research can be migrated or imported. New businesses start empty. SQLite persistence and a versioned JSON API/export replace spreadsheets. Data and backups stay in Git-ignored `data/private/`. This is local single-user software, not a public multi-tenant service.

The main verification commands are:

```bash
pnpm contracts:check
pnpm typecheck
pnpm test
pnpm build
cargo fmt --check
```

## Repository map

```text
apps/web/                 authoring, live copilot, and review UI
services/api/             identity, playbooks, calls, outcomes, governance
services/call-worker/     dialler adapter, STT, normalized events
services/inference-worker state detection and conversational guidance
crates/playbook-graph/    IndependentWeave adapter and graph invariants
packages/contracts/       types generated from versioned schemas
schemas/                  authoritative portable JSON contracts
docs/                     product, architecture, requirements, operations
research/                 de-identified evidence system and field notes
tests/                    golden calls, acceptance, and edge-case suites
```

## No-gos

No general CRM, multi-dialler marketplace, autonomous voice agent, auto-published AI changes, hidden microphone capture, mobile app, unbounded prospecting platform, or claims of causal optimization from sparse observational data. A user-requested single-user local research database is permitted under [ADR-0009](docs/decisions/ADR-0009-local-research-workspace.md), separate from governed call contracts.

## Status

- Product contract: seeded
- Portable contracts and generated TypeScript: implemented
- Rolodex-to-copilot Person conformance fixture and identity-preserving Lead projection: implemented
- `PlaybookGraph` adapter over `universal-weave`: implemented and compatibility-tested
- Replay inference, lead-aware detection, human accept/correct, grounded reasoning: implemented
- Audio-synchronized mock live-call page with a live transcript and non-interactive loom: implemented
- Local workbook-to-Person/Lead decisionmaker import with research metadata and no inferred contact permission: implemented
- Local Twilio outbound calling, manual playbook tracking, and call outcomes for consenting testers. See the [pilot setup](docs/28-twilio-voice-pilot.md) and the [BC cold-calling review](docs/29-bc-cold-calling-review.md).
- STT, governed call persistence, identity, authoring, and production model provider: not started
- Design partner: required
- Local research, source archive, account pipeline, and native scenario planning: implemented; see [operating notes](docs/24-research-workspace.md)
- Business-neutral local workspaces, independent sales entities, configurable scoring/forecasts, and lossless 0.1 migration: implemented; see [0.2 operating notes](docs/25-general-business-workspaces.md)
- Twilio selected for the outbound pilot. Live media and CRM integration remain open.
- License: private/unlicensed until a deliberate licensing decision

Named company prospect lists and atomic research ingestion: [operating notes](docs/27-prospect-lists.md), [decision](docs/decisions/ADR-0013-sourced-prospect-lists.md). Open `?view=research&section=lists`; public directory membership is not a qualified buyer or permission to contact.
