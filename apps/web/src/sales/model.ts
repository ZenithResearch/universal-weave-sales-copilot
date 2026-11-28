export type Scalar = string | number | boolean | null;
export type Json = Scalar | Json[] | { [key: string]: Json };
export type Fields = Record<string, Scalar>;
// Reuse the existing Rolodex/Sales Person contract; never mint a second Person shape.
export type { CanonicalPersonRecord } from "../../../../packages/contracts/src/generated/person.ts";
import type { CanonicalPersonRecord } from "../../../../packages/contracts/src/generated/person.ts";
export const zenithOntology = {
  id: "https://zenith-research.ca/ontology",
  version: "0.8.0",
  bundle_digest:
    "756fe78e49cd2e84baa100d61b0d448efdcd6ea6ce58244bf44021940d413006",
} as const;
export type EntityReference = { type: "Person" | "Organization"; id: string };
// Local projection of zn:Organization, not a new canonical directory storage schema.
export type OrganizationRecord = {
  organization_id: string;
  display_name: string;
  external_refs: { system: string; id: string }[];
};
export type Directory = {
  ontology: typeof zenithOntology;
  people: CanonicalPersonRecord[];
  organizations: OrganizationRecord[];
};
export type IdentityUpdate = {
  person?: CanonicalPersonRecord;
  organization?: OrganizationRecord;
};
export const emptyDirectory = (): Directory => ({
  ontology: { ...zenithOntology },
  people: [],
  organizations: [],
});
export type Account = {
  id: string;
  name: string;
  website: string;
  industry: string;
  location: string;
  relationshipId: string;
  archived: boolean;
  fields: Fields;
  entityRef?: EntityReference | null;
};
export type Contact = {
  id: string;
  accountId: string | null;
  personId: string | null;
  name: string;
  role: string;
  email: string;
  phone: string;
  contactPolicy: "unknown" | "approved" | "do-not-contact";
  source: string;
  fields: Fields;
};
export type Campaign = {
  id: string;
  name: string;
  description: string;
  active: boolean;
};
export type Offer = {
  id: string;
  name: string;
  description: string;
  pricing: "fixed" | "percentage" | "free" | "custom";
  price: number | null;
  feeRate: number | null;
  deliveryHours: number | null;
};
export type Opportunity = {
  id: string;
  accountId: string;
  campaignId: string | null;
  offerId: string | null;
  title: string;
  stageId: string;
  amount: number | null;
  expectedCustomerValue: number | null;
  deliveryHours: number | null;
  owner: string;
  nextAction: string;
  nextDate: string | null;
  urgency: string;
  outreachBasis: string;
  scores: Record<string, number | null>;
  fields: Fields;
};
export type Evidence = {
  id: string;
  accountId: string | null;
  contactId: string | null;
  opportunityId: string | null;
  title: string;
  text: string;
  url: string;
  checkedAt: string | null;
  status: "public" | "confirmed" | "unverified" | "historical";
};
export type Document = {
  id: string;
  title: string;
  kind: "plan" | "outreach" | "source" | "archive" | "note";
  content: string;
  payload: Json;
};
// Application-owned draft metadata on the existing Document contract. Body = content.
// Person identity remains on Contact.personId; recipient text is a reviewed snapshot.
export type EmailDraftPayload = {
  draftType: "email";
  schema_version: "0.1.0";
  accountId: string | null;
  contactId: string | null;
  opportunityId: string | null;
  sourceDocumentId: string | null;
  to: string;
  cc: string;
  subject: string;
  status: "draft" | "review" | "archived";
  createdAt: string;
  updatedAt: string;
};
export type EmailDraft = Omit<Document, "kind" | "payload"> & {
  kind: "outreach";
  payload: EmailDraftPayload;
};
export function isEmailDraft(d: Document): d is EmailDraft {
  return (
    d.kind === "outreach" &&
    d.payload !== null &&
    typeof d.payload === "object" &&
    !Array.isArray(d.payload) &&
    d.payload.draftType === "email" &&
    d.payload.schema_version === "0.1.0"
  );
}
export type Activity = {
  id: string;
  occurredAt: string;
  entityType: string;
  entityId: string;
  kind: string;
  note: string;
  changes: Json;
};
export type Stage = {
  id: string;
  name: string;
  kind: "open" | "won" | "lost" | "excluded";
  probability: number | null;
};
export type ScoreProfile = {
  id: string;
  name: string;
  offerIds: string[];
  weights: { field: string; label: string; max: number; weight: number }[];
};
export type Expression =
  | { literal: number }
  | { ref: string }
  | {
      op: "sum" | "product" | "subtract" | "divide" | "min" | "max";
      args: Expression[];
    };
