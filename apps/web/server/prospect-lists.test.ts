import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SalesStore,
  RevisionConflict,
  type BatchRecord,
} from "./sales-store.ts";
import { blankWorkspace } from "../src/sales/model.ts";
import { validateSalesWorkspace } from "./sales-validation.ts";

function fixture() {
  const w = blankWorkspace("test-company", "Synthetic company", "CAD");
  w.accounts.push({
    id: "a",
    name: "Synthetic prospect",
    website: "",
    industry: "",
    location: "",
    relationshipId: "",
    archived: false,
    fields: {},
  });
  w.evidence.push({
    id: "e",
    accountId: "a",
    contactId: null,
    opportunityId: null,
    title: "Synthetic source",
    text: "Not real company data",
    url: "https://example.invalid/source",
    checkedAt: "2026-11-26",
    status: "unverified",
  });
  w.documents.push({
    id: "list",
    title: "Synthetic list",
    kind: "plan",
    content: "Research, not buying intent",
    payload: {
      recordType: "prospect-list",
      schema_version: "0.1.0",
      scope: "Synthetic",
      criteria: ["Revenue > C$5M"],
      members: [
        {
          accountId: "a",
          status: "candidate",
          reason: "Unknown",
          nextAction: "Ask",
          evidenceIds: ["e"],
        },
      ],
      sourceUrls: ["https://example.invalid/source"],
      coverage: "Incomplete",
      sourceListingCount: null,
      checkedAt: "2026-11-26",
    },
  });
  return w;
}
test("US-014 prospect lists are reusable documents; account/evidence references and version are checked", () => {
  const w = fixture();
  validateSalesWorkspace(w);
  const p = w.documents[0]!.payload as any;
  p.members[0].accountId = "foreign";
  assert.throws(() => validateSalesWorkspace(w), /list account/);
  p.members[0].accountId = "a";
  p.members.push({ ...p.members[0] });
  assert.throws(() => validateSalesWorkspace(w), /Duplicate/);
  p.members.pop();
  p.members[0].status = "qualified";
  p.members[0].evidenceIds = [];
  assert.throws(() => validateSalesWorkspace(w), /need evidence/);
  p.members[0].evidenceIds = ["missing"];
  assert.throws(() => validateSalesWorkspace(w), /List evidence/);
  p.members[0].evidenceIds = ["e"];
  p.schema_version = "9.0.0";
  assert.throws(() => validateSalesWorkspace(w), /Unsupported/);
});
test("FR-033 batch ingestion is atomic, revision checked, audited and retry-idempotent", () => {
  const s = new SalesStore(":memory:"),
    w = fixture();
  s.import(w);
  const records: BatchRecord[] = [
    {
      collection: "accounts",
      action: "update",
      record: { ...w.accounts[0]!, fields: { researchERPStatus: "Unknown" } },
    },
    {
      collection: "accounts",
      action: "create",
      record: { ...w.accounts[0]!, id: "b", name: "Synthetic second prospect" },
    },
  ];
  const after = s.batch(
    w.business.id,
    records,
    0,
    "import-1",
    "Synthetic import",
  );
  assert.equal(after.revision, 1);
  assert.equal(after.accounts.length, 2);
  assert.deepEqual(after.directory, w.directory);
  assert.deepEqual(after.contacts, w.contacts);
  assert.deepEqual(after.opportunities, w.opportunities);
  const changes = after.activities.at(-1)!.changes as any;
  assert.equal(changes.importKey, "import-1");
  assert.equal(changes.records[0].before.fields.researchERPStatus, undefined);
  assert.deepEqual(
    s.batch(w.business.id, records, 0, "import-1", "Retry"),
    after,
  );
  assert.throws(
    () => s.batch(w.business.id, [records[0]!], 1, "import-1", "Changed"),
    /different content/,
  );
  assert.throws(
    () =>
      s.batch(
        w.business.id,
        [
          {
            ...records[0]!,
            record: { ...w.accounts[0]!, fields: { changed: true } },
          },
        ],
        0,
        "import-2",
        "Stale",
      ),
    RevisionConflict,
  );
  assert.deepEqual(s.read(w.business.id), after);
  s.close();
});
test("EC-048 an invalid batch leaves no partial records or activity; source archives cannot be rewritten", () => {
  const s = new SalesStore(":memory:"),
    w = fixture();
  w.documents.push({
    id: "archive",
    title: "Immutable",
    kind: "archive",
    content: "Original",
    payload: null,
  });
  s.import(w);
  const before = s.read(w.business.id)!;
  assert.throws(() =>
    s.batch(
      w.business.id,
      [
        {
          collection: "accounts",
          action: "create",
          record: { ...w.accounts[0]!, id: "b" },
        },
        {
          collection: "evidence",
          action: "create",
          record: { ...w.evidence[0]!, id: "bad", accountId: "foreign" },
        },
      ],
      0,
      "bad-import",
      "Invalid",
    ),
  );
  assert.deepEqual(s.read(w.business.id), before);
  assert.throws(
    () =>
      s.batch(
        w.business.id,
        [
          {
            collection: "documents",
            action: "update",
            record: { ...w.documents[1]!, content: "Overwrite" },
          },
        ],
        0,
        "archive-overwrite",
        "Invalid",
      ),
    /archives/,
  );
  assert.throws(
    () =>
      s.batch(
        w.business.id,
        [{ collection: "accounts", action: "create", record: w.accounts[0]! }],
        0,
        "duplicate",
        "Invalid",
      ),
    /conflicts/,
  );
  assert.deepEqual(s.read(w.business.id), before);
  s.close();
});
test("lists and batch history survive a complete portable export and restore", () => {
  const s = new SalesStore(":memory:"),
    w = fixture();
  s.import(w);
  const next = s.batch(
    w.business.id,
    [
      {
        collection: "accounts",
        action: "create",
        record: { ...w.accounts[0]!, id: "b" },
      },
    ],
    0,
    "portable-import",
    "Synthetic",
  );
  const restored = new SalesStore(":memory:");
  restored.import(JSON.parse(JSON.stringify(next)));
  assert.deepEqual(restored.read(w.business.id), next);
  restored.close();
  s.close();
});
