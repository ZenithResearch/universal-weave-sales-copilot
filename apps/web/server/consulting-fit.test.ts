import { test } from "node:test";
import assert from "node:assert/strict";
import { consultingFit, orderProspects } from "../src/sales/consulting-fit.ts";
import type { Account } from "../src/sales/model.ts";
import type { ProspectMember } from "../src/sales/prospect-lists.ts";
const a = (id: string, fields: Account["fields"] = {}): Account => ({
  id,
  name: id,
  website: "",
  industry: "",
  location: "",
  relationshipId: "",
  archived: false,
  fields,
});
test("FR-033 consulting fit is explicit, bounded, independent of ERP and unknown is not zero", () => {
  const fields = {
    consultingFitProcess: 5,
    consultingFitAccess: 4,
    consultingFitScope: 4,
    consultingFitValue: 3,
  };
  assert.equal(consultingFit(a("a", fields)), 16);
  assert.equal(
    consultingFit(a("a", { ...fields, researchERP: "Legacy ERP" })),
    16,
  );
  assert.equal(consultingFit(a("a", { ...fields, researchERP: "No ERP" })), 16);
  assert.equal(consultingFit(a("a")), null);
  assert.equal(
    consultingFit(a("a", { ...fields, consultingFitValue: 6 })),
    null,
  );
  assert.equal(
    consultingFit(a("a", { ...fields, consultingFitValue: "3" })),
    null,
  );
  assert.equal(
    consultingFit(
      a("a", Object.fromEntries(Object.keys(fields).map((k) => [k, 0]))),
    ),
    0,
  );
});
test("recommended order retains analyst order but quarantines exclusions; sorting never mutates membership", () => {
  const m = (id: string, status: ProspectMember["status"]): ProspectMember => ({
    accountId: id,
    status,
    reason: "Synthetic",
    nextAction: "Verify",
    evidenceIds: [],
  });
  const members = [
    m("z", "excluded"),
    m("b", "candidate"),
    m("a", "qualified"),
  ];
  const original = structuredClone(members);
  const accounts = new Map([a("z"), a("b"), a("a")].map((x) => [x.id, x]));
  assert.deepEqual(
    orderProspects(members, accounts, "recommended").map((m) => m.accountId),
    ["b", "a", "z"],
  );
  assert.deepEqual(
    orderProspects(members, accounts, "name").map((m) => m.accountId),
    ["a", "b", "z"],
  );
  assert.deepEqual(members, original);
});
