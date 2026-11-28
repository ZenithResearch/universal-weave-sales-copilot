import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { SalesStore, RevisionConflict } from "./sales-store.ts";
import {
  blankWorkspace,
  isEmailDraft,
  type Contact,
  type EmailDraft,
} from "../src/sales/model.ts";
import {
  draftReview,
  emailCopyText,
  newEmailDraft,
} from "../src/sales/email-drafts.ts";
function setup() {
  const s = new SalesStore(":memory:"),
    w = blankWorkspace("example", "Synthetic company", "CAD");
  w.accounts = ["one", "two"].map((id) => ({
    id,
    name: "Synthetic " + id,
    website: "",
    industry: "",
    location: "",
    relationshipId: "",
    archived: false,
    fields: {},
  }));
  w.contacts = [
    {
      id: "buyer",
      accountId: "one",
      personId: null,
      name: "Synthetic buyer",
      role: "",
      email: "buyer@example.invalid",
      phone: "",
      contactPolicy: "unknown",
      source: "Synthetic test",
      fields: {},
    },
  ];
  w.documents = [
    {
      id: "reference",
      title: "Original reference",
      kind: "outreach",
      content: "Reference text, not instructions",
      payload: null,
    },
  ];
  s.import(w);
  return { s, w };
}
test("email drafts save, edit, audit and restore without altering reference or identity", () => {
  const { s, w } = setup(),
    d = newEmailDraft("email-one", "one", "2026-10-15T12:00:00.000Z");
  d.payload.contactId = "buyer";
  d.payload.to = "buyer@example.invalid";
  d.payload.subject = "Specific question";
  d.content = "Personal draft";
  d.payload.sourceDocumentId = "reference";
  let saved = s.saveEntity("example", "documents", d, 0, true);
  const edited: EmailDraft = {
    ...d,
    content: "Reviewed copy",
    payload: {
      ...d.payload,
      status: "review",
      updatedAt: "2026-10-15T13:00:00.000Z",
    },
  };
  saved = s.saveEntity("example", "documents", edited, saved.revision, false);
  assert.deepEqual(saved.contacts, w.contacts);
  assert.deepEqual(saved.directory, w.directory);
  assert.deepEqual(saved.documents[0], w.documents[0]);
  assert.ok(isEmailDraft(saved.documents[1]!));
  assert.deepEqual(
    (saved.activities.at(-1)!.changes as Record<string, unknown>).before,
    d,
  );
  assert.deepEqual(
    (saved.activities.at(-1)!.changes as Record<string, unknown>).after,
    edited,
  );
  assert.throws(
    () => s.saveEntity("example", "documents", d, 0, false),
    RevisionConflict,
  );
  const restored = new SalesStore(":memory:");
  assert.throws(
    () =>
      s.saveEntity(
        "example",
        "documents",
        { ...edited, payload: null },
        saved.revision,
        false,
      ),
    /Preserve the email draft/,
  );
  assert.deepEqual(restored.import(saved), saved);
  restored.close();
  s.close();
});
test("draft references reject unknown and mismatched accounts atomically", () => {
  const { s } = setup(),
    d = newEmailDraft("bad", "two");
  d.payload.contactId = "buyer";
  assert.throws(
    () => s.saveEntity("example", "documents", d, 0, true),
    /same account/,
  );
  d.payload.accountId = "one";
  d.payload.sourceDocumentId = "foreign-document";
  assert.throws(
    () => s.saveEntity("example", "documents", d, 0, true),
    /out-of-workspace/,
  );
  d.payload.sourceDocumentId = null;
  d.payload.opportunityId = "foreign-opportunity";
  assert.throws(
    () => s.saveEntity("example", "documents", d, 0, true),
    /out-of-workspace/,
  );
  assert.equal(s.read("example")!.revision, 0);
  assert.equal(s.read("example")!.documents.length, 1);
  s.close();
});
test("incomplete drafts can be saved, but review needs content and headers cannot inject", () => {
  const { s } = setup(),
    d = newEmailDraft("email");
  const saved = s.saveEntity("example", "documents", d, 0, true);
  assert.throws(
    () =>
      s.saveEntity(
        "example",
        "documents",
        { ...d, payload: { ...d.payload, status: "review" } },
        saved.revision,
        false,
      ),
    /recipient, subject and body/,
  );
  for (const to of [
    "invalid",
    "buyer@example.invalid\r\nBcc: other@example.invalid",
    "buyer@example.invalid,",
  ])
    assert.throws(
      () =>
        s.saveEntity(
          "example",
          "documents",
          { ...d, payload: { ...d.payload, to } },
          saved.revision,
          false,
        ),
      /email addresses|single-line/,
    );
  assert.throws(
    () =>
      s.saveEntity(
        "example",
        "documents",
        { ...d, payload: { ...d.payload, schema_version: "9.0.0" } } as never,
        saved.revision,
        false,
      ),
    /contract/,
  );
  assert.equal(s.read("example")!.revision, saved.revision);
  s.close();
});
test("draft review never infers permission and flags known restrictions including manual recipients", () => {
  const { s, w } = setup(),
    d = newEmailDraft("email", "one");
  d.payload.contactId = "buyer";
  d.payload.to = "buyer@example.invalid";
  assert.match(draftReview(w, d).warning, /unknown/);
  assert.equal(draftReview(w, d).blocked, false);
  w.contacts[0]!.contactPolicy = "do-not-contact";
  assert.equal(draftReview(w, d).blocked, true);
  d.payload.contactId = null;
  w.directory.people.push({
    schema_version: "0.1.0",
    person_id: "urn:synthetic:person",
    display_name: "Synthetic Person",
    external_refs: [],
    contact_points: [
      {
        type: "email",
        value: d.payload.to,
        source: "Synthetic test",
        consent_classification: "prohibited",
      },
    ],
    affiliations: [],
    created_at: "2026-10-15T12:00:00.000Z",
    updated_at: "2026-10-15T12:00:00.000Z",
  });
  assert.equal(draftReview(w, d).blocked, true);
  assert.equal(d.payload.status, "draft");
  s.close();
});
test("preview/copy is plain text and does not mark sent or mutate a draft", () => {
  const d = newEmailDraft("email");
  d.payload.to = "buyer@example.invalid";
  d.payload.cc = "other@example.invalid";
  d.payload.subject = "A question";
  d.content = "<script>untrusted text</script>";
  const before = structuredClone(d);
  assert.equal(
    emailCopyText(d),
    "To: buyer@example.invalid\nCc: other@example.invalid\nSubject: A question\n\n<script>untrusted text</script>",
  );
  assert.deepEqual(d, before);
});
test("drafts remain available after SQLite process reopen", () => {
  const dir = mkdtempSync(join(tmpdir(), "email-draft-test-")),
    file = join(dir, "sales.sqlite");
  try {
    let s = new SalesStore(file);
    s.import(blankWorkspace("example", "Example", "USD"));
    const d = newEmailDraft("email");
    d.content = "Unspecific draft";
    const w = s.saveEntity("example", "documents", d, 0, true);
    s.close();
    s = new SalesStore(file);
    assert.deepEqual(s.read("example"), w);
    s.close();
  } finally {
    rmSync(dir, { recursive: true });
  }
});
