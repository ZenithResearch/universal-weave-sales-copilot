# Playbook Viewer implementation plan

Status: cross-functional implementation decision\
Depends on: [Playbook Viewer product roundtable](22-playbook-viewer-product-roundtable.md)\
Primary MVP surface: Explore\
Secondary projection: Guide\
Later projection: Review\

## Team decision

The sales, enablement, methodology, ontology, weave, realtime, art-direction, product-design, accessibility, and frontend seats approve one implementation direction:

> Build Explore as a progressive route reader over the canonical playbook ontology. Keep Guide as a purpose-built live projection. Reuse definitions and projection primitives, not layouts.

Explore is primarily a manager, enablement, and RevOps operating surface. Reps receive a compressed pre-call preview and the live Guide projection; they are not expected to navigate the full playbook before every call.

The route is the center of the product. It is not a canvas, editor, minimap, or probability graph.

## Non-negotiable product and ontology rules

- Use **move**, **route**, **goal**, **listen for**, and **why this route** in the product UI. Keep node, edge, commit, rule, and cue terminology in technical detail.
- Move definition and move occurrence are different entities.
- A confirmed occurrence does not prove that the move's objective was completed.
- Goal, example language, completion evidence, and detector cues are separate authored concepts.
- A route is permissible structure, not probability or causality.
- Edge priority is authored order, not a recommendation or predicted success.
- Eligibility is `eligible`, `ineligible`, `unknown`, or `not_evaluated`; missing context never becomes false silently.
- Hidden, filtered, collapsed, ineligible, and unknown are different states.
- Convergence preserves one move identity. Revisit creates another occurrence, not another move or a graph cycle.
- Approved content sources and runtime transcript evidence are different provenance systems.
- Published versions are immutable. Simulation and review never mutate a version or source Person/Lead record.
- `IndependentWeave` remains behind `PlaybookGraph`; UI code never consumes its private shape.
- No universal adherence score, talk-ratio target, rep leaderboard, or auto-published optimization.

## Current implementation audit

| Current implementation | Decision |
|---|---|
| `apps/web/src/App.tsx` exposes Leads and Live; Playbooks is disabled. | Add a real `playbooks` workspace and deep-link state. |
| `EditorialLoom.tsx` is the active compact live surface. | Keep it as Guide and reconcile its semantics after Explore is proven. |
| `LiveLoom.tsx` lays out nodes on an SVG coordinate canvas. | Do not revive it; it conflicts with the progressive-route model. |
| `spokenGuidance()` falls back from a variant to `node.guidance`. | Never present instructions as spoken language. Render example language only when a true variant exists. |
| “Completed path,” “Complete,” and “N confirmed” are mixed together. | Use “Earlier moves,” “Confirmed move,” and “N confirmed moves”; track objective completion separately. |
| The first eligible edge is labelled “Recommended.” | Use “Available” unless a named, attributable ranking policy produces “Suggested next.” |
| `edge.label` stands in for business rationale. | Add an authored route rationale. Do not synthesize rationale from layout or priority. |
| `evaluateRule()` returns boolean. Missing paths therefore evaluate false. | Add tri-state evaluation with reason, fact provenance, freshness, and evaluation time. |
| `mandatoryOpen` is calculated but not rendered independently in Live. | Keep mandatory items visible regardless of current route. |
| Styles are layered across `editorial.css`, `zenith.css`, and `loom-tree.css`. | Give Explore an isolated stylesheet and component namespace; do not extend live-tree CSS. |

## Target product architecture

```text
Portable Playbook v0.1 / v0.2       LeadSnapshot
              │                          │
              ├── version adapter ───────┤
              │                          │
              ▼                          ▼
       PlaybookViewerProjector + tri-state evaluator
              │
       ┌──────┼─────────────┐
       │      │             │
       ▼      ▼             ▼
   Explore   Guide        Review
 definition live state   occurrences + evidence
 routes     bounded      feedback + learning
 simulator  next moves
```

