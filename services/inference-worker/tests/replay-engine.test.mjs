import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getEligibleMoves, replayCall } from "../dist/replay-engine.js";

const lead = {
  schema_version: "0.1.0",
  snapshot_id: "snapshot-1",
  organization_id: "org-1",
  lead_id: "lead-1",
  captured_at: "2026-08-28T16:00:00.000Z",
  fields: {
    segment: {
      value: "mid_market",
      value_type: "enum",
      source: "crm",
      retrieved_at: "2026-08-28T15:59:00.000Z",
      status: "current",
      consent_classification: "business_contact"
    }
  }
};

const playbook = {
  schema_version: "0.1.0",
  playbook_id: "playbook-1",
  version: 1,
  status: "published",
  published_at: "2026-08-28T15:00:00.000Z",
  identity: { name: "Discovery", motion: "Outbound", offer: "Workflow audit" },
  roots: ["opening"],
  nodes: [
    {
      id: "opening",
      kind: "opening",
      label: "Permission opener",
      guidance: "Confirm the reason for the call and ask for permission.",
      detection_cues: { speaker: "agent", any_phrases: ["reason for my call"] }
    },
    {
      id: "discovery",
      kind: "discovery",
      label: "Current process",
      guidance: "Ask how the team handles the workflow today.",
      detection_cues: { speaker: "agent", any_phrases: ["how do you handle"] }
    },
    {
      id: "proof",
      kind: "proof",
      label: "Relevant proof",
      guidance: "Use the approved mid-market proof point.",
      eligibility_rule: { field: "lead.segment", operator: "eq", value: "mid_market" }
    }
  ],
  edges: [
    { source: "opening", target: "discovery", priority: 0 },
    { source: "discovery", target: "proof", priority: 0, label: "Use segment-matched proof" }
  ]
};

function transcriptEvent(id, type, text) {
  return {
    schema_version: "0.1.0",
    event_id: id,
    organization_id: "org-1",
    call_id: "call-1",
    type,
    occurred_at: "2026-08-28T16:01:00.000Z",
    received_at: "2026-08-28T16:01:00.100Z",
    source: "fixture",
    trace_id: "trace-1",
    payload: {
      segment_id: `segment-${id}`,
      speaker: "agent",
      text,
      start_ms: 0,
      end_ms: 1000,
      confidence: 0.96
    }
  };
}

describe("replayCall", () => {
  it("uses interim segments for reversible proposals only", () => {
    const result = replayCall(playbook, lead, [transcriptEvent("e1", "transcript.interim", "The reason for my call is...")]);
    assert.deepEqual(result.proposals[0]?.nodeId, "opening");
    assert.equal(result.proposals[0]?.provisional, true);
    assert.equal(result.commits.length, 0);
  });

  it("commits clear final proposals and advances through the DAG", () => {
    const result = replayCall(playbook, lead, [
      transcriptEvent("e1", "transcript.final", "The reason for my call is simple."),
      transcriptEvent("e2", "transcript.final", "How do you handle this process today?")
    ]);
    assert.deepEqual(result.commits.map((commit) => commit.nodeId), ["opening", "discovery"]);
    assert.equal(result.suggestions[0]?.node.id, "proof");
  });

  it("deduplicates a retried final segment", () => {
    const event = transcriptEvent("e1", "transcript.final", "The reason for my call is simple.");
    const result = replayCall(playbook, lead, [event, event]);
    assert.equal(result.commits.length, 1);
    assert.equal(result.duplicateEvents, 1);
  });

  it("uses lead metadata through explicit eligibility rules", () => {
    assert.equal(getEligibleMoves(playbook, lead, "discovery")[0]?.node.id, "proof");
    const enterpriseLead = {
      ...lead,
      fields: { ...lead.fields, segment: { ...lead.fields.segment, value: "enterprise" } }
    };
    assert.equal(getEligibleMoves(playbook, enterpriseLead, "discovery").length, 0);
  });

  it("keeps a human correction committed when later transcript conflicts", () => {
    const correction = {
      schema_version: "0.1.0",
      event_id: "human-1",
      organization_id: "org-1",
      call_id: "call-1",
      type: "state.corrected",
      occurred_at: "2026-08-28T16:01:01.000Z",
      received_at: "2026-08-28T16:01:01.000Z",
      source: "rep_ui",
      trace_id: "trace-1",
      actor_id: "rep-1",
      payload: {
        node_id: "opening",
        occurrence_id: "human-occurrence-1",
        previous_occurrence_id: null,
        commit_source: "human_correction",
        evidence_segment_ids: [],
        reason: "Rep selected the actual state"
      }
    };
    const result = replayCall(playbook, lead, [
      correction,
      transcriptEvent("e2", "transcript.final", "How do you handle this process today?")
    ]);
    assert.deepEqual(result.commits.map((commit) => commit.nodeId), ["opening"]);
    assert.equal(result.proposals.at(-1)?.nodeId, "discovery");
    assert.equal(result.humanLocked, true);
  });
});
