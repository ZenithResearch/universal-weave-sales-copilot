# Playbook Viewer product roundtable

Status: product direction for MVP planning\
Scope: playbook authoring/readiness, live guidance, and post-call learning\
Primary surface: Playbook Viewer\
Decision owner: product\

## Decision

Build one playbook ontology with three projections:

1. **Explore** — enablement, sales leadership, RevOps, and reps inspect a published playbook before a call.
2. **Guide** — a rep sees the current objective and a bounded set of eligible next moves during a call.
3. **Review** — a coach replays the path beside transcript evidence and proposes improvements.

The MVP Playbook Viewer is the Explore projection. It is an intent-and-evidence teaching instrument, not a visualized script and not a graph editor.

## Roundtable

| Seat | Product responsibility | Guardrail contributed |
|---|---|---|
| Sales leadership | Adoption, manager workflow, commercial usefulness | Do not turn the viewer into surveillance or a universal adherence score. |
| SDR enablement and coaching | Rep learning, talk tracks, objection handling, feedback | Separate the objective of a move from suggested wording and from evidence that the objective was achieved. |
| Sales methodology | Discovery, qualification, buyer signals, call progression | The playbook describes permissible intentful routes, not one ideal linear script. |
| Weave and graph architecture | DAG semantics, branching, convergence, reachability | The weave owns structure only; it must not become the authority for lead facts, inference, or learning. |
| Ontology and knowledge modeling | Stable identity, versioning, provenance, entity boundaries | A move definition is not an occurrence of that move; a proposal is not a committed fact. |
| Realtime systems | Transcript timing, provisional inference, corrections | Live hypotheses can expire or be superseded and must never silently rewrite history. |
| Applied AI and evaluation | Evidence, confidence, model failure modes | Detector confidence is not business eligibility, probability of success, or proof of completion. |
| Product design | Information hierarchy and cognitive load | Show one focused route and one focused move; progressively reveal the rest of the graph. |

This is a synthesized product-team recommendation. Each decision below records the shared contract the specialties converged on.

## Product thesis

The Playbook Viewer should let a sales expert answer:

> Why does this move exist, when does it apply, what does good completion look like, what evidence supports it, and what should happen next?

A rep should learn the logic of a conversation without being trained to recite a script. A manager should be able to inspect and challenge that logic without interpreting raw graph data. A later live agent should use the same published definitions without mutating them.

## Four ontology planes

```text
Definition plane             Context plane
Playbook                     Call
  └─ PlaybookVersion           └─ LeadSnapshot
       ├─ Move                     └─ LeadFact + provenance
       ├─ Transition
       ├─ MandatoryItem       Runtime plane
       └─ ApprovedSource      TranscriptSegment
                                ├─ StateProposal (temporary)
Learning plane                  ├─ StateCommit (append-only)
ExpertFeedback                  ├─ NodeOccurrence
  ├─ Outcome                    └─ GuidanceMove (derived)
  └─ CandidateChange
       └─ human approval → new PlaybookVersion
```

`IndependentWeave` sits behind the playbook graph boundary. It can own roots, nodes, edges, reachability, ordering, branching, convergence, and DAG validation. It does not own lead rules, transcript evidence, runtime truth, feedback, or serialization.

## Canonical concepts

