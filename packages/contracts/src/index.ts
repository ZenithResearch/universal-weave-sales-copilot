export type {
  PortablePlaybookVersion,
  Node as PlaybookNode,
  Edge as PlaybookEdge,
  Rule as PlaybookRule,
  DetectionCues
} from "./generated/playbook.js";
export type { PerCallLeadSnapshot, FieldValue as LeadFieldValue } from "./generated/lead-snapshot.js";
export type { CanonicalPersonRecord } from "./generated/person.js";
export type { SalesListDocument } from "./generated/sales-list.js";
import type { CanonicalPersonRecord } from "./generated/person.js";
import type { SalesListDocument } from "./generated/sales-list.js";
export type ContactPoint = CanonicalPersonRecord["contact_points"][number];
export type Affiliation = CanonicalPersonRecord["affiliations"][number];
export type SalesLead = SalesListDocument["leads"][number];
export type {
  NormalizedCallEvent,
  TranscriptPayload,
  GapPayload,
  StateProposalPayload,
  StateCommitPayload,
  Candidate as StateCandidate,
  Speaker
} from "./generated/call-event.js";
export type { ExpertFeedbackOrCandidateChange } from "./generated/learning-record.js";
export {
  validateCallEvent,
  validateLeadSnapshot,
  validateLearningRecord,
  validatePerson,
  validatePlaybook,
  validateSalesList,
  type ContractValidation
} from "./validators.js";
