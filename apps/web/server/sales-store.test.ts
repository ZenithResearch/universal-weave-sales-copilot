import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SalesStore, RevisionConflict } from "./sales-store.ts";
import { validateSalesWorkspace } from "./sales-validation.ts";
import { migrateLegacy } from "./legacy-sales-adapter.ts";
import {
  blankWorkspace,
  evaluateForecast,
  literal,
  op,
  priority,
  ref,
  type Account,
  type Opportunity,
  type SalesWorkspace,
} from "../src/sales/model.ts";
import { forecast } from "../src/research/model.ts";

const account = (id = "account-1"): Account => ({
  id,
  name: "Synthetic Architecture Studio",
  website: "",
  industry: "Architecture",
  location: "Helsinki",
  relationshipId: "",
  archived: false,
  fields: {},
});
const opportunity = (
  accountId = "account-1",
  id = "opportunity-1",
): Opportunity => ({
  id,
  accountId,
  campaignId: null,
  offerId: null,
  title: "Independent new sale",
  stageId: "new",
  amount: null,
  expectedCustomerValue: null,
  deliveryHours: null,
  owner: "",
  nextAction: "Confirm the buyer and problem",
  nextDate: null,
  urgency: "Unconfirmed",
  outreachBasis: "Unknown",
  scores: {},
  fields: {},
});
function populated(id = "business-a"): SalesWorkspace {
  const w = blankWorkspace(id, "Synthetic design practice", "EUR");
  w.accounts.push(account());
  w.opportunities.push(opportunity());
  return w;
}