The viewer projection is an application read model, not a new public storage schema. For the fixture-first MVP it can live in the inference-worker package and later move behind the API without changing the UI contract.

### Draft projection vocabulary

```ts
type EligibilityState =
  | "not_evaluated"
  | "eligible"
  | "ineligible"
  | "unknown";

type UnknownReason =
  | "missing_fact"
  | "stale_fact"
  | "conflicting_fact"
  | "untrusted_fact"
  | "evaluation_failed";

interface DefinitionRef {
  playbookId: string;
  version: number;
  moveId?: string;
  transitionId?: string;
}

interface EligibilityExplanation {
  state: EligibilityState;
  summary: string;
  evaluatedAt: string | null;
  unknownReasons: UnknownReason[];
  facts: Array<{
    field: string;
    value: unknown;
    source: string | null;
    status: string | null;
    retrievedAt: string | null;
  }>;
}

interface ProjectedTransition {
  ref: DefinitionRef;
  sourceMoveId: string;
  targetMoveId: string;
  authoredOrder: number;
  rationale: string | null;
  eligibility: EligibilityExplanation;
}

interface ProjectedMove {
  ref: DefinitionRef;
  label: string;
  kind: string;
  objective: string | null;
  completionCriteria: string[];
  exampleLanguage: string[];
  mandatory: boolean;
  sourceIds: string[];
  readinessFindingIds: string[];
}
```

This is a planning shape, not an authorization to edit generated contracts directly.

### Legacy identity adapter

Playbook v0.1 lacks durable edge IDs. Until v0.2 is published:

- validate at most one transition for a `(source, target)` pair;
- derive an application-only legacy reference from playbook, version, source, and target;
- never persist the fallback as a canonical v0.2 transition ID;
- require authored transition IDs on all new v0.2 writes.

## Target Explore experience

### Desktop content width at or above 1200px

```text
┌───────────────────────────────────────────────────────────────────────┐
│ Playbook / version / status / owner / market / motion / offer        │
│ Simulating lead context: Maya Kim · Northstar Labs     3 findings     │
├───────────────┬──────────────────────────────┬────────────────────────┤
│ OUTLINE       │ FOCUSED ROUTE                │ MOVE DETAILS           │
│ 15rem         │ minmax(32rem, 1fr)           │ 22rem                  │
│ roots         │ one selected lineage         │ goal                   │
│ scenarios     │ progressive branch rows      │ listen for             │
│ readiness     │ one shared convergence       │ example language       │
│ search        │ selected connected routes    │ rationale/context      │
│               │                              │ sources/examples       │
├───────────────┴──────────────────────────────┴────────────────────────┤
│ Definition · Lead eligibility · Sources · Evidence · Version diff     │
└───────────────────────────────────────────────────────────────────────┘
```

- Keep the existing application shell and navigation.
- Use independently scrollable panes only where `min-height: 0` and focus behavior are verified.
- Keep the route visually dominant.
- The inspector order is Goal, Why it matters, Good looks like/Listen for, Example language, mandatory wording and prerequisites, routes and rationale, lead eligibility, approved sources, reviewed examples, collapsed detection setup.
- Missing semantics read **Not authored** or **Needs definition**. The product never fabricates missing content.

### Medium content width from 900px to 1199px

- Use Outline + Focused Route.
- Open Move Details in a right drawer from a persistent selected-move summary.
- Keep the lead simulator and lens controls available without obscuring the route.
- Do not squeeze the desktop three-column layout.

### Narrow content width below 900px

- Make Focused Route the default reading surface.
- Open Outline and Details through explicit labelled drawers or sheets.
- Put lead simulation in a disclosure above the route.
- Preserve the selected goal and mandatory status outside a hidden drawer.
- Use natural document height; do not clip the route inside a fixed-height panel.

### Compact content width below 600px

- Stack branch options at full width.
- Open Details as a full-height sheet and return focus to the originating move when it closes.
- Allow the lens bar to scroll horizontally with text labels.
- Keep every displayed alternative, rationale, eligibility explanation, and mandatory item accessible.

