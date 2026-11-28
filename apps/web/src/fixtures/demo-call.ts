import type { NormalizedCallEvent, PerCallLeadSnapshot, PortablePlaybookVersion } from "@sales-copilot/contracts";

export const demoPlaybook: PortablePlaybookVersion = {
  schema_version: "0.1.0",
  playbook_id: "northstar-discovery",
  version: 3,
  status: "published",
  published_at: "2026-08-27T20:15:00.000Z",
  identity: {
    name: "Northstar discovery",
    market: "B2B SaaS operations",
    motion: "Founder-led outbound discovery",
    offer: "Workflow diagnostic"
  },
  roots: ["permission-opener"],
  approved_sources: [
    { id: "source-discovery-v3", title: "Approved discovery script v3", content_hash: "sha256:synthetic-demo" },
    { id: "source-proof-midmarket", title: "Approved mid-market proof points", content_hash: "sha256:synthetic-proof" }
  ],
  nodes: [
    {
      id: "permission-opener",
      kind: "opening",
      label: "Permission opener",
      guidance: "Name the reason for the call, ask for thirty seconds, and let the prospect opt out.",
      language_variants: ["The reason for my call is…", "Could I take thirty seconds to explain why I reached out?"],
      detection_cues: { speaker: "agent", any_phrases: ["reason for my call", "thirty seconds"] },
      approved_source_ids: ["source-discovery-v3"]
    },
    {
      id: "recording-disclosure",
      kind: "disclosure",
      label: "Recording disclosure",
      guidance: "Confirm the call is recorded and transcribed for live assistance and coaching before continuing.",
      detection_cues: { speaker: "agent", any_phrases: ["recorded and transcribed", "recorded for coaching"] },
      mandatory: { required: true, before_node_ids: ["next-step"] },
      approved_source_ids: ["source-discovery-v3"]
    },
    {
      id: "current-process",
      kind: "discovery",
      label: "Map the current process",
      guidance: "Ask the prospect to walk through how the team handles the workflow today. Stay in their language.",
      detection_cues: { speaker: "agent", any_phrases: ["walk me through", "how do you handle"] },
      approved_source_ids: ["source-discovery-v3"]
    },
    {
      id: "pain-impact",
      kind: "discovery",
      label: "Make the cost concrete",
      guidance: "Clarify where the manual work creates delay, rework, or missed follow-through. Do not prescribe yet.",
      detection_cues: { speaker: "prospect", any_phrases: ["spreadsheets", "takes too long", "manual", "falls through"] },
      approved_source_ids: ["source-discovery-v3"]
    },
    {
      id: "not-priority-objection",
      kind: "objection",
      label: "Not a priority",
      guidance: "Acknowledge the timing concern, then ask what would have to change for the workflow to become urgent.",
      language_variants: ["That makes sense. What would need to happen for this to move up the list?"],
      detection_cues: { speaker: "prospect", any_phrases: ["not a priority", "send me something", "circle back"] },
      approved_source_ids: ["source-discovery-v3"]
    },
    {
      id: "midmarket-proof",
      kind: "proof",
      label: "Relevant proof",
      guidance: "Use the approved mid-market example: a similar operations team shortened handoffs by making ownership visible. Do not quote unapproved metrics.",
      detection_cues: { speaker: "agent", any_phrases: ["similar operations team", "making ownership visible"] },
      eligibility_rule: { field: "lead.segment", operator: "eq", value: "mid_market" },
      approved_source_ids: ["source-proof-midmarket"]
    },
    {
      id: "qualification",
      kind: "qualification",
      label: "Timing and ownership",
      guidance: "Confirm who owns the process, who feels the impact, and whether a change is plausible this quarter.",
      detection_cues: { speaker: "prospect", any_phrases: ["this quarter", "team of", "i own"] },
      approved_source_ids: ["source-discovery-v3"]
    },
    {
      id: "next-step",
      kind: "close",
      label: "Mutual next step",
      guidance: "Offer a 30-minute workflow diagnostic with the process owner. Confirm the expected outcome before booking.",
      detection_cues: { speaker: "agent", any_phrases: ["next step", "thirty minute diagnostic"] },
      approved_source_ids: ["source-discovery-v3"]
    }
  ],
  edges: [
    { source: "permission-opener", target: "recording-disclosure", priority: 0, label: "Complete required disclosure" },
    { source: "recording-disclosure", target: "current-process", priority: 0, label: "Understand the existing workflow" },
    { source: "current-process", target: "pain-impact", priority: 0, label: "Clarify operational impact" },
    { source: "pain-impact", target: "qualification", priority: 0, label: "Qualify timing and owner" },
    { source: "pain-impact", target: "not-priority-objection", priority: 1, label: "Handle timing resistance" },
    { source: "not-priority-objection", target: "midmarket-proof", priority: 0, label: "Use segment-matched proof" },
    { source: "midmarket-proof", target: "qualification", priority: 0, label: "Return to qualification" },
    { source: "qualification", target: "next-step", priority: 0, label: "Propose the diagnostic" }
  ]
};

