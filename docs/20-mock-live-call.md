# Mock live-call walking slice

## Outcome

The synthetic Northstar audio drives a focused, one-viewport desktop call page with two primary surfaces:

1. A readable transcript that reveals normalized interim/final transcript events at their recorded times.
2. Semantic, read-only call guidance that shows where the rep is, what they could say next, why that move is relevant, the completed path, and likely branches.

The guidance tree uses ordinary document structure. CSS connectors present committed states as a vertical trunk and eligible routes as branches; it contains no canvas, SVG graph, absolute-positioned nodes, buttons, or state-changing input. Start, pause, restart, and replay remain call/audio controls only.

This slice exercises US-004 and US-006 through FR-010 and FR-012–FR-016. Its explicit quality boundaries are NFR-001, NFR-002, NFR-005, and NFR-012, with EC-009, EC-010, EC-030, and EC-041 represented by deterministic behavior.

## Event and timing model

The local MP3 is the clock. Its current playback position is normalized onto the fixture's 61-second call timeline. Transcript events become visible at `end_ms`; lifecycle and fixture-confirmation events use their offset from `call.started`.

Every visible event is projected through the existing `replayCall` pipeline. There is no separate demo-only state detector. Restarting or replaying deterministically rebuilds transcript and guidance state from the bounded event prefix. The UI clock follows the audio element's bounded `timeupdate` cadence rather than recomputing the complete replay on every animation frame.

An interim transcript segment remains visible only until an overlapping final segment for the same speaker arrives. Final evidence replaces it and may advance committed weave state according to the existing detector rules. When one segment produces multiple proposals, the highest-confidence proposal for that segment is the one projected into the live UI.

## Call-guidance model

The call guidance is intentionally not a visual graph editor and never tells the rep that an optional suggestion is mandatory.

- **Where you are** names the latest committed state and shows whether it came from confirmed speech or explicit rep confirmation.
- **Could say** presents an optional approved phrase from the highest-ranked next move—not guidance for the step that just completed—and includes the transition reason.
- **Completed path** lists the three most recent completed occurrences with their real sequence numbers, plus the current point on a continuous tree trunk.
- **Likely next moves** shows at most two routes as recommended, alternative, required, or tentative. Each route includes its reason and optional approved phrasing; additional eligible moves are counted instead of silently disappearing.
- A polite atomic status communicates committed current and next states nonvisually without moving focus.
- A tentative interim signal is labelled as reversible; the UI does not present its deterministic detector score as calibrated probability.

The visual grammar uses Zenith's canonical dark theme: deep teal-black base surfaces, one restrained aquamarine current-path signal, flesh accents for optional human phrasing, semantic state borders, compact radii, and the ABC Diatype/ABC Whyte Mono type pair. Character comes from alignment, numbered lanes, hairline rules, and state syntax—not scanlines, glow, blinking cursors, or decorative CRT effects.

## Interaction boundary

The rep may:

- start, pause, restart, or replay the synthetic call audio;
- keyboard-scroll the named, focusable call-guidance region;
- scroll the transcript to review earlier speech;
- navigate between the sales list and live-call page.

Transcript auto-follow pauses when the rep scrolls away from the latest turn. The rep cannot click, accept, dismiss, or manually navigate nodes inside the guidance tree.

## Responsive behavior

Desktop keeps the guidance rail beside the transcript in one viewport. At 821–1180px the page stacks guidance above the transcript, while guidance itself becomes a bounded two-pane instrument strip: the current cue stays on the left and the scrollable path plus branches stay on the right.

At 820px and below, the component linearizes into a content-driven page instead of a fixed-height teaser. Completed history, both displayed branches, route reasons, and every non-duplicated phrase remain available above the transcript. The current tree row and primary branch phrase are not repeated because the same information remains visible in **Where you are** and **Could say**. Branches stack when the guidance container is narrow, and the page may scroll vertically rather than clipping decision-critical content. No eligible displayed branch is removed at mobile widths.

## Fail-soft and privacy behavior

- Failure to load or play the MP3 leaves the call surface visible and idle with an announced error.
- Audio failure cannot create transcript, advance the guidance tree, or affect any real call.
- The fixture contains synthetic voices, names, transcript, lead metadata, and outcomes only.
- No microphone, dialler, network STT, recording, customer audio, or persistence is activated.
- The critical-context ribbon starts at **Disclosure required**, changes to **Disclosure confirmed** only after the disclosure node is committed, and reports **Capture paused** if capture is withdrawn. It never asserts legal consent from static fixture metadata.

## Observable verification

The live surface exposes bounded call state, elapsed fixture time, capture-gap status, current path, and eligible routes. Developer-level event and trace telemetry stays out of the operator's primary surface.

Acceptance checks:

- starting audio progressively reveals the transcript;
- pausing freezes both transcript and guidance state;
- restarting or replaying rebuilds both projections consistently and resets disclosure to required;
- overlapping interim text disappears when its final text arrives;
- the optional phrase comes from the recommended next move rather than the completed current step;
- no guidance-tree element renders as a control or mutates state;
- the tree region is named, focusable, and keyboard-scrollable;
- no canvas or SVG graph renders the guidance tree;
- at most two next routes appear, and additional eligible moves are counted;
- completed occurrences retain their true sequence numbers when only the most recent three are shown;
- the desktop route fits one viewport with guidance beside the transcript;
- narrow screens preserve both route labels, reasons, and phrasing without horizontal page scroll;
- reduced-motion mode disables smooth transcript scrolling and progress transitions;
- final transcript announcements do not repeat interim speech or event counters.
