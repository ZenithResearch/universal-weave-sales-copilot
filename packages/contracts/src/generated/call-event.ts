/* Generated from schemas/. Do not edit directly. */

export type NormalizedCallEvent = {
  schema_version: "0.1.0";
  event_id: string;
  organization_id: string;
  call_id: string;
  type:
    | "call.started"
    | "call.connected"
    | "call.held"
    | "call.resumed"
    | "call.transferred"
    | "call.ended"
    | "call.failed"
    | "transcript.interim"
    | "transcript.final"
    | "transcript.gap"
    | "state.proposed"
    | "state.committed"
    | "state.corrected"
    | "guidance.eligible"
    | "guidance.shown"
    | "guidance.accepted"
    | "guidance.dismissed"
    | "guidance.expired"
    | "mandatory.completed"
    | "feedback.recorded"
    | "outcome.recorded"
    | "downstream_outcome.recorded"
    | "playbook.version_published"
    | "candidate_change.proposed"
    | "candidate_change.approved"
    | "candidate_change.rejected"
    | "consent.recorded"
    | "consent.withdrawn"
    | "record.deleted";
  occurred_at: string;
  received_at: string;
  source: string;
  source_sequence?: number | string | null;
  provider_idempotency_key?: string | null;
  trace_id: string;
  actor_id?: string | null;
  causation_event_id?: string | null;
  payload: {
    [k: string]: unknown;
  };
};
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "speaker".
 */
export type Speaker = "agent" | "prospect" | "other" | "unknown";

/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "transcript_payload".
 */
export interface TranscriptPayload {
  segment_id: string;
  hypothesis_id?: string | null;
  supersedes_event_id?: string | null;
  speaker: Speaker;
  text: string;
  start_ms: number;
  end_ms: number;
  confidence: number | null;
  language?: string | null;
}
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "gap_payload".
 */
export interface GapPayload {
  start_ms: number;
  end_ms: number;
  cause: "provider_disconnect" | "media_loss" | "stt_failure" | "unknown";
}
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "candidate".
 */
export interface Candidate {
  node_id: string;
  confidence: number;
  reason?: string | null;
}
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "state_proposal_payload".
 */
export interface StateProposalPayload {
  proposal_id: string;
  provisional: boolean;
  /**
   * @minItems 1
   */
  candidates: [Candidate, ...Candidate[]];
  evidence_segment_ids: string[];
  detector_version: string;
}
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "state_commit_payload".
 */
export interface StateCommitPayload {
  node_id: string;
  occurrence_id: string;
  previous_occurrence_id?: string | null;
  commit_source: "final_transcript" | "human_accept" | "human_correction" | "manual_navigation";
  proposal_id?: string | null;
  evidence_segment_ids: string[];
  reason?: string | null;
}