| Concept | Means | Must not mean |
|---|---|---|
| Playbook | Stable identity across its history | A mutable graph blob |
| PlaybookVersion | Immutable published definition of one playbook | The live state of a call |
| Move | A reusable conversational objective in a version | A card, screen position, or spoken occurrence |
| Objective | The buyer or conversation state the move aims to create or learn | Suggested wording |
| TalkTrackVariant | Optional human language that can serve an objective | Required verbatim speech unless explicitly regulated |
| CompletionCriterion | Authored sales meaning for acceptable evidence | A keyword detector or model confidence |
| Transition | A permissible route between two moves | Probability, causality, or guaranteed next step |
| EligibilityResult | Contextual result: eligible, ineligible, or unknown | A permanent boolean on a move or lead |
| MandatoryItem | A requirement independent of the current route | A completed node or current recommendation |
| LeadSnapshot | Immutable call-time facts with provenance | The mutable CRM person record |
| StateProposal | Replaceable, expiring runtime hypothesis | Call history or proof a move occurred |
| StateCommit | Append-only decision grounded in evidence | A silent model guess |
| NodeOccurrence | One occurrence of a move in a call | The move definition itself or global completion |
| ExpertFeedback | Human judgment attached to a precise subject and evidence | An automatic edit to a published playbook |
| CandidateChange | Proposed definition change requiring review | A self-published AI optimization |
| ApprovedSource | Versioned source supporting playbook content | Runtime transcript evidence |

## Identity and version invariants

- `playbook_id` identifies the playbook across versions.
- A move's stable business identity is `(playbook_id, node.id)`; its exact definition is `(playbook_id, version, node.id)`.
- A move ID may survive wording, rule, or source edits only while its intent remains stable.
- A semantic replacement, split, or merge mints new IDs and records lineage.
- Labels, route order, and screen position are never identity.
- Every call pins one published `PlaybookVersion` and one immutable `LeadSnapshot`.
- A published version never self-mutates. Learning creates a `CandidateChange`; a person approves a new version.
- Every committed occurrence gets its own `occurrence_id`, including revisits.
- Converging edges point to one shared move identity. The UI may repeat a visual reference, but it must not duplicate the entity.
- Runtime evidence is addressed by `(call_id, segment_id)` and remains distinct from approved content sources.
- Until transitions receive durable IDs, permit at most one edge for each `(source, target)` pair.

## Playbook Viewer information architecture

```text
┌───────────────────────────────────────────────────────────────────────────┐
│ Playbook / version / status / owner / market / motion / offer            │
│ Lead context simulator: Maya Kim · VP RevOps · mid-market · SaaS          │
├──────────────────┬────────────────────────────────┬───────────────────────┤
│ OUTLINE          │ FOCUSED ROUTE                  │ MOVE INSPECTOR        │
│ Search / filters │ Opening ─ Discovery ─ Proof    │ Objective             │
│ Required items   │              ╲ Objection       │ Listen for / evidence │
│ Route groups     │ Selected branch + convergence  │ Talk-track variants   │
│ Validation       │ Ineligible paths de-emphasized │ Routes and rationale  │
│                  │ Unknown paths marked tentative │ Sources / examples    │
├──────────────────┴────────────────────────────────┴───────────────────────┤
│ Lens: Definition · Lead eligibility · Sources · Evidence · Version diff   │
└───────────────────────────────────────────────────────────────────────────┘
```

The default view follows one route from a root. Branches unfold progressively. Selecting a move focuses its incoming and outgoing routes; the rest of the graph remains legible but quiet. Convergence is explicit. Large playbooks never render as an undifferentiated node canvas.

## Primary feature set: Explore

### 1. Version and ownership header

Show playbook identity, published version, status, market, motion, offer, owner, publish time, and source freshness. Published content is read-only. Draft or candidate state must be visibly different from published truth.

### 2. Progressive route explorer

- Start from a root or named scenario.
- Show the focused route first and reveal branches on demand.
- Preserve shared identity at convergence points.
- Select a move to highlight its directly related transitions.
- Offer filters for move kind, mandatory items, objections, discovery dimensions, sources, and archived content.
- Never use layout position or route number as identity.

### 3. Move inspector

For the selected move, answer:

- What is the objective?
- Why does it matter in this sales motion?
- What buyer signal or evidence would demonstrate completion?
- What can the rep say, in one or more optional talk-track variants?
- Is exact wording mandatory for legal or policy reasons?
- What must be true before this move?
- Which routes can lead here and which can follow?
- Why does each outgoing route exist?
- How does lead context affect eligibility?
- Which approved sources support this definition?
- Which reviewed call examples demonstrate it well or expose a gap?