Use container queries for the Explorer itself. Verify the containing application at viewport widths 1440, 1180, 820, 560, and 390px.

## Interaction model

1. Opening Explore resolves one default root or named scenario. It does not claim an ideal or winning path.
2. Selecting a move updates inspected focus and the stable URL only.
3. Selecting a branch changes the route projection only. It does not commit state, edit the graph, or change authored priority.
4. The selected move highlights direct incoming and outgoing routes. Unrelated content recedes but remains semantically neutral.
5. Ineligible routes remain inspectable under **Not for this lead**.
6. Unknown routes remain inspectable under **Needs context**, with missing, stale, conflicting, untrusted, or failed-evaluation detail.
7. A convergence reference says **Routes rejoin at …** and resolves to one move identity.
8. Deep links encode playbook, version, root/scenario, selected move/transition, simulator snapshot ID, and lens using stable identifiers—not coordinates, route ordinal, or raw PII.

## Visual direction

Explore uses Zenith mainframe restraint without terminal cosplay:

- warm paper/content field;
- ink-black shell and hairline rules;
- one restrained Zenith green accent;
- editorial face for goals and guidance;
- mono/tabular face for version, state, route, and evidence metadata;
- square or 2px-radius surfaces on an 8px spacing system;
- no elevation stack;
- inverse black emphasis reserved for the live Guide current-state block.

Do not add CRT scanlines, glow, bloom, gradients, animated pulses, circuit motifs, coordinate grids, oversized node cards, or ornamental connectors.

### State grammar

| State | Treatment | Must not imply |
|---|---|---|
| Default | Neutral surface and hairline rule | Ineligible or low value |
| Selected move | Persistent accent edge/marker plus text | Committed occurrence |
| Keyboard focus | Independent 2px contrast outline | Selection or domain state |
| Available now | Green glyph plus visible text | Win probability or success |
| Not for this lead | Muted but inspectable, barred glyph, reason | Hidden/deleted route |
| Needs context | Amber outline, visible label, exact reason | Disabled route |
| Confirmed occurrence | Solid marker and Confirmed text | Objective completed |
| Tentative proposal | Outlined marker and Tentative text | Current truth |
| Mandatory due | Amber/ink “Required before …” | Structural schema error |
| Structural invalidity | Red plus blocking finding | Poor sales effectiveness |
| Semantic readiness gap | Amber plus Needs definition | Invalid graph topology |

## User-facing terminology changes in Guide

| Current | Replace with |
|---|---|
| Where you are | Current focus |
| Completed path | Earlier moves |
| Complete | Confirmed |
| Likely next moves | Available next routes |
| Could say | Example language, only when a real variant exists |
| Recommended from edge order | Available; use Suggested next only with attributable ranking rationale |
| N confirmed in completion context | N confirmed moves |

Detector phrases, raw rules, internal IDs, hashes, and model scores stay off the live surface. Mandatory items remain visible without disclosure.

## Mergeable implementation slices

Each slice must name its linked `US-*`, `FR-*`, `NFR-*`, and `EC-*` identifiers in the implementation issue and pull request.

### PV-100 — contract semantics and version adapter

**Outcome:** portable v0.2 can express viewer meaning without breaking v0.1 reads.

Proposed changes:

- Record an ADR for playbook semantic versioning and v0.1 compatibility.
- Add a versioned v0.2 playbook schema rather than editing generated TypeScript.
- Add durable `edge.id` required for new v0.2 writes.
- Add optional authored `node.objective`.
- Add authored semantic `node.completion_criteria` or `node.listen_for`, distinct from `detection_cues`.
- Add optional authored `edge.rationale`.
- Retain talk-track variants as strings for MVP.
- Decode v0.1 as missing semantics, never by copying `guidance` into objective or example language.
- Regenerate types and add old/new fixture compatibility tests.
- Verify the Rust graph adapter ignores application semantics while preserving topology.

Likely files:

- `schemas/playbook.schema.json` and/or a versioned sibling chosen by ADR
- `packages/contracts/scripts/generate-contracts.mjs`
- `packages/contracts/src/generated/playbook.ts` (generated only)
- `packages/contracts/src/validators.ts`
- `packages/contracts/tests/validators.test.mjs`
- `crates/playbook-graph/src/lib.rs`
- `docs/decisions/ADR-0009-playbook-viewer-semantics.md`
- `apps/web/src/fixtures/demo-call.ts`

Acceptance:

- Existing v0.1 fixtures still validate and replay.
- New v0.2 documents round-trip with stable transition IDs.
- Missing objective, rationale, or completion criteria remain null/missing and produce readiness findings.
- No application field enters `IndependentWeave` private serialization.

Traceability: US-001, US-002, US-006; FR-001, FR-002, FR-004, FR-005; NFR-010, NFR-015; EC-023, EC-024.

### PV-101 — tri-state eligibility and viewer projector

**Outcome:** Explore and Guide consume one stable, explainable read model.

Proposed changes:

- Add `evaluateEligibility()` returning state, reason, facts, provenance/freshness, and time.
- Preserve `evaluateRule()` only as a compatibility wrapper where a boolean is explicitly required.
- Return unknown for missing, stale, conflicting, untrusted, and failed evaluation.
- Build the viewer projector over the portable contract and LeadSnapshot.
- Index incoming/outgoing transitions and convergence without duplicating moves.
- Add structural and semantic readiness categories.
- Add a `ViewerLocation` parser/serializer for stable deep links.

Likely files:

- `services/inference-worker/src/eligibility.ts`
- `services/inference-worker/src/playbook-viewer.ts`
- `services/inference-worker/src/index.ts`
- `services/inference-worker/src/replay-engine.ts`
- `services/inference-worker/tests/eligibility.test.mjs`
- `services/inference-worker/tests/playbook-viewer.test.mjs`
- `tests/fixtures/playbooks/` for branch, convergence, invalid, and large fixtures

Acceptance:

- Missing lead facts never return ineligible.
- Every evaluated route has an explainable result.
- No lead context yields `not_evaluated`, not a false result.
- Equal-order routes remain alternatives; no probability is manufactured.
- A convergence point appears once in the move index.
- A 40-move fixture projects deterministically.

Traceability: US-002, US-003, US-006; FR-007, FR-008, FR-015, FR-016; NFR-004, NFR-010, NFR-015; EC-014, EC-015, EC-019, EC-041.

### PV-102 — Explore route, shell, and deep links

**Outcome:** Playbooks becomes a real read-only workspace.

Proposed changes:

- Add `playbooks` to `WorkspaceView` and enable its navigation item.
- Parse and restore playbook, version, scenario/root, selected move/transition, simulator snapshot ID, and lens.
- Render version identity, status, owner if authored, market, motion, offer, publication time, and readiness count.
- Preserve the existing Leads and Live URLs.
- Add explicit empty, loading, version-error, and invalid-topology states.

Likely files:

- `apps/web/src/App.tsx`
- `apps/web/src/components/playbook/PlaybookExplorer.tsx`
- `apps/web/src/components/playbook/PlaybookVersionHeader.tsx`
- `apps/web/src/components/playbook/ViewerLensBar.tsx`
- `apps/web/src/playbook/viewer-location.ts`
- `apps/web/src/styles/playbook-viewer.css`
- `apps/web/src/main.tsx` (import the isolated stylesheet last)

Acceptance:

- `?view=playbooks` loads the published fixture.
- Refresh and browser navigation restore the same semantic selection.
- Published status is visible and the viewer exposes no edit controls.
- URLs contain stable identifiers and no raw lead PII.
- A failed version load preserves known identity and offers retry.

Traceability: US-002; FR-001, FR-005; NFR-010, NFR-012; EC-023, EC-024.

### PV-103 — progressive outline and focused route

**Outcome:** a manager can read one route without a canvas or whole-graph overload.

