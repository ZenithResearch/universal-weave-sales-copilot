# App-local design system candidates

The live-call surface intentionally proves these patterns inside \`apps/web\` before any shared-library extraction.

| Candidate | Current location | Promotion trigger |
|---|---|---|
| Compact operational rail | \`App.tsx\`, \`styles/editorial.css\` | A second live workflow uses the same single-task navigation frame |
| Unified call command bar | \`App.tsx\`, \`styles/editorial.css\` | A real dialler adapter proves shared live, paused, complete, consent, and error states |
| Evidence-linked transcript segment | \`App.tsx\`, \`styles/editorial.css\` | Live call and post-call review share segment and active-evidence behavior |
| Editorial live loom | \`EditorialLoom.tsx\`, \`styles/editorial.css\` | Live capture and post-call review prove the same Now, observed-path, and next-route hierarchy |
| Critical-context ribbon | \`App.tsx\`, \`styles/editorial.css\` | A second real-time workflow needs always-visible safety and provenance context |
| Operational data table and filter toolbar | \`LeadListView.tsx\`, \`styles/leads.css\` | Calls, playbooks, or review queues prove the same density and selection behavior |
| Ontology identity map | \`LeadListView.tsx\`, \`styles/leads.css\` | A second surface needs to explain durable identity versus contextual role |
| Core color/type/spacing tokens | \`styles/tokens.css\`, \`styles/editorial.css\` | The editorial product direction survives partner review |

Current product visual decisions: Zenith dark is the canonical theme; ABC Diatype carries corporate and conversational text; ABC Whyte Mono carries technical navigation, labels, headings, and timers; `#131a18` is the base; aquamarine `#58efc9` is the command/current-path color; flesh `#FFC19D` marks human-context guidance; semantic success, warning, and error tokens retain their canonical meanings; components use Zenith's spacing, radius, border, focus, and surface tokens; the loom remains a semantic document flow rather than a graph canvas.

The source-of-truth token file and licensed project fonts are copied from the local Zenith UI repository so this product does not maintain a divergent approximation of the brand.