The UI must label suggested language as optional unless the authored requirement says otherwise.

### 4. Lead-context route simulator

Load a real or synthetic `LeadSnapshot`, evaluate transitions with tri-state results, and show an explanation trace:

- **Eligible** — required facts are present and rules pass.
- **Ineligible** — known facts contradict the rules.
- **Unknown** — required facts are missing, stale, conflicting, or not trusted.

Unknown is rendered as tentative, never silently coerced to false. The simulator does not alter topology or the published version.

### 5. Validation and readiness

Expose authoring/readiness problems without editing the graph:

- unreachable or archived roots;
- missing objective, completion criteria, rationale, or source;
- duplicate `(source, target)` transitions;
- mandatory prerequisites that cannot be satisfied;
- unknown lead fields referenced by rules;
- broken source references;
- ambiguous or orphaned moves;
- unsupported regulated claims;
- graphs too large to understand without named scenarios.

### 6. Sources and reviewed examples

Approved content sources explain why the playbook says something. Runtime transcript examples show how a move manifested in a real call. They are separate lenses and must never share a generic "evidence" label without qualification.

### 7. Version comparison

Compare two published versions by semantic change: objectives, completion criteria, talk tracks, transitions, eligibility, mandatory items, and sources. Label added, removed, split, merged, and materially changed moves using lineage where available.

## Guide projection

The live view is a bounded projection of the same version, not a second ontology. It shows:

- current committed objective;
- one recommended next move and at most two alternatives;
- optional phrase and authored reason;
- the lead signal or transcript evidence driving the recommendation;
- mandatory items still due;
- provisional versus confirmed state;
- the short path of committed occurrences;
- a way to correct an inference without editing the playbook.

Hide raw ontology names, IDs, detector phrases, rules, hashes, scores, and graph mechanics during a call. Recommendations are presentation state derived from eligibility and context; they are not stored on an edge.

## Review projection

Join the occurrence path to transcript evidence and runtime history:

- committed occurrences and their evidence segments;
- proposals that were accepted, expired, or superseded;
- guidance that was shown, used, dismissed, or stale;
- mandatory items satisfied or missed;
- off-playbook judgment, capture gaps, and later corrections;
- feedback attached to a move, transition, occurrence, or transcript segment;
- candidate changes and their reviewed evidence;
- business outcome, kept separate from execution quality.

The review queue should prioritize mandatory misses, repeated corrections, off-path clusters, capture gaps, ambiguous evidence, and claim risk. It should not rank people by a single call score.

## Prioritized backlog

### P0 — MVP contract

1. Read-only published-version header and identity.
2. Progressive route explorer with focus, branching, and convergence.
3. Move inspector with objective, optional wording, completion evidence, mandatory constraints, and sources.
4. Transition labels plus authored rationale.
5. Lead-snapshot simulator with eligible/ineligible/unknown results and explanation trace.
6. Readiness validation for structural and semantic gaps.
7. Stable URL/deep link to a version and selected move.
8. Guide-compatible data projection: current committed move and bounded eligible next moves.
9. Review-compatible evidence addressing by call, segment, occurrence, and definition version.
10. Immutable version and source identity throughout the UI.

### P1 — first learning loop

1. Version comparison and lineage display.
2. Reviewed call-example overlay.
3. Candidate-change review with stale-base detection.
4. Off-path and capture-gap clusters.
5. Pre-call route preview from a CRM lead snapshot.
6. Rep correction and manual navigation audit trail.
7. Expert review queue.
8. Discovery-dimension and small coaching-rubric lenses.

### Keep out of the MVP

- Full drag-and-drop graph authoring.
- A universal playbook adherence, talk ratio, question count, or call-quality score.
- Rep leaderboards or hidden behavioral surveillance.
- AI auto-authoring or auto-publishing.
- A statistically declared "winning branch" from sparse observational data.
- Dense experiment management or a large methodology-specific rubric.
- Runtime mutation of the published weave.

