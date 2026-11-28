import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Ajv from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { blankWorkspace } from "../../../apps/web/src/sales/model.ts";
import { newEmailDraft } from "../../../apps/web/src/sales/email-drafts.ts";
const ajv = new Ajv({ strict: true, allowUnionTypes: true });
addFormats(ajv);
ajv.addSchema(
  JSON.parse(
    readFileSync(
      new URL("../../../schemas/person.schema.json", import.meta.url),
      "utf8",
    ),
  ),
);
const schema = JSON.parse(
  readFileSync(
    new URL("../../../schemas/sales-workspace.schema.json", import.meta.url),
    "utf8",
  ),
);
const validate = ajv.compile(schema);
const oldSchema = JSON.parse(
  readFileSync(
    new URL(
      "../../../schemas/sales-workspace.v0.2.schema.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
const validateOld = ajv.compile(oldSchema);
test("prospect-list extension retains older documents and rejects unsupported assessments", () => {
  const w = blankWorkspace("example", "Example", "CAD");
  w.documents.push({
    id: "list",
    title: "List",
    kind: "plan",
    content: "Synthetic",
    payload: {
      recordType: "prospect-list",
      schema_version: "0.1.0",
      scope: "Synthetic",
      criteria: [],
      members: [
        {
          accountId: "synthetic",
          status: "candidate",
          reason: "Unknown",
          nextAction: "Verify",
          evidenceIds: [],
        },
      ],
      sourceUrls: [],
      coverage: "Incomplete",
      sourceListingCount: null,
      checkedAt: "2026-11-26",
    },
  });
  assert.equal(validate(w), true, JSON.stringify(validate.errors));
  w.documents[0].payload.members[0].status = "guaranteed";
  assert.equal(validate(w), false);
  w.documents[0].payload.members[0].status = "candidate";
  w.documents[0].payload.schema_version = "9.0.0";
  assert.equal(validate(w), false);
});
test("email draft extension is portable and existing outreach documents remain valid", () => {
  const w = blankWorkspace("example", "Example", "USD");
  w.documents.push(
    {
      id: "reference",
      title: "Reference",
      kind: "outreach",
      content: "Original text",
      payload: null,
    },
    newEmailDraft("email"),
  );
  assert.equal(validate(w), true, JSON.stringify(validate.errors));
  w.documents[1].payload.status = "sent";
  assert.equal(validate(w), false);
});
test("the frozen 0.2 export contract remains available to older consumers", () => {
  const { directory, ...w } = blankWorkspace(
    "synthetic-business",
    "Synthetic business",
    "USD",
  );
  const old = { ...w, schema_version: "0.2.0" };
  assert.equal(validateOld(old), true, JSON.stringify(validateOld.errors));
  assert.equal(validate(old), false);
});
test("generic business exports conform to the ontology-aligned portable 0.3 contract", () => {
  const w = blankWorkspace(
    "synthetic-business",
    "Synthetic independent business",
    "CAD",
  );
  assert.equal(validate(w), true, JSON.stringify(validate.errors));
  w.business.currency = "not a currency";
  assert.equal(validate(w), false);
});
test("the portable contract rejects executable forecast operators", () => {
  const w = blankWorkspace(
    "synthetic-business",
    "Synthetic independent business",
    "EUR",
  );
  w.settings.forecast.metrics[0].expression = { op: "eval", args: [] };
  assert.equal(validate(w), false);
});
