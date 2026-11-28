/* Generated from schemas/. Do not edit directly. */

/**
 * This interface was referenced by `PerCallLeadSnapshot`'s JSON-Schema
 * via the `definition` "primitive".
 */
export type Primitive = string | number | boolean | null | (string | number | boolean | null)[];

export interface PerCallLeadSnapshot {
  schema_version: "0.1.0";
  snapshot_id: string;
  organization_id: string;
  person_id?: string;
  lead_id: string;
  external_refs?: {
    system: string;
    id: string;
  }[];
  captured_at: string;
  fields: {
    [k: string]: FieldValue;
  };
}
/**
 * This interface was referenced by `PerCallLeadSnapshot`'s JSON-Schema
 * via the `definition` "field_value".
 */
export interface FieldValue {
  value: Primitive;
  value_type: "string" | "number" | "boolean" | "date" | "enum" | "string_list";
  source: string;
  source_field?: string | null;
  retrieved_at: string;
  fresh_until?: string | null;
  status: "current" | "stale" | "conflicting" | "missing";
  consent_classification:
    "business_contact" | "contractual" | "consented" | "restricted" | "prohibited";
  untrusted_text?: boolean;
}
