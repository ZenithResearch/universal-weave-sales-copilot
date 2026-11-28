/* Generated from schemas/. Do not edit directly. */

/**
 * This interface was referenced by `PortablePlaybookVersion`'s JSON-Schema
 * via the `definition` "id".
 */
export type Id = string;
/**
 * This interface was referenced by `PortablePlaybookVersion`'s JSON-Schema
 * via the `definition` "nullable_rule".
 */
export type NullableRule = null | Rule;
/**
 * This interface was referenced by `PortablePlaybookVersion`'s JSON-Schema
 * via the `definition` "rule".
 */
export type Rule =
  | {
      /**
       * @minItems 1
       */
      all: [Rule, ...Rule[]];
    }
  | {
      /**
       * @minItems 1
       */
      any: [Rule, ...Rule[]];
    }
  | {
      not: Rule;
    }
  | {
      field: string;
      operator: "exists" | "eq" | "neq" | "in" | "gt" | "gte" | "lt" | "lte";
      value?: Value;
    };
/**
 * This interface was referenced by `PortablePlaybookVersion`'s JSON-Schema
 * via the `definition` "value".
 */
export type Value = string | number | boolean | null | (string | number | boolean | null)[];

export interface PortablePlaybookVersion {
  schema_version: "0.1.0";
  playbook_id: Id;
  version: number;
  status: "draft" | "published" | "archived";
  published_at?: string | null;
  identity: {
    name: string;
    market?: string | null;
    motion: string;
    offer: string;
    description?: string | null;
  };
  /**
   * @minItems 1
   */
  roots: [Id, ...Id[]];
  /**
   * @minItems 1
   */
  nodes: [Node, ...Node[]];
  edges: Edge[];
  approved_sources?: ApprovedSource[];
  metadata?: {
    [k: string]: unknown;
  };
}
/**
 * This interface was referenced by `PortablePlaybookVersion`'s JSON-Schema
 * via the `definition` "node".
 */
export interface Node {
  id: Id;
  kind:
    | "opening"
    | "discovery"
    | "qualification"
    | "pitch"
    | "objection"
    | "proof"
    | "disclosure"
    | "close"
    | "follow_up"
    | "voicemail"
    | "custom";
  label: string;
  guidance: string;
  language_variants?: string[];
  detection_cues?: DetectionCues;
  detection_rule?: NullableRule;
  eligibility_rule?: NullableRule;
  mandatory?: {
    required: boolean;
    before_node_ids?: Id[];
  };
  outcome_tags?: string[];
  experiment_key?: string | null;
  approved_source_ids?: Id[];
  archived?: boolean;
}
/**
 * This interface was referenced by `PortablePlaybookVersion`'s JSON-Schema
 * via the `definition` "detection_cues".
 */
export interface DetectionCues {
  speaker?: "any" | "agent" | "prospect" | "other" | "unknown";
  any_phrases?: string[];
  all_phrases?: string[];
  none_phrases?: string[];
  minimum_matches?: number;
}
/**
 * This interface was referenced by `PortablePlaybookVersion`'s JSON-Schema
 * via the `definition` "edge".
 */
export interface Edge {
  source: Id;
  target: Id;
  priority: number;
  label?: string | null;
  eligibility_rule?: NullableRule;
}
/**
 * This interface was referenced by `PortablePlaybookVersion`'s JSON-Schema
 * via the `definition` "approved_source".
 */
export interface ApprovedSource {
  id: Id;
  title: string;
  uri?: string | null;
  content_hash: string;
}