test("a business starts clean, without a city, sector, named offer, or required campaign", () => {
  const s = new SalesStore(":memory:");
  const w = s.create("Synthetic repair company", "CAD");
  assert.equal(w.schema_version, "0.3.0");
  assert.equal(w.business.currency, "CAD");
  for (const key of [
    "accounts",
    "contacts",
    "campaigns",
    "offers",
    "opportunities",
    "evidence",
    "documents",
  ] as const)
    assert.deepEqual(w[key], []);
  assert.equal(s.list().length, 1);
  assert.ok(evaluateForecast(w, "base").metrics.every((m) => m.value === null));
  s.close();
});
test("accounts, contacts, offers, campaigns and multiple opportunities are independent entities", () => {
  const s = new SalesStore(":memory:"),
    w = populated();
  w.contacts.push({
    id: "person-1",
    accountId: "account-1",
    personId: null,
    name: "Synthetic buyer",
    role: "Owner",
    email: "buyer@example.invalid",
    phone: "",
    contactPolicy: "unknown",
    source: "Synthetic fixture",
    fields: {},
  });
  w.campaigns.push({
    id: "market-a",
    name: "Nordic expansion",
    description: "Independent campaign",
    active: true,
  });
  w.offers.push({
    id: "audit",
    name: "Site audit",
    description: "",
    pricing: "fixed",
    price: 800,
    feeRate: null,
    deliveryHours: 4,
  });
  w.opportunities[0]!.campaignId = "market-a";
  w.opportunities[0]!.offerId = "audit";
  w.opportunities.push({
    ...opportunity("account-1", "opportunity-2"),
    title: "A separate retainer",
  });
  s.import(w);
  assert.equal(s.read(w.business.id)?.accounts.length, 1);
  assert.equal(s.read(w.business.id)?.opportunities.length, 2);
  assert.equal(s.read(w.business.id)?.contacts[0]?.contactPolicy, "unknown");
  s.close();
});
test("workspace scoping permits identical local IDs without leaking or joining another business", () => {
  const s = new SalesStore(":memory:");
  s.import(populated("a"));
  const second = populated("b");
  second.accounts[0]!.name = "Synthetic second business prospect";
  s.import(second);
  s.saveEntity(
    "a",
    "accounts",
    { ...account(), name: "Changed in A" },
    0,
    false,
  );
  assert.equal(
    s.read("b")?.accounts[0]?.name,
    "Synthetic second business prospect",
  );
  assert.equal(s.read("b")?.activities.length, 0);
  s.saveEntity("a", "accounts", account("only-in-a"), 1, true);
  assert.throws(
    () =>
      s.saveEntity(
        "b",
        "opportunities",
        opportunity("only-in-a", "foreign"),
        0,
        true,
      ),
    /out-of-workspace/,
  );
  assert.equal(s.read("b")?.opportunities.length, 1);
  assert.equal(s.read("b")?.revision, 0);
  s.close();
});
test("optimistic revisions prevent stale edits and append the actual before/after values", () => {
  const s = new SalesStore(":memory:");
  s.import(populated());
  const changed = s.saveEntity(
    "business-a",
    "accounts",
    { ...account(), name: "New name" },
    0,
    false,
  );
  assert.equal(changed.revision, 1);
  assert.throws(
    () =>
      s.saveEntity(
        "business-a",
        "accounts",
        { ...account(), name: "Stale overwrite" },
        0,
        false,
      ),
    RevisionConflict,
  );
  assert.equal(s.read("business-a")?.accounts[0]?.name, "New name");
  assert.equal(changed.activities.length, 1);
  assert.equal(
    (changed.activities[0]?.changes as { before: Account }).before.name,
    "Synthetic Architecture Studio",
  );
  assert.throws(() => s.note("business-a", "note", "accounts", "missing", 1));
  s.close();
});
test("imports and malformed references fail atomically; backups round-trip across restart", () => {
  const folder = mkdtempSync(join(tmpdir(), "general-sales-test-")),
    file = join(folder, "sales.sqlite");
  try {
    const s = new SalesStore(file);
    s.import(populated());
    assert.throws(() => s.import(populated()), /already exists/);
    const invalid = populated("invalid");
    invalid.contacts.push({
      id: "bad",
      accountId: "missing",
      personId: null,
      name: "Synthetic",
      role: "",
      email: "",
      phone: "",
      source: "",
      contactPolicy: "unknown",
      fields: {},
    });
    assert.throws(() => s.import(invalid));
    assert.equal(s.read("invalid"), null);
    const exported = JSON.parse(JSON.stringify(s.read("business-a")));
    s.close();
    const reopened = new SalesStore(file);
    assert.deepEqual(reopened.read("business-a"), exported);
    const restore = new SalesStore(":memory:");
    restore.import(exported);
    assert.deepEqual(restore.read("business-a"), exported);
    restore.close();
    reopened.close();
  } finally {
    rmSync(folder, { recursive: true });
  }
});
test("score definitions can vary by business and offer; missing scores are not zero", () => {
  const w = populated(),
    o = w.opportunities[0]!,
    profile = {
      id: "clinic-fit",
      name: "Clinic fit",
      offerIds: [],
      weights: [
        { field: "capacity", label: "Capacity", max: 10, weight: 20 },
        { field: "fit", label: "Fit", max: 8, weight: 80 },
      ],
    };
  assert.equal(priority(o, profile), null);
  o.scores = { capacity: 0, fit: 8 };
  assert.equal(priority(o, profile), 80);
  assert.equal(
    priority(o, { ...profile, offerIds: ["different-offer"] }),
    null,
  );
  w.settings.scoreProfiles = [profile];
  validateSalesWorkspace(w);
  o.scores.fit = 9;
  assert.throws(() => validateSalesWorkspace(w), /maximum/);
});
test("forecast definitions are arbitrary, safely evaluated, and do not turn unknown costs into zero", () => {
  const w = populated();
  w.offers = [
    {
      id: "retainer",
      name: "Retainer",
      description: "",
      pricing: "fixed",
      price: 1000,
      feeRate: null,
      deliveryHours: 2,
    },
  ];
  w.settings.forecast = {
    name: "Custom model",
    variables: [
      { id: "customers", label: "Customers", kind: "number" },
      { id: "cost", label: "Measured costs", kind: "currency" },
    ],
    scenarios: [
      { id: "one", name: "First case", values: { customers: 3, cost: null } },
    ],
    metrics: [
      {
        id: "revenue",
        label: "Value",
        kind: "currency",
        expression: op(
          "product",
          ref("var:customers"),
          ref("offer:retainer:price"),
        ),
      },
      {
        id: "net",
        label: "After costs",
        kind: "currency",
        expression: op("subtract", ref("metric:revenue"), ref("var:cost")),
      },
      {
        id: "zero-divisor",
        label: "Undefined ratio",
        kind: "number",
        expression: op("divide", literal(1), literal(0)),
      },
    ],
  };
  validateSalesWorkspace(w);
  let f = evaluateForecast(w, "one");
  assert.equal(f.metrics[0]?.value, 3000);
  assert.equal(f.metrics[1]?.value, null);
  assert.equal(f.metrics[2]?.value, null);
  assert.equal(f.warnings.length, 1);
  w.settings.forecast.scenarios[0]!.values.cost = 0;
  assert.equal(evaluateForecast(w, "one").metrics[1]?.value, 3000);
  w.offers[0]!.price = 2000;
  assert.equal(evaluateForecast(w, "one").metrics[0]?.value, 6000);
  w.settings.forecast.metrics[0]!.expression = ref("metric:net");
  assert.throws(() => validateSalesWorkspace(w), /cycle/);
  w.settings.forecast.metrics[0]!.expression = ref("var:missing");
  assert.throws(() => validateSalesWorkspace(w), /Unknown forecast reference/);
  w.settings.forecast.metrics[0]!.expression = {
    op: "eval",
    args: [],
  } as never;
  assert.throws(() => validateSalesWorkspace(w), /operator/);
});
test("typed custom fields validate and currencies cannot silently relabel financial values", () => {
  const s = new SalesStore(":memory:"),
    w = populated();
  w.settings.customFields = [
    { id: "locations", label: "Locations", entity: "accounts", type: "number" },
  ];
  w.accounts[0]!.fields.locations = 3;
  s.import(w);
  assert.throws(
    () =>
      s.saveEntity(
        w.business.id,
        "accounts",
        { ...account(), fields: { locations: "three" } },
        0,
        false,
      ),
    /configured type/,
  );
  const priced = s.saveEntity(
    w.business.id,
    "opportunities",
    { ...opportunity(), amount: 100 },
    0,
    false,
  );
  assert.throws(
    () =>
      s.profile(
        w.business.id,
        { ...w.business, currency: "USD" },
        priced.revision,
      ),
    /Currency/,
  );
  assert.equal(s.read(w.business.id)?.business.currency, "EUR");
  s.close();
});
test("referenced stages cannot disappear and no source records are silently replaced", () => {
  const s = new SalesStore(":memory:"),
    w = populated();
  s.import(w);
  const cfg = structuredClone(w.settings);
  cfg.stages = cfg.stages.filter((s) => s.id !== "new");
  assert.throws(() => s.settings(w.business.id, cfg, 0), /missing/);
  assert.throws(
    () => s.saveEntity(w.business.id, "accounts", account(), 0, true),
    /already exists/,
  );
  assert.equal(s.read(w.business.id)?.revision, 0);
  s.close();
});

