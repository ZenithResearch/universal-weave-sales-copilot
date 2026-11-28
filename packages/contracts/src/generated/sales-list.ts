/* Generated from schemas/. Do not edit directly. */

export interface SalesListDocument {
  schema_version: "0.1.0";
  sales_list_id: string;
  organization_id: string;
  name: string;
  motion: string;
  offer: string;
  source_system: string;
  imported_at: string;
  people: CanonicalPersonRecord[];
  leads: {
    membership_id: string;
    person_id: string;
    lead_id: string;
    status: "new" | "working" | "qualified" | "disqualified" | "converted" | "archived";
    source: string;
    account_id?: string | null;
    account_name?: string | null;
    segment?: string | null;
    assigned_rep_person_id?: string | null;
    priority?: "normal" | "high";
    last_contacted_at?: string | null;
    contact_policy: "unknown" | "allowed" | "restricted" | "prohibited";
    tags?: string[];
  }[];
}
export interface CanonicalPersonRecord {
  schema_version: "0.1.0";
  ontology_ref?: {
    id: "https://zenith-research.ca/ontology";
    version: "0.2.0";
    bundle_digest: "9c9647e9e62f2d6de15fae983b581fee492f3fed49cd129196a71364522e8d5d";
    class: "Person";
  };
  person_id: string;
  organization_id?: string | null;
  display_name: string;
  given_name?: string | null;
  family_name?: string | null;
  external_refs: {
    system: string;
    id: string;
  }[];
  contact_points: {
    type: "email" | "phone" | "linkedin_url" | "other";
    value: string;
    source: string;
    consent_classification:
      "unknown" | "business_contact" | "contractual" | "consented" | "restricted" | "prohibited";
  }[];
  affiliations: {
    organization_id?: string | null;
    organization_name: string;
    role_title?: string | null;
    source: string;
  }[];
  created_at: string;
  updated_at: string;
}
