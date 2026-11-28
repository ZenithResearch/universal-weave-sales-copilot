import {
  collections,
  evaluateForecast,
  type SalesWorkspace,
  type Expression,
  zenithOntology,
} from "../src/sales/model.ts";
import { validatePerson } from "@sales-copilot/contracts";
import { validateProspectLists } from "../src/sales/prospect-lists.ts";
import { validRecipients } from "../src/sales/email-drafts.ts";
import type { EmailDraftPayload } from "../src/sales/model.ts";
const idPattern = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/;
const safeId = (v: unknown): v is string =>
  typeof v === "string" &&
  idPattern.test(v) &&
  !Object.getOwnPropertyNames(Object.prototype).includes(v);
export function validId(v: unknown): asserts v is string {
  if (!safeId(v))
    throw new Error(
      "Use a stable alphanumeric ID (hyphens and underscores allowed)",
    );
}
const text = (v: unknown) => typeof v === "string" && v.length <= 2000000;
const number = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) && v >= 0;
const nullableNumber = (v: unknown) => v === null || number(v);
const date = (v: unknown) =>
  v === null ||
  (typeof v === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(v) &&
    new Date(v).toISOString().slice(0, 10) === v);
function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message);
}
function unique(items: { id: string }[], label: string) {
  check(
    Array.isArray(items) && items.length <= 10000,
    `Invalid ${label} collection`,
  );
  const ids = new Set<string>();
  for (const x of items) {
    check(x && typeof x === "object", `Invalid ${label} record`);
    validId(x.id);
    check(!ids.has(x.id), `Duplicate ${label} ID: ${x.id}`);
    ids.add(x.id);
  }
  return ids;
}
function fields(v: unknown) {
  check(
    v && typeof v === "object" && !Array.isArray(v),
    "Custom fields must be an object",
  );
  check(
    Object.entries(v).every(
      ([k, v]) =>
        k !== "__proto__" &&
        k !== "constructor" &&
        (v === null ||
          typeof v === "string" ||
          typeof v === "boolean" ||
          (typeof v === "number" && Number.isFinite(v))),
    ),
    "Custom fields must contain scalar values",
  );
}
function json(v: unknown, depth = 0): void {
  check(depth <= 60, "Document nesting exceeds limit");
  if (v === null || typeof v === "string" || typeof v === "boolean") return;
  if (typeof v === "number") {
    check(Number.isFinite(v), "Invalid JSON number");
    return;
  }
  check(v && typeof v === "object", "Invalid JSON payload");
  if (Array.isArray(v)) {
    for (const x of v) json(x, depth + 1);
  } else
    for (const [k, x] of Object.entries(v)) {
      check(k !== "__proto__" && k !== "constructor", "Unsafe object key");
      json(x, depth + 1);
    }
}
function expr(e: Expression, depth = 0): void {
  check(
    e && typeof e === "object" && depth < 40,
    "Invalid forecast expression",
  );
  if ("literal" in e) {
    check(
      Object.keys(e).length === 1 &&
        typeof e.literal === "number" &&
        Number.isFinite(e.literal),
      "Invalid literal",
    );
    return;
  }
  if ("ref" in e) {
    check(Object.keys(e).length === 1 && text(e.ref), "Invalid reference");
    return;
  }
  check(
    Object.keys(e).length === 2 &&
      ["sum", "product", "subtract", "divide", "min", "max"].includes(e.op) &&
      Array.isArray(e.args) &&
      e.args.length > 0 &&
      e.args.length <= 32,
    "Invalid forecast operator",
  );
  if (e.op === "subtract" || e.op === "divide")
    check(
      e.args.length === 2,
      "Subtract and divide take exactly two arguments",
    );
  for (const x of e.args) expr(x, depth + 1);
}
export function validateSalesWorkspace(
  input: unknown,
): asserts input is SalesWorkspace {
  const w = input as SalesWorkspace;
  check(
    w && w.schema_version === "0.3.0" && w.business,
    "Unsupported sales workspace version",
  );
  check(
    Object.keys(w).every((k) =>
      [
        "schema_version",
        "business",
        "revision",
        "settings",
        "activities",
        "directory",
        ...collections,
      ].includes(k),
    ),
    "Unknown root fields would be lost; put extension data in documents or typed fields",
  );
  validId(w.business.id);
  check(
    w.directory &&
      Object.keys(w.directory).length === 3 &&
      ["ontology", "people", "organizations"].every((k) => k in w.directory),
    "A canonical identity directory is required",
  );
  check(
    JSON.stringify(w.directory.ontology) === JSON.stringify(zenithOntology) ||
      (w.directory.ontology &&
        Object.keys(w.directory.ontology).length === 3 &&
        Object.entries(zenithOntology).every(
          ([k, v]) =>
            w.directory.ontology[k as keyof typeof zenithOntology] === v,
        )),
    "Unsupported Zenith ontology pin",
  );
  check(
    Array.isArray(w.directory.people) &&
      w.directory.people.length <= 10000 &&
      w.directory.people.every((p) => validatePerson(p).valid),
    "Person must conform to the existing canonical Person contract",
  );
  const people = new Set(w.directory.people.map((p) => p.person_id));
  check(people.size === w.directory.people.length, "Duplicate Person identity");
  check(
    Array.isArray(w.directory.organizations) &&
      w.directory.organizations.length <= 10000,
    "Invalid Organization directory",
  );
  const organizations = new Set<string>();
  for (const o of w.directory.organizations) {
    check(
      o &&
        Object.keys(o).length === 3 &&
        text(o.organization_id) &&
        o.organization_id.trim() &&
        text(o.display_name) &&
        o.display_name.trim() &&
        Array.isArray(o.external_refs) &&
        o.external_refs.every(
          (r) =>
            r &&
            Object.keys(r).length === 2 &&
            text(r.system) &&
            r.system.trim() &&
            text(r.id) &&
            r.id.trim(),
        ),
      "Invalid Organization projection",
    );
    check(
      !organizations.has(o.organization_id) && !people.has(o.organization_id),
      "Duplicate or conflicting directory identity",
    );
    organizations.add(o.organization_id);
  }
  check(
    text(w.business.name) &&
      w.business.name.trim() &&
      /^[A-Z]{3}$/.test(w.business.currency) &&
      text(w.business.description) &&
      Number.isFinite(Date.parse(w.business.createdAt)),
    "Invalid business profile",
  );
  check(
    Number.isSafeInteger(w.revision) && w.revision >= 0,
    "Invalid revision",
  );
  for (const type of collections) unique(w[type], type);
  const accountIds = new Set(w.accounts.map((a) => a.id)),
    contactIds = new Set(w.contacts.map((a) => a.id)),
    offerIds = new Set(w.offers.map((a) => a.id)),
    campaignIds = new Set(w.campaigns.map((a) => a.id)),
    opportunityIds = new Set(w.opportunities.map((a) => a.id));
  const has = (ids: Set<string>, id: string | null) =>
    id === null || ids.has(id);
  for (const a of w.accounts) {
    check(
      text(a.name) &&
        a.name.trim() &&
        [a.website, a.industry, a.location, a.relationshipId].every(text) &&
        typeof a.archived === "boolean",
      "Invalid account",
    );
    fields(a.fields);
    if (a.entityRef != null)
      check(
        Object.keys(a.entityRef).length === 2 &&
          ((a.entityRef.type === "Person" && people.has(a.entityRef.id)) ||
            (a.entityRef.type === "Organization" &&
              organizations.has(a.entityRef.id))),
        "Account identity must resolve to a local Person or Organization projection",
      );
  }
  for (const c of w.contacts) {
    check(
      has(accountIds, c.accountId) &&
        text(c.name) &&
        c.name.trim() &&
        [c.role, c.email, c.phone, c.source].every(text) &&
        (c.personId === null || text(c.personId)) &&
        ["unknown", "approved", "do-not-contact"].includes(c.contactPolicy),
      "Invalid contact or account reference",
    );
    fields(c.fields);
  }
  for (const c of w.campaigns)
    check(
      text(c.name) &&
        c.name.trim() &&
        text(c.description) &&
        typeof c.active === "boolean",
      "Invalid campaign",
    );
  for (const o of w.offers)
    check(
      text(o.name) &&
        o.name.trim() &&
        text(o.description) &&
        ["fixed", "percentage", "free", "custom"].includes(o.pricing) &&
        nullableNumber(o.price) &&
        nullableNumber(o.deliveryHours) &&
        nullableNumber(o.feeRate) &&
        (o.feeRate === null || o.feeRate <= 1) &&
        (o.pricing !== "free" || o.price === 0),
      "Invalid offer; fee rates are fractions and free offers have zero price",
    );
  check(
    w.settings &&
      Array.isArray(w.settings.stages) &&
      w.settings.stages.length > 0 &&
      w.settings.stages.length <= 100,
    "At least one pipeline stage is required",
  );
  const stageIds = unique(w.settings.stages, "stage");
  for (const s of w.settings.stages)
    check(
      text(s.name) &&
        s.name.trim() &&
        ["open", "won", "lost", "excluded"].includes(s.kind) &&
        nullableNumber(s.probability) &&
        (s.probability === null || s.probability <= 1),
      "Invalid pipeline stage",
    );
  for (const o of w.opportunities) {
    check(
      accountIds.has(o.accountId) &&
        has(campaignIds, o.campaignId) &&
        has(offerIds, o.offerId) &&
        stageIds.has(o.stageId),
      "Opportunity references a missing or out-of-workspace entity",
    );
    check(
      text(o.title) &&
        o.title.trim() &&
        [o.owner, o.nextAction, o.urgency, o.outreachBasis].every(text) &&
        nullableNumber(o.amount) &&
        nullableNumber(o.expectedCustomerValue) &&
        nullableNumber(o.deliveryHours) &&
        date(o.nextDate),
      "Invalid opportunity",
    );
    fields(o.fields);
    check(
      o.scores &&
        typeof o.scores === "object" &&
        !Array.isArray(o.scores) &&
        Object.entries(o.scores).every(
          ([k, v]) => safeId(k) && nullableNumber(v),
        ),
      "Invalid opportunity scores",
    );
  }
  for (const e of w.evidence)
    check(
      has(accountIds, e.accountId) &&
        has(contactIds, e.contactId) &&
        has(opportunityIds, e.opportunityId) &&
        [e.title, e.text, e.url].every(text) &&
        date(e.checkedAt) &&
        ["public", "confirmed", "unverified", "historical"].includes(e.status),
      "Invalid evidence or reference",
    );
  for (const d of w.documents) {
    check(
      text(d.title) &&
        text(d.content) &&
        ["plan", "outreach", "source", "archive", "note"].includes(d.kind),
      "Invalid document",
    );
    json(d.payload);
    if (
      d.payload &&
      typeof d.payload === "object" &&
      !Array.isArray(d.payload) &&
      d.payload.draftType === "email"
    ) {
      const p = d.payload as EmailDraftPayload;
      const keys = [
        "draftType",
        "schema_version",
        "accountId",
        "contactId",
        "opportunityId",
        "sourceDocumentId",
        "to",
        "cc",
        "subject",
        "status",
        "createdAt",
        "updatedAt",
      ];
      check(
        d.kind === "outreach" &&
          p.schema_version === "0.1.0" &&
          Object.keys(p).length === keys.length &&
          keys.every((k) => k in p),
        "Invalid email draft contract",
      );
      check(
        has(accountIds, p.accountId) &&
          has(contactIds, p.contactId) &&
          has(opportunityIds, p.opportunityId) &&
          (p.sourceDocumentId === null ||
            (p.sourceDocumentId !== d.id &&
              w.documents.some((s) => s.id === p.sourceDocumentId))),
        "Email draft references a missing or out-of-workspace record",
      );
      const c = w.contacts.find((c) => c.id === p.contactId),
        o = w.opportunities.find((o) => o.id === p.opportunityId);
      check(
        (!c?.accountId || !p.accountId || c.accountId === p.accountId) &&
          (!o || o.accountId === p.accountId),
        "Email draft links must describe the same account",
      );
      check(
        [p.to, p.cc, p.subject].every(
          (v) => typeof v === "string" && v.length <= 4000 && !/[\r\n]/.test(v),
        ) &&
          validRecipients(p.to) &&
          validRecipients(p.cc),
        "Use comma-separated email addresses and single-line headers",
      );
      check(
        ["draft", "review", "archived"].includes(p.status) &&
          typeof p.createdAt === "string" &&
          typeof p.updatedAt === "string" &&
          Number.isFinite(Date.parse(p.createdAt)) &&
          Number.isFinite(Date.parse(p.updatedAt)) &&
          Date.parse(p.updatedAt) >= Date.parse(p.createdAt),
        "Invalid email draft status or timestamps",
      );
      check(
        p.status !== "review" ||
          (p.to.trim() && p.subject.trim() && d.content.trim()),
        "Add recipient, subject and body before marking ready for review",
      );
    }
  }
  validateProspectLists(w);
  check(
    Array.isArray(w.activities) && w.activities.length <= 10000,
    "Invalid activity history",
  );
  unique(w.activities, "activity");
  for (const a of w.activities) {
    check(
      [a.entityType, a.entityId, a.kind, a.note].every(text) &&
        Number.isFinite(Date.parse(a.occurredAt)),
      "Invalid activity",
    );
    json(a.changes);
  }
  const settings = w.settings;
  unique(settings.scoreProfiles, "score profile");
  for (const p of settings.scoreProfiles) {
    check(
      text(p.name) &&
        Array.isArray(p.offerIds) &&
        p.offerIds.every((id) => offerIds.has(id)) &&
        Array.isArray(p.weights) &&
        p.weights.length > 0 &&
        p.weights.length <= 50,
      "Invalid score profile",
    );
    check(
      new Set(p.weights.map((x) => x.field)).size === p.weights.length &&
        p.weights.every(
          (x) =>
            safeId(x.field) &&
            text(x.label) &&
            number(x.max) &&
            x.max > 0 &&
            number(x.weight),
        ) &&
        p.weights.reduce((s, x) => s + x.weight, 0) > 0,
      "Invalid scoring weights",
    );
    for (const o of w.opportunities)
      if (!p.offerIds.length || p.offerIds.includes(o.offerId ?? ""))
        for (const criterion of p.weights) {
          const v = o.scores[criterion.field];
          check(
            v === undefined || v === null || v <= criterion.max,
            "Score exceeds its configured maximum",
          );
        }
  }
  unique(settings.customFields, "custom field");
  for (const f of settings.customFields) {
    check(
      text(f.label) &&
        ["accounts", "contacts", "opportunities"].includes(f.entity) &&
        ["text", "number", "boolean"].includes(f.type),
      "Invalid custom field",
    );
    for (const entity of w[f.entity]) {
      const v = entity.fields[f.id];
      check(
        v === null ||
          v === undefined ||
          typeof v === (f.type === "text" ? "string" : f.type),
        "Custom field does not match its configured type",
      );
    }
  }
  const f = settings.forecast;
  check(
    f &&
      text(f.name) &&
      Array.isArray(f.variables) &&
      f.variables.length <= 200 &&
      Array.isArray(f.scenarios) &&
      f.scenarios.length <= 20 &&
      Array.isArray(f.metrics) &&
      f.metrics.length <= 100,
    "Invalid forecast definition",
  );
  unique(f.variables, "forecast variable");
  unique(f.scenarios, "scenario");
  unique(f.metrics, "metric");
  check(
    f.defaultScenarioId === undefined ||
      f.defaultScenarioId === null ||
      f.scenarios.some((s) => s.id === f.defaultScenarioId),
    "Default scenario references a missing scenario",
  );
  check(
    f.chartMetricId === undefined ||
      f.chartMetricId === null ||
      f.metrics.some((m) => m.id === f.chartMetricId),
    "Chart references a missing metric",
  );
  for (const v of f.variables)
    check(
      text(v.label) && ["number", "rate", "currency", "hours"].includes(v.kind),
      "Invalid forecast variable",
    );
  for (const s of f.scenarios) {
    check(
      text(s.name) &&
        s.values &&
        typeof s.values === "object" &&
        !Array.isArray(s.values),
      "Invalid scenario",
    );
    check(
      Object.keys(s.values).every((k) => f.variables.some((v) => v.id === k)),
      "Unknown scenario input",
    );
    for (const v of f.variables) {
      const n = s.values[v.id];
      check(
        n === null ||
          n === undefined ||
          (typeof n === "number" &&
            Number.isFinite(n) &&
            (v.kind !== "rate" || (n >= 0 && n <= 1))),
        "Invalid scenario input; rates must be 0–1",
      );
    }
  }
  for (const m of f.metrics) {
    check(
      text(m.label) && ["number", "currency", "hours"].includes(m.kind),
      "Invalid metric",
    );
    expr(m.expression);
  }
  evaluateForecast(w, f.scenarios[0]?.id ?? "");
}
