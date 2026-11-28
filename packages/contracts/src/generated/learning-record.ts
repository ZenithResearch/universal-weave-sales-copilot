/* Generated from schemas/. Do not edit directly. */

export type ExpertFeedbackOrCandidateChange = ExpertFeedback | CandidateChange;

export interface ExpertFeedback {
  schema_version: "0.1.0";
  kind: "expert_feedback";
  feedback_id: string;
  organization_id: string;
  author_id: string;
  recorded_at: string;
  classification:
    | "agent_error"
    | "playbook_gap"
    | "rep_execution"
    | "lead_mismatch"
    | "positive_example"
    | "other";
  scope: "call" | "node" | "transition" | "transcript_segment";
  note?: string | null;
  /**
   * @minItems 1
   */
  evidence: [EvidenceRef, ...EvidenceRef[]];
}
export interface EvidenceRef {
  call_id: string;
  node_id?: string | null;
  transition?: string | null;
  segment_ids?: string[];
}
export interface CandidateChange {
  schema_version: "0.1.0";
  kind: "candidate_change";
  candidate_change_id: string;
  organization_id: string;
  playbook_id: string;
  base_version: number;
  change_type:
    "add_node" | "edit_wording" | "edit_rule" | "reorder" | "merge" | "split" | "archive";
  patch?: {
    [k: string]: unknown;
  };
  status: "proposed" | "approved" | "rejected" | "published";
  /**
   * @minItems 1
   */
  evidence: [EvidenceRef, ...EvidenceRef[]];
  evidence_assessment: "sufficient_for_review" | "sparse" | "confounded" | "contradicted";
  risk?: "low" | "medium" | "high";
  approver_id?: string | null;
  resulting_version?: number | null;
}