export type ForecastDefinition = {
  name: string;
  defaultScenarioId?: string | null;
  chartMetricId?: string | null;
  variables: {
    id: string;
    label: string;
    kind: "number" | "rate" | "currency" | "hours";
  }[];
  scenarios: {
    id: string;
    name: string;
    values: Record<string, number | null>;
  }[];
  metrics: {
    id: string;
    label: string;
    kind: "number" | "currency" | "hours";
    expression: Expression;
  }[];
};
export type Settings = {
  stages: Stage[];
  scoreProfiles: ScoreProfile[];
  customFields: {
    id: string;
    label: string;
    entity: "accounts" | "contacts" | "opportunities";
    type: "text" | "number" | "boolean";
  }[];
  forecast: ForecastDefinition;
};
export type SalesWorkspace = {
  schema_version: "0.3.0";
  directory: Directory;
  business: {
    id: string;
    name: string;
    currency: string;
    description: string;
    createdAt: string;
  };
  revision: number;
  accounts: Account[];
  contacts: Contact[];
  campaigns: Campaign[];
  offers: Offer[];
  opportunities: Opportunity[];
  evidence: Evidence[];
  documents: Document[];
  activities: Activity[];
  settings: Settings;
};
export const collections = [
  "accounts",
  "contacts",
  "campaigns",
  "offers",
  "opportunities",
  "evidence",
  "documents",
] as const;
export type Collection = (typeof collections)[number];
export type SalesRecord = SalesWorkspace[Collection][number];
export const money = (value: number, currency: string) =>
  new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
