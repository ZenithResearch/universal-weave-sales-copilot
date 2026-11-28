import Ajv2020, { type ErrorObject, type ValidateFunction } from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import callEventSchema from "../../../schemas/call-event.schema.json" with { type: "json" };
import leadSnapshotSchema from "../../../schemas/lead-snapshot.schema.json" with { type: "json" };
import learningRecordSchema from "../../../schemas/learning-record.schema.json" with { type: "json" };
import personSchema from "../../../schemas/person.schema.json" with { type: "json" };
import playbookSchema from "../../../schemas/playbook.schema.json" with { type: "json" };
import salesListSchema from "../../../schemas/sales-list.schema.json" with { type: "json" };
import type { NormalizedCallEvent } from "./generated/call-event.js";
import type { PerCallLeadSnapshot } from "./generated/lead-snapshot.js";
import type { ExpertFeedbackOrCandidateChange } from "./generated/learning-record.js";
import type { CanonicalPersonRecord } from "./generated/person.js";
import type { PortablePlaybookVersion } from "./generated/playbook.js";
import type { SalesListDocument } from "./generated/sales-list.js";

export type ContractValidation<T> =
  | { valid: true; value: T }
  | { valid: false; errors: readonly ErrorObject[] };

const ajv = new Ajv2020({ allErrors: true, allowUnionTypes: true, strict: true });
addFormats(ajv);

const playbookValidator = ajv.compile(playbookSchema);
const personValidator = ajv.compile(personSchema);
const salesListValidator = ajv.compile(salesListSchema);
const leadSnapshotValidator = ajv.compile(leadSnapshotSchema);
const callEventValidator = ajv.compile(callEventSchema);
const learningRecordValidator = ajv.compile(learningRecordSchema);

function runValidation<T>(validator: ValidateFunction, value: unknown): ContractValidation<T> {
  if (validator(value)) {
    return { valid: true, value: value as T };
  }

  return { valid: false, errors: validator.errors ?? [] };
}

export const validatePlaybook = (value: unknown): ContractValidation<PortablePlaybookVersion> =>
  runValidation(playbookValidator, value);

export const validateLeadSnapshot = (value: unknown): ContractValidation<PerCallLeadSnapshot> =>
  runValidation(leadSnapshotValidator, value);

export const validatePerson = (value: unknown): ContractValidation<CanonicalPersonRecord> =>
  runValidation(personValidator, value);

export const validateSalesList = (value: unknown): ContractValidation<SalesListDocument> =>
  runValidation(salesListValidator, value);

export const validateCallEvent = (value: unknown): ContractValidation<NormalizedCallEvent> =>
  runValidation(callEventValidator, value);

export const validateLearningRecord = (
  value: unknown
): ContractValidation<ExpertFeedbackOrCandidateChange> => runValidation(learningRecordValidator, value);