Proposed changes:

- Build a semantic outline with roots, named scenarios, move kinds, and readiness badges.
- Render the focused route as ordered lists with nested labelled branch lists.
- Disclose branch descendants progressively.
- Highlight only direct incoming/outgoing routes for the selected move.
- Render convergence through shared references and one canonical move identity.
- Add search/filter without reclassifying hidden content as ineligible.

Likely files:

- `apps/web/src/components/playbook/PlaybookOutline.tsx`
- `apps/web/src/components/playbook/FocusedRoute.tsx`
- `apps/web/src/components/playbook/RouteMove.tsx`
- `apps/web/src/components/playbook/RouteBranch.tsx`
- `apps/web/src/components/playbook/ConvergenceReference.tsx`
- `apps/web/src/styles/playbook-viewer.css`

Acceptance:

- The default view presents one root/scenario route.
- Move selection changes focus only.
- Branch selection changes projection only.
- Direct transitions highlight without suggesting likelihood.
- All convergence references resolve to the same move inspector state.
- No coordinate canvas, global progress percentage, or horizontal page overflow.

Traceability: US-001, US-002; FR-002, FR-003; NFR-012; EC-019, EC-020, EC-021, EC-041.

### PV-104 — move inspector and source separation

**Outcome:** an expert can understand and challenge a move without leaving the viewer.

Proposed changes:

- Render Goal, Why it matters, Good looks like/Listen for, and Example language as separate sections.
- Omit Example language when no true variant exists.
- Distinguish optional wording from exact mandatory wording.
- Show prerequisites, required items, incoming/outgoing route rationale, and lead eligibility explanation.
- Separate Approved guidance sources from Reviewed call examples.
- Keep Detection setup collapsed and technical.
- Surface missing fields as semantic readiness findings.

Likely files:

- `apps/web/src/components/playbook/MoveInspector.tsx`
- `apps/web/src/components/playbook/DefinitionSection.tsx`
- `apps/web/src/components/playbook/RouteRationale.tsx`
- `apps/web/src/components/playbook/SourceReferences.tsx`
- `apps/web/src/components/playbook/ReadinessBadge.tsx`

Acceptance:

- `guidance` is never presented as quotation or example language.
- Goal, wording, semantic evidence, and detector setup have independent labels.
- Missing semantics read Needs definition rather than generated filler.
- Exact mandatory language never carries an Optional label.
- Approved sources never share an ambiguous Evidence badge with transcript examples.

Traceability: US-001, US-009, US-010; FR-004, FR-021, FR-023; NFR-012, NFR-013; EC-022, EC-026.

### PV-105 — lead simulator and readiness center

**Outcome:** teams can test route logic against governed context without changing source records.

Proposed changes:

- Add synthetic/governed LeadSnapshot selection.
- Preserve selected move while routes reevaluate atomically.
- Add Available now, Not for this lead, Needs context, and Not evaluated states.
- Provide a plain-language explanation followed by raw technical detail.
- Show fact provenance, status, retrieval time, and evaluation time.
- Separate structural invalidity from semantic readiness gaps.
- Deep-link each finding to the affected move or transition.

Likely files:

- `apps/web/src/components/playbook/LeadContextSimulator.tsx`
- `apps/web/src/components/playbook/EligibilityExplanation.tsx`
- `apps/web/src/components/playbook/ReadinessPanel.tsx`
- `apps/web/src/components/playbook/ValidationFinding.tsx`
- `apps/web/src/fixtures/demo-call.ts`

Acceptance:

- Simulation mutates neither playbook nor LeadSnapshot.
- Missing, stale, conflicting, untrusted, and evaluation-failure cases all map to Needs context with distinct explanations.
- While reevaluating, the UI says Checking lead context and never flashes ineligible.
- A structural error blocks route rendering; a semantic gap does not.
- Readiness claims definition completeness, never sales effectiveness.

Traceability: US-002, US-003; FR-007, FR-008, FR-015; NFR-004, NFR-008, NFR-012; EC-014–EC-018.