// Synthetic legacy migration fixture; no private prospect data is committed.
test("placeholder buyer roles and ambiguous groups stay research, not invented contact identities", () => {
  const old = legacyFixture();
  old.companies[0]!.person = "Owner / marketing lead to identify";
  const w = migrateLegacy(old);
  assert.equal(w.contacts.length, 0);
  assert.equal(
    w.accounts[0]?.fields.person,
    "Owner / marketing lead to identify",
  );
  assert.equal(w.accounts[0]?.website, "");
});
test("unknown root fields and reserved dictionary keys are rejected instead of silently losing data", () => {
  const w = populated();
  assert.throws(
    () => validateSalesWorkspace({ ...w, unmodeledData: "preserve me" }),
    /Unknown root fields/,
  );
  w.settings.forecast.variables[0]!.id = "toString";
  assert.throws(() => validateSalesWorkspace(w));
});
function legacyFixture() {
  const controls = [
    "Scenario selector",
    "Foundation price",
    "Founding pilot price",
    "Juiced fee",
    "Foundation delivery hours",
    "Available delivery hours in 90 days",
    "Workshop preparation and follow-up hours",
    "Complimentary onboarding seats",
    "Complimentary onboarding hours each",
    "Direct prospecting hours per business",
    "Zendo delivery hours per pilot",
    "Juiced delivery hours per activation",
    "Foundation minimum customer value multiple",
    "Paid score revenue weight",
    "Paid score urgency weight",
    "Paid score technical weight",
    "Paid score buyer access weight",
    "Paid score evidence weight",
    "Paid score offer fit weight",
  ];
  const values = [
      2, 4200, 3200, 0.07, 21, 120, 12, 5, 1, 0.35, 5, 1, 4, 25, 20, 20, 15, 10,
      10,
    ],
    base = [
      20, 0.75, 0.4, 0.6, 0.4, 12, 0.15, 0.65, 0.6, 0.3, 12, 0.2, 0.65, 0.6,
      0.4, 2, 3000, 6, 0.35, 0.7, 3, 0.7,
    ];
  const strings = [
    "area",
    "segment",
    "type",
    "chamber",
    "personStatus",
    "contact",
    "contactSource",
    "evidence",
    "source",
    "evidenceStatus",
    "platform",
    "platformStatus",
    "platformEvidence",
    "platformSource",
    "api",
    "secondary",
    "geography",
    "trigger",
    "action",
    "xStatus",
    "xSource",
    "valueMeaning",
    "buyerUrgency",
    "owner",
    "permission",
  ];
  const c = {
    ...Object.fromEntries(strings.map((k) => [k, "Unknown"])),
    id: "BC-001",
    company: "Synthetic legacy host",
    person: "Synthetic Buyer",
    refreshed: "2026-10-15",
    primary: "Zendo",
    relationship: "synthetic",
    currency: "USD",
    revenue: 2,
    urgency: 1,
    tech: 5,
    reach: 5,
    evidenceScore: 5,
    fit: 5,
    active: true,
    value: 0,
    annualRevenue: null,
    expectedCustomerValue: null,
    estimatedHours: null,
    nextDate: null,
    stage: "Researched",
  };
  return {
    schema_version: "0.1.0",
    campaign_id: "victoria-bc",
    name: "Synthetic migration",
    as_of: "2026-10-15",
    companies: [c],
    original_companies: [structuredClone(c)],
    controls: controls.map((label, i) => ({
      label,
      value: values[i],
      meaning: "Hypothesis",
    })),
    scenarios: base.map((v, i) => ({
      label: "Driver " + i,
      values: [v, v, v],
    })),
    costs: Array.from({ length: 5 }, (_, i) => ({
      label: "Cost " + i,
      quantity: null,
      rate: null,
      unit: "unit",
    })),
    source_workbooks: [
      {
        name: "synthetic.xlsx",
        sha256: "a".repeat(64),
        sheets: [
          {
            name: "Source",
            cells: [{ address: "A1", value: 0, formula: "1-1" }],
          },
        ],
      },
    ],
    plan: "Synthetic plan",
    outreach: [{ id: "draft-1", title: "Draft", content: "Not sent" }],
    corrections: [],
    events: [],
  };
}
test("legacy migration is lossless, idempotently marked, and has native forecast parity", () => {
  const old = legacyFixture(),
    w = migrateLegacy(old),
    s = new SalesStore(":memory:");
  assert.deepEqual(w.documents.find((d) => d.kind === "archive")?.payload, old);
  assert.deepEqual(
    w.documents.find((d) => d.kind === "source")?.payload,
    old.source_workbooks[0],
  );
  assert.equal(w.accounts[0]?.fields.annualRevenue, null);
  assert.equal(w.opportunities[0]?.amount, 0);
  assert.equal(w.contacts[0]?.contactPolicy, "unknown");
  const expected = forecast(old as never, 1),
    metrics = evaluateForecast(w, "base").metrics;
  assert.ok(
    Math.abs(metrics.find((m) => m.id === "total")!.value! - expected.total) <
      1e-8,
  );
  assert.ok(
    Math.abs(metrics.find((m) => m.id === "hours")!.value! - expected.hours) <
      1e-8,
  );
  assert.equal(metrics.find((m) => m.id === "measured-costs")?.value, null);
  s.import(w, "migration-test");
  assert.equal(s.migrated("migration-test"), w.business.id);
  assert.throws(() => s.import(w, "migration-test"));
  assert.equal(s.list().length, 1);
  s.close();
});