## Additive contract gaps for a later schema change

Do not silently overload existing fields. A future additive schema version should consider:

| Addition | Reason |
|---|---|
| `edge.id` | Durable transition identity, feedback targeting, and version diffing |
| `node.objective` | Separate conversational intent from `guidance` and wording |
| `node.completion_criteria` or `node.listen_for` | Preserve authored sales meaning separately from technical `detection_cues` |
| `edge.rationale` | Explain why a route is valid without synthesizing business meaning from a label |
| version parent and definition hash | Safe lineage, stale-base detection, reproducibility |
| move split/merge lineage | Honest semantic diffs across versions |
| stable talk-track variant IDs | Feedback and examples attached to wording variants |

For MVP, talk-track variants may remain strings on a move. Discovery dimensions may begin as controlled tags. A coaching rubric can remain a small playbook-level checklist until its lifecycle is understood.

Any contract change must be additive, decoder-safe, documented, and introduced through an ADR because `schemas/` remains authoritative.

## MVP user stories and acceptance criteria

### PV-001 — inspect a published playbook

As a rep, I can open a published version and follow a focused route so I understand the conversation without parsing the whole graph.

Acceptance:

- Version identity and status are visible.
- A root-to-current route is readable at laptop width without horizontal page overflow.
- Branches are progressively disclosed.
- Converging paths preserve the same move identity.

### PV-002 — understand a move

As an enablement lead, I can inspect a move's objective, completion evidence, wording, requirements, routes, and sources so I can teach and challenge it.

Acceptance:

- Objective, talk track, completion criteria, and detection cues are not presented as interchangeable concepts.
- Optional and mandatory wording are visibly distinct.
- Incoming and outgoing transitions highlight with the selected move.
- Missing semantics are shown as readiness gaps, not invented by the model.

### PV-003 — simulate lead context

As a manager, I can apply a lead snapshot and see which routes are eligible, ineligible, or unknown so I can prepare a call and inspect rule quality.

Acceptance:

- Every result includes the relevant facts, provenance, rule, and evaluation time.
- Missing or conflicting facts produce `unknown`.
- Simulation never modifies the playbook topology or the lead's source record.

### PV-004 — validate playbook readiness

As the playbook owner, I can see structural and semantic gaps before publishing or piloting it.

Acceptance:

- Structural weave errors and semantic sales-readiness gaps are categorized separately.
- Each finding links to the affected definition.
- The viewer does not claim a playbook is effective; it claims only that it satisfies defined readiness checks.

### PV-005 — preserve the live contract

As a realtime system, I can derive a small set of next moves from the same published version without treating a proposal as committed history.

Acceptance:

- Calls pin a version and lead snapshot.
- Proposals can expire or be superseded.
- Only a commit creates an occurrence.
- Recommendations include authored rationale or are clearly marked as system-derived.

### PV-006 — support evidence-led coaching

As a coach, I can attach feedback to the exact definition, occurrence, transition, or transcript segment I am reviewing.

Acceptance:

- Feedback subjects use durable IDs.
- Runtime transcript evidence and approved sources remain distinct.
- Feedback creates a candidate change; it never edits a published version.
- A candidate based on an older version is marked stale before approval.

## Critical edge cases