export function priority(
  opportunity: Opportunity,
  profile: ScoreProfile,
): number | null {
  if (
    profile.offerIds.length &&
    !profile.offerIds.includes(opportunity.offerId ?? "")
  )
    return null;
  const weights = profile.weights.filter((w) => w.weight > 0);
  if (
    !weights.length ||
    weights.some(
      (w) =>
        opportunity.scores[w.field] === null ||
        opportunity.scores[w.field] === undefined,
    )
  )
    return null;
  return (
    (weights.reduce(
      (s, w) => s + ((opportunity.scores[w.field] ?? 0) / w.max) * w.weight,
      0,
    ) /
      weights.reduce((s, w) => s + w.weight, 0)) *
    100
  );
}
export function evaluateForecast(w: SalesWorkspace, scenarioId: string) {
  const scenario = w.settings.forecast.scenarios.find(
    (s) => s.id === scenarioId,
  );
  const values = new Map<string, number | null>(),
    warnings: string[] = [];
  for (const v of w.settings.forecast.variables)
    values.set("var:" + v.id, scenario?.values[v.id] ?? null);
  for (const o of w.offers)
    for (const field of ["price", "feeRate", "deliveryHours"] as const)
      values.set(`offer:${o.id}:${field}`, o[field]);
  const metrics = new Map(w.settings.forecast.metrics.map((m) => [m.id, m])),
    visiting = new Set<string>();
  function reference(ref: string): number | null {
    if (values.has(ref)) return values.get(ref)!;
    if (!ref.startsWith("metric:") || !metrics.has(ref.slice(7)))
      throw new Error("Unknown forecast reference: " + ref);
    if (visiting.has(ref)) throw new Error("Forecast contains a cycle: " + ref);
    visiting.add(ref);
    const result = expression(metrics.get(ref.slice(7))!.expression, 0);
    visiting.delete(ref);
    values.set(ref, result);
    return result;
  }
  function expression(e: Expression, depth: number): number | null {
    if (depth > 40) throw new Error("Forecast expression is too deep");
    if ("literal" in e) return e.literal;
    if ("ref" in e) return reference(e.ref);
    const args = e.args.map((a) => expression(a, depth + 1));
    if (args.some((a) => a === null)) return null;
    const n = args as number[];
    let result: number;
    switch (e.op) {
      case "sum":
        result = n.reduce((s, a) => s + a, 0);
        break;
      case "product":
        result = n.reduce((s, a) => s * a, 1);
        break;
      case "min":
        result = Math.min(...n);
        break;
      case "max":
        result = Math.max(...n);
        break;
      case "subtract":
        result = n[0]! - n[1]!;
        break;
      case "divide":
        if (n[1] === 0) {
          warnings.push("Division by zero; result left unknown.");
          return null;
        }
        result = n[0]! / n[1]!;
        break;
    }
    if (!Number.isFinite(result)) {
      warnings.push("Non-finite result left unknown.");
      return null;
    }
    return result;
  }
  return {
    metrics: w.settings.forecast.metrics.map((m) => ({
      ...m,
      value: reference("metric:" + m.id),
    })),
    warnings: [...new Set(warnings)],
  };
}
export const ref = (name: string): Expression => ({ ref: name });
export const op = (
  operator: Extract<Expression, { op: string }>["op"],
  ...args: Expression[]
): Expression => ({ op: operator, args });
export const literal = (n: number): Expression => ({ literal: n });
export function starterSettings(): Settings {
  return {
    stages: [
      { id: "new", name: "New", kind: "open", probability: null },
      { id: "qualified", name: "Qualified", kind: "open", probability: null },
      { id: "proposal", name: "Proposal", kind: "open", probability: null },
      { id: "won", name: "Won", kind: "won", probability: 1 },
      { id: "lost", name: "Lost", kind: "lost", probability: 0 },
    ],
    scoreProfiles: [
      {
        id: "priority",
        name: "Sales priority",
        offerIds: [],
        weights: [
          { field: "fit", label: "Offer fit", max: 5, weight: 34 },
          { field: "urgency", label: "Buyer urgency", max: 5, weight: 33 },
          { field: "access", label: "Buyer access", max: 5, weight: 33 },
        ],
      },
    ],
    customFields: [],
    forecast: {
      name: "Sales planning",
      defaultScenarioId: "base",
      chartMetricId: "value",
      variables: [
        { id: "prospects", label: "Businesses approached", kind: "number" },
        { id: "reply", label: "Positive reply rate", kind: "rate" },
        { id: "meeting", label: "Meeting / positive reply", kind: "rate" },
        { id: "close", label: "Close / meeting", kind: "rate" },
        { id: "deal", label: "Average sales value", kind: "currency" },
        {
          id: "hours",
          label: "Total delivery and acquisition hours",
          kind: "hours",
        },
        { id: "cost", label: "Measured operating costs", kind: "currency" },
      ],
      scenarios: ["downside", "base", "strong"].map((id) => ({
        id,
        name: id[0]!.toUpperCase() + id.slice(1),
        values: {
          prospects: null,
          reply: null,
          meeting: null,
          close: null,
          deal: null,
          hours: null,
          cost: null,
        },
      })),
      metrics: [
        {
          id: "sales",
          label: "Expected sales",
          kind: "number",
          expression: op(
            "product",
            ref("var:prospects"),
            ref("var:reply"),
            ref("var:meeting"),
            ref("var:close"),
          ),
        },
        {
          id: "value",
          label: "Modeled sales value",
          kind: "currency",
          expression: op("product", ref("metric:sales"), ref("var:deal")),
        },
        {
          id: "per-hour",
          label: "Sales value per hour",
          kind: "currency",
          expression: op("divide", ref("metric:value"), ref("var:hours")),
        },
        {
          id: "after-costs",
          label: "After measured costs",
          kind: "currency",
          expression: op("subtract", ref("metric:value"), ref("var:cost")),
        },
      ],
    },
  };
}
export function blankWorkspace(
  id: string,
  name: string,
  currency: string,
): SalesWorkspace {
  return {
    schema_version: "0.3.0",
    directory: emptyDirectory(),
    business: {
      id,
      name,
      currency,
      description: "",
      createdAt: new Date().toISOString(),
    },
    revision: 0,
    accounts: [],
    contacts: [],
    campaigns: [],
    offers: [],
    opportunities: [],
    evidence: [],
    documents: [],
    activities: [],
    settings: starterSettings(),
  };
}