### PV-106 — reconcile live Guide with shared semantics

**Outcome:** the existing live page becomes ontologically honest without importing Explore complexity.

Proposed changes:

- Replace the Guide labels in the terminology table above.
- Render the current objective separately from example language.
- Show one suggested next move and at most two available alternatives.
- Render route rationale only when attributable.
- Pass and render `mandatoryOpen` independently from current state.
- Preserve tentative versus confirmed state and occurrence sequence.
- Preserve off-path and revisit occurrences without manufacturing graph transitions.
- Keep raw rules, cues, identifiers, hashes, scores, analytics, and editing off the live surface.

Likely files:

- `apps/web/src/App.tsx`
- `apps/web/src/components/EditorialLoom.tsx`
- `apps/web/src/styles/loom-tree.css`
- `services/inference-worker/src/replay-engine.ts`
- `services/inference-worker/tests/replay-engine.test.mjs`

Acceptance:

- A confirmed occurrence never reads as objective completion.
- No `guidance` fallback appears under Example language.
- Mandatory due remains visible regardless of route.
- A proposal can expire without changing confirmed history.
- Existing mock call audio, transcript synchronization, capture gaps, and final-evidence rules keep working.

Traceability: US-006, US-008; FR-013–FR-019; NFR-001, NFR-002, NFR-004, NFR-006, NFR-012; EC-009, EC-019–EC-022, EC-025, EC-028, EC-030, EC-041.

### PV-107 — responsive, accessibility, and visual QA gate

**Outcome:** Explore and Guide remain usable across laptop and small-screen layouts.

Proposed changes:

- Implement Explorer container breakpoints and drawer/sheet focus management.
- Use ordered-list DOM for routes and labelled nested lists for branches.
- Mark visual connectors `aria-hidden`; describe convergence in screen-reader text.
- Support logical focus order: Header, Outline, Route, Inspector, Lenses.
- Use arrow keys within route/outline, Enter to expand/inspect, and Escape to close drawers/sheets.
- Announce concise simulation changes through a polite live region.
- Add browser-based keyboard, zoom, responsive, and reduced-motion tests.

Acceptance matrix:

| Width/state | Required verification |
|---|---|
| 1440 desktop | Three panes, route dominant, no clipped inspector |
| 1180 medium | Two panes plus details drawer, no squeezed third pane |
| 820 narrow | Route first, labelled Outline/Details controls, natural height |
| 560 compact | Full-width branches, full-height details sheet, focus restored |
| 390 minimum | No horizontal page scroll or decision-critical clipping |
| 200% zoom | Task order and all content remain reachable |
| Keyboard only | Selection, expansion, drawers, lenses, and return focus work |
| Screen reader | Selection and eligibility changes announced concisely |
| Reduced motion | No smooth-follow or decorative transition is required |

All states use text plus icon; color is never the only signal. Interactive targets are at least 44px.

Traceability: US-002, US-006; FR-016; NFR-006, NFR-012; EC-030, EC-041.

### PV-108 — Review projection and learning loop (P1)

**Outcome:** coaching attaches to exact definitions and call evidence without rewriting history.

Proposed changes:

- Join occurrences, proposals, evidence segments, guidance actions, corrections, gaps, mandatory items, and outcomes.
- Preserve expired and superseded proposals.
- Attach feedback to versioned move, transition, occurrence, or transcript segment.
- Add reviewed examples to Explore.
- Add candidate-change review, version lineage, and stale-base detection.
- Queue off-path clusters, repeated corrections, capture gaps, ambiguity, mandatory misses, and claim risk.

Acceptance:

- Approved sources and call evidence remain separately labelled.
- A strong outcome does not imply strong execution or causal route quality.
- Experts may disagree with attributed feedback.
- Feedback proposes a candidate change; it never edits a published version.

Traceability: US-005, US-009–US-011; FR-020–FR-024; NFR-003, NFR-011, NFR-013; EC-028, EC-032–EC-036.

## Merge order and gates

