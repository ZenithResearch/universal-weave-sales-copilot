import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ResearchStore } from "./research-store.ts";
import {
  forecast,
  scores,
  type Company,
  type WorkspaceDocument,
} from "../src/research/model.ts";

// Synthetic fixture only. Actual prospect data stays in ignored data/private/.
function fixture(): WorkspaceDocument {
  const textKeys = [
    "area",
    "segment",
    "type",
    "chamber",
    "person",
    "personStatus",
    "contact",
    "contactSource",
    "evidence",
    "source",
    "refreshed",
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
    ...Object.fromEntries(textKeys.map((k) => [k, "Unknown"])),
    id: "TEST-001",
    company: "Synthetic Lodge",
    primary: "Zendo",
    relationship: "synthetic-lodge",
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
  } as Company;
  const labels = [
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
  const vals = [
    2, 4200, 3200, 0.07, 21, 120, 12, 5, 1, 0.35, 5, 1, 4, 25, 20, 20, 15, 10,
    10,
  ];
  const base = [
    20, 0.75, 0.4, 0.6, 0.4, 12, 0.15, 0.65, 0.6, 0.3, 12, 0.2, 0.65, 0.6, 0.4,
    2, 3000, 6, 0.35, 0.7, 3, 0.7,
  ];
  return {
    schema_version: "0.1.0",
    campaign_id: "victoria-bc",
    name: "Synthetic research",
    as_of: "2026-10-15",
    companies: [c],
    controls: labels.map((label, i) => ({
      label,
      value: vals[i]!,
      meaning: "Hypothesis",
    })),
    scenarios: base.map((n, i) => ({
      label: "Driver " + i,
      values: [n, n, n],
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
            name: "Sources",
            cells: [
              { address: "A1", value: "Original", formula: null },
              { address: "B2", value: 0, formula: "1-1" },
              { address: "C2", value: false, formula: null },
              { address: "D2", value: null, formula: "NA()" },
            ],
          },
        ],
      },
    ],
    plan: "# Synthetic plan",
    outreach: [
      { id: "draft-1", title: "Synthetic draft", content: "Draft only" },
    ],
    corrections: [],
  };
}
test("imports all values, formulas and unknowns; keeps an immutable source snapshot", () => {
  const s = new ResearchStore(":memory:");
  const d = fixture();
  s.importDocument(d);
  const w = s.read()!;
  assert.deepEqual(w.companies, d.companies);
  assert.deepEqual(w.source_workbooks, d.source_workbooks);
  assert.equal(w.companies[0]?.annualRevenue, null);
  assert.equal(w.companies[0]?.value, 0);
  s.updateAccount("TEST-001", {
    stage: "Interested",
    annualRevenue: 0,
    owner: "Test owner",
  });
  assert.equal(s.read()?.companies[0]?.stage, "Interested");
  assert.equal(s.read()?.original_companies?.[0]?.stage, "Researched");
  assert.equal(s.read()?.companies[0]?.annualRevenue, 0);
  assert.equal(s.read()?.events.length, 1);
  assert.throws(() => s.importDocument(d), /already imported/);
  assert.equal(s.read()?.companies[0]?.stage, "Interested");
  s.close();
});
test("preserves empty sheets as source structure", () => {
  const s = new ResearchStore(":memory:"),
    d = fixture();
  d.source_workbooks[0]!.sheets.push({ name: "Empty", cells: [] });
  s.importDocument(d);
  assert.deepEqual(s.read()?.source_workbooks, d.source_workbooks);
  s.close();
});
test("rejects duplicates, bad scores, malformed source data, and unknown edits without partial import", () => {
  const s = new ResearchStore(":memory:");
  const duplicate = fixture();
  duplicate.companies.push(duplicate.companies[0]!);
  assert.throws(() => s.importDocument(duplicate));
  assert.equal(s.read(), null);
  const bad = fixture();
  bad.source_workbooks[0]!.sheets[0]!.cells.push({
    ...bad.source_workbooks[0]!.sheets[0]!.cells[0]!,
  });
  assert.throws(() => s.importDocument(bad));
  assert.equal(s.read(), null);
  s.importDocument(fixture());
  assert.throws(() => s.updateAccount("TEST-001", { revenue: 6 }));
  assert.throws(() => s.updateAccount("TEST-001", { source: "invented" }));
  assert.throws(() => s.updateAccount("missing", { stage: "Interested" }));
  assert.equal(s.read()?.events.length, 0);
  s.close();
});
test("public platform evidence is not API entitlement and free pilots are not paid revenue", () => {
  const d = fixture(),
    c = d.companies[0]!;
  assert.equal(scores(c).commercial, 69);
  assert.equal(scores(c).pilot, 100);
  assert.equal(c.api, "Unknown");
  assert.equal(c.value, 0);
  const f = forecast(d, 1);
  assert.ok(Math.abs(f.total - 6081.768) < 1e-8);
  assert.ok(Math.abs(f.hours - 65.2214) < 1e-8);
  assert.equal(f.cost, null);
  assert.equal(f.afterSoftware, null);
  assert.equal(f.creatorGMV * 0.07, f.juiced);
  c.stage = "Excluded";
  assert.equal(scores(c).commercial, 0);
  assert.equal(scores(c).pilot, 0);
});
test("planning edits validate rates and weights, preserve unknown versus zero, and survive export/restore", () => {
  const s = new ResearchStore(":memory:");
  s.importDocument(fixture());
  const initial = s.read()!;
  const bad = structuredClone(initial.controls);
  bad[13]!.value = 1;
  assert.throws(() => s.updatePlanning({ controls: bad }), /weights/);
  const rates = structuredClone(initial.scenarios);
  rates[1]!.values[1] = 1.2;
  assert.throws(() => s.updatePlanning({ scenarios: rates }), /0–1/);
  const reordered = structuredClone(initial.controls).reverse();
  assert.throws(() => s.updatePlanning({ controls: reordered }), /identities/);
  const costs = initial.costs.map((c) => ({ ...c, quantity: 0, rate: 0 }));
  s.updatePlanning({ costs });
  assert.equal(forecast(s.read()!, 1).cost, 0);
  s.updateAccount("TEST-001", { stage: "Qualified", annualRevenue: null });
  const exported = JSON.parse(JSON.stringify(s.read()));
  const restored = new ResearchStore(":memory:");
  restored.importDocument(exported);
  assert.deepEqual(restored.read()?.companies, s.read()?.companies);
  assert.deepEqual(
    restored.read()?.original_companies,
    s.read()?.original_companies,
  );
  assert.deepEqual(restored.read()?.events, s.read()?.events);
  assert.deepEqual(restored.read()?.costs, costs);
  s.close();
  restored.close();
});
test("SQLite retains account and planning updates across process reopen", () => {
  const folder = mkdtempSync(join(tmpdir(), "sales-research-test-")),
    path = join(folder, "research.sqlite");
  try {
    const a = new ResearchStore(path);
    a.importDocument(fixture());
    a.updateAccount("TEST-001", {
      stage: "Discovery booked",
      nextDate: "2026-10-20",
    });
    a.close();
    const b = new ResearchStore(path);
    assert.equal(b.read()?.companies[0]?.stage, "Discovery booked");
    assert.equal(b.read()?.companies[0]?.nextDate, "2026-10-20");
    b.close();
  } finally {
    rmSync(folder, { recursive: true });
  }
});