- One utterance advances several objectives; preserve several occurrences or an explicit multi-objective judgment without cloning definitions.
- A move is spoken but its objective is not achieved; occurrence and completion remain distinct.
- The buyer volunteers evidence before the expected move; the evidence can satisfy a criterion without fabricating rep speech.
- The conversation revisits discovery after a later objection; create another occurrence, not a graph cycle.
- Several routes have equal priority; present alternatives without inventing a probability.
- The rep uses sound expert judgment outside the playbook; record off-path behavior without automatically scoring it as failure.
- Exact legal wording is required; do not label it optional or paraphrase it.
- An objection is mentioned but not resolved, or is misclassified.
- A direct buyer question temporarily overrides the predicted route.
- Lead metadata is missing, stale, contradictory, or from sources with different trust levels.
- Diarization is uncertain or several buyers share a channel.
- Guidance was displayed but not spoken; spoken text was paraphrased; the rep dismissed stale guidance.
- Experts disagree about a move or transition; preserve attributed feedback instead of collapsing it into false consensus.
- A candidate change targets an obsolete base version.
- A move is split or merged and examples must follow declared lineage, not a reused label.
- A strong outcome follows poor execution, or excellent execution produces no outcome; never infer causation from one call.
- Removing a move invalidates examples, aggregates, or mandatory prerequisites.
- Provisional state thrashes as partial transcripts revise; confirmed history remains stable.
- A large graph becomes visually unscannable; default to scenarios, focused routes, and search.

## Product anti-patterns

- Card equals entity.
- Screen position or route number equals identity.
- `recommended` is persisted on a transition.
- Model confidence is displayed as eligibility or win probability.
- A hidden route is described as ineligible.
- A proposal is treated as current truth.
- A move is globally "completed" rather than occurring in a call.
- Convergent routes duplicate the underlying move.
- A revisit adds a cycle to the published DAG.
- Detector keywords are presented as authored completion evidence.
- Approved content sources are conflated with transcript evidence.
- The system edits or publishes a playbook from observational data without human approval.

## Success measures

Measure whether the viewer helps people reason, not whether it produces more graph interaction:

- Median time for a new rep to explain the objective and completion criteria of a selected move.
- Percentage of tested moves for which an expert can identify objective, evidence, rationale, and source without outside help.
- Agreement rate between enablement experts on the meaning of a move before and after clarification.
- Percentage of route simulations with an explainable tri-state result and cited lead provenance.
- Structural and semantic readiness findings resolved before a pilot begins.
- Live guidance correction rate and stale-guidance exposure rate.
- Percentage of review feedback attached to a durable definition or evidence subject.
- Candidate changes approved, rejected, or deferred with an attributable reason.

These are product and ontology quality signals. They are not rep performance rankings.

## Research constraints

External sales-call research should inform hypotheses, examples, and evaluation design—not hard-code a universal coaching doctrine. Gong's published analysis reports that asking more questions did not inherently correlate with better outcomes and that talk/listen patterns vary by context ([talk-to-listen analysis](https://www.gong.io/blog/talk-to-listen-conversion-ratio)). Its demo analysis likewise distinguishes interactive demo dynamics and cautions that observed correlation is not causation ([sales demo analysis](https://www.gong.io/blog/sales-demos)). Searchable talk tracks and call examples are useful enablement material when connected to a coherent playbook ([sales playbook guidance](https://www.gong.io/blog/sales-playbook)).

Therefore:

- treat ratios, counts, and pattern frequencies as contextual observations;
- preserve call motion, lead context, evidence quality, and expert interpretation;
- test product decisions with SDRs, managers, and enablement specialists;
- never promote observational correlation into an ontology fact or a guaranteed route.

## Recommended next build slice

Build one vertical slice around a single published discovery playbook:

1. Add the four proposed semantic fields through a reviewed additive contract change.
2. Render the version header, focused route explorer, and move inspector.
3. Add selection-linked transition highlighting and convergence references.
4. Run one synthetic `LeadSnapshot` through tri-state eligibility with an explanation trace.
5. Surface structural and semantic readiness gaps.
6. Reuse the same projection contract to populate the existing live call tree.
7. Verify five edge cases: unknown metadata, convergence, revisit occurrence, optional versus mandatory wording, and spoken-without-completed objective.

This slice proves the ontology, viewer usability, and live compatibility before the team invests in graph authoring, analytics, or automated optimization.