```text
PV-100 contract
   └─ PV-101 projection
        ├─ PV-102 shell
        │    └─ PV-103 route
        │         └─ PV-104 inspector
        │              └─ PV-105 simulator/readiness
        └─ PV-106 Guide reconciliation
PV-102..106 ── PV-107 responsive/a11y gate
PV-101 + append-only review data ── PV-108 Review (P1)
```

Recommended pull-request boundaries match the work packages. Do not combine contract migration, route rendering, Guide relabelling, and Review in one change.

### Gate A — ontology-safe foundation

PV-100 and PV-101 pass when:

- v0.1 remains readable;
- v0.2 semantics round-trip;
- unknown does not collapse to false;
- convergence identity is stable;
- UI projection has no weave-crate dependency.

### Gate B — manager/enablement usability

PV-102 through PV-105 pass when a manager can, without leaving Explore:

- identify the pinned version;
- follow one scenario;
- select a move;
- explain its goal, listen-for evidence, wording status, route rationale, eligibility, and source;
- distinguish structural invalidity from missing sales semantics.

Observe at least one enablement owner and one manager using a 20–40-move design-partner playbook before calling this done.

### Gate C — rep-safe Guide

PV-106 passes when a rep can understand current focus, mandatory due, one next suggestion, alternatives, and why without seeing graph mechanics or mistaking tentative state for confirmed history.

### Gate D — release quality

PV-107 passes only after keyboard/manual and automated checks cover WCAG 2.2 AA, all target widths, 200% zoom, reduced motion, and fail-soft states.

## Required fixtures and tests

Add deterministic fixtures for:

- one root and one terminal route;
- two equal-order branches;
- convergence into one shared move;
- missing, stale, conflicting, and untrusted lead facts;
- no lead snapshot;
- invalid topology versus semantic readiness gaps;
- exact mandatory wording versus optional language;
- move occurrence without objective completion;
- revisit as occurrence 2;
- off-path expert judgment;
- provisional proposal superseded before commit;
- v0.1 compatibility;
- 40-move layout and search;
- long labels, source titles, and translated copy expansion.

Test at four layers:

1. Schema/decoder fixtures.
2. Projector and eligibility unit tests.
3. Component semantics, keyboard behavior, and URL restoration.
4. Browser acceptance screenshots and accessibility checks at the target widths.

## Team responsibilities and sign-off

| Discipline | Owns | Approval question |
|---|---|---|
| Ontology + weave | identity, versioning, convergence, adapter boundary | Does the UI preserve the meaning and identity of every entity? |
| Sales leadership | workflow priority, manager/rep boundary, adoption | Would this help a team reason without becoming script policing? |
| Enablement + coaching | goal/evidence/wording language and teaching sequence | Can an expert teach and challenge a move without ambiguity? |
| RevOps | lead facts, provenance, freshness, simulator trace | Can every contextual route result be explained and audited? |
| Art direction + design | hierarchy, route interaction, responsive composition | Is the route readable without canvas behavior or visual false authority? |
| Realtime engineering | proposal/commit/occurrence projection | Can tentative state change without corrupting confirmed history? |
| Accessibility + QA | keyboard, screen reader, zoom, state coverage | Is every decision-critical state available without color, hover, or pointer? |
| Product | scope, evidence, release gate, no-go enforcement | Does each slice prove user value without expanding into authoring or scoring? |

## First implementation move

Start with PV-100 and PV-101 in one planning session but separate pull requests. Use the existing Northstar v3 fixture to prove backward compatibility, then create a v0.2 fixture with explicit objective, completion criteria, route rationale, and stable transition IDs.

Do not begin the Explore component tree until the projector can return:

- one stable selected move;
- incoming and outgoing transitions;
- one canonical convergence identity;
- tri-state eligibility plus explanation;
- separate structural and semantic findings;
- explicit missing semantics without inferred filler.

That foundation lets design implement the viewer once and lets Guide and Review consume the same ontology without sharing the wrong interaction model.