export const demoLead: PerCallLeadSnapshot = {
  schema_version: "0.1.0",
  snapshot_id: "snapshot-call-042",
  organization_id: "weave-demo",
  person_id: "person-maya-kim",
  lead_id: "lead-northstar",
  external_refs: [{ system: "synthetic_crm", id: "crm-1042" }],
  captured_at: "2026-08-28T16:00:00.000Z",
  fields: {
    company_name: {
      value: "Northstar Labs",
      value_type: "string",
      source: "synthetic_crm",
      source_field: "account.name",
      retrieved_at: "2026-08-28T15:58:00.000Z",
      fresh_until: "2026-08-29T15:58:00.000Z",
      status: "current",
      consent_classification: "business_contact"
    },
    contact_role: {
      value: "VP, Revenue Operations",
      value_type: "string",
      source: "synthetic_crm",
      source_field: "contact.title",
      retrieved_at: "2026-08-28T15:58:00.000Z",
      status: "current",
      consent_classification: "business_contact"
    },
    segment: {
      value: "mid_market",
      value_type: "enum",
      source: "synthetic_crm",
      source_field: "account.segment",
      retrieved_at: "2026-08-28T15:58:00.000Z",
      status: "current",
      consent_classification: "business_contact"
    },
    employee_count: {
      value: 180,
      value_type: "number",
      source: "synthetic_crm",
      source_field: "account.employees",
      retrieved_at: "2026-08-25T15:58:00.000Z",
      status: "stale",
      consent_classification: "business_contact"
    },
    lead_source: {
      value: "webinar_follow_up",
      value_type: "enum",
      source: "synthetic_crm",
      source_field: "lead.source",
      retrieved_at: "2026-08-28T15:58:00.000Z",
      status: "current",
      consent_classification: "business_contact"
    }
  }
};

const baseEvent = {
  schema_version: "0.1.0" as const,
  organization_id: "weave-demo",
  call_id: "call-042",
  source: "synthetic_replay",
  trace_id: "trace-call-042"
};

function event(
  sequence: number,
  type: NormalizedCallEvent["type"],
  payload: Record<string, unknown>,
  offsetSeconds: number
): NormalizedCallEvent {
  const occurred = new Date(Date.UTC(2026, 7, 28, 16, 2, offsetSeconds)).toISOString();
  return {
    ...baseEvent,
    event_id: `demo-event-${sequence}`,
    type,
    occurred_at: occurred,
    received_at: new Date(Date.parse(occurred) + 180).toISOString(),
    source_sequence: sequence,
    provider_idempotency_key: `synthetic-${sequence}`,
    payload
  };
}

function transcript(
  sequence: number,
  type: "transcript.interim" | "transcript.final",
  speaker: "agent" | "prospect",
  text: string,
  startMs: number,
  endMs: number
): NormalizedCallEvent {
  return event(sequence, type, {
    segment_id: `segment-${sequence}`,
    hypothesis_id: type === "transcript.interim" ? `hypothesis-${sequence}` : null,
    supersedes_event_id: null,
    speaker,
    text,
    start_ms: startMs,
    end_ms: endMs,
    confidence: type === "transcript.interim" ? 0.78 : 0.96,
    language: "en"
  }, Math.floor(startMs / 1000));
}

function humanCommit(sequence: number, nodeId: string, previousOccurrenceId: string | null, atMs: number): NormalizedCallEvent {
  return event(sequence, "state.committed", {
    node_id: nodeId,
    occurrence_id: `human-occurrence-${sequence}`,
    previous_occurrence_id: previousOccurrenceId,
    commit_source: "human_accept",
    proposal_id: null,
    evidence_segment_ids: [`segment-${sequence - 1}`],
    reason: "Rep confirmed the proposed high-risk state"
  }, Math.floor(atMs / 1000));
}

export const demoEvents: NormalizedCallEvent[] = [
  event(1, "call.started", { direction: "outbound" }, 0),
  event(2, "call.connected", { participants: ["rep", "prospect"] }, 2),
  transcript(3, "transcript.final", "prospect", "Hi, this is Maya.", 2200, 3400),
  transcript(4, "transcript.interim", "agent", "The reason for my call is...", 3600, 4900),
  transcript(5, "transcript.final", "agent", "The reason for my call is that operations teams often lose context between tools. Can I take thirty seconds?", 3600, 9200),
  transcript(6, "transcript.final", "prospect", "Sure, go ahead.", 9400, 10500),
  transcript(7, "transcript.final", "agent", "For transparency, this call is recorded and transcribed for live assistance and coaching. Is that okay?", 10800, 15800),
  humanCommit(8, "recording-disclosure", "occurrence:demo-event-5", 16100),
  transcript(9, "transcript.final", "prospect", "That's fine.", 16300, 17200),
  transcript(10, "transcript.final", "agent", "Could you walk me through how you handle lead handoffs today?", 17600, 21100),
  transcript(11, "transcript.final", "prospect", "It is mostly spreadsheets and Slack. It is manual, and follow-ups sometimes fall through.", 21800, 27800),
  transcript(12, "transcript.final", "prospect", "It is annoying, but honestly not a priority this month. You can send me something.", 28400, 33800),
  transcript(13, "transcript.final", "agent", "That makes sense. A similar operations team made the handoffs calmer by making ownership visible—no magic numbers. What would need to change for it to move up the list?", 34400, 42200),
  transcript(14, "transcript.final", "prospect", "I own it for a team of eighteen. If we can address it this quarter without a giant rollout, I would look at it.", 43000, 49600),
  transcript(15, "transcript.final", "agent", "A useful next step could be a thirty minute diagnostic with you and the process owner. We would leave with the handoff map either way.", 50200, 57400),
  humanCommit(16, "next-step", "occurrence:demo-event-14", 57800),
  event(17, "outcome.recorded", { outcome: "diagnostic_proposed" }, 59),
  event(18, "call.ended", { duration_seconds: 61 }, 61)
];
