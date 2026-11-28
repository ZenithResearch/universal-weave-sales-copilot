import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SalesStore, RevisionConflict } from "./sales-store.ts";
import { ontologyProjection } from "./sales-ontology.ts";
import {
  blankWorkspace,
  type CanonicalPersonRecord,
  type Contact,
  type Account,
} from "../src/sales/model.ts";
const fixture = () =>
  JSON.parse(
    readFileSync(
      new URL(
        "../../../packages/contracts/tests/fixtures/zenith-person-record.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as CanonicalPersonRecord;
const contact = (id = "buyer"): Contact => ({
  id,
  accountId: null,
  personId: null,
  name: "Unresolved research buyer",
  role: "Buyer",
  email: "research@example.invalid",
  phone: "",
  contactPolicy: "unknown",
  source: "Synthetic research",
  fields: {},
});
const account = (): Account => ({
  id: "account",
  name: "Synthetic organization",
  website: "",
  industry: "",
  location: "",
  relationshipId: "",
  archived: false,
  fields: {},
});
function legacy() {
  const { directory: _, ...w } = blankWorkspace(
    "example",
    "Synthetic business",
    "CAD",
  );
  return {
    ...w,
    schema_version: "0.2.0",
    contacts: [contact()],
    accounts: [account()],
  };
}

test("0.2 upgrade archives the exact input and never guesses directory identities", () => {
  const s = new SalesStore(":memory:"),
    old = legacy(),
    before = structuredClone(old);
  const w = s.import(old);
  assert.equal(w.schema_version, "0.3.0");
  assert.deepEqual(
    w.documents.find((d) => d.id === "pre-ontology-0-2")!.payload,
    before,
  );
  assert.deepEqual(old, before);
  assert.deepEqual(w.contacts, old.contacts);
  assert.deepEqual(w.accounts, old.accounts);
  assert.deepEqual(w.directory.people, []);
  assert.deepEqual(w.directory.organizations, []);
  s.close();
});
test("existing canonical Person imports remain exact, including historical ontology pins", () => {
  const s = new SalesStore(":memory:");
  s.import(blankWorkspace("example", "Example", "USD"));
  const p = fixture(),
    w = s.person("example", p, 0);
  assert.deepEqual(w.directory.people[0], p);
  const c = {
    ...contact(),
    personId: p.person_id,
    name: p.display_name,
    email: p.contact_points[0]!.value,
    phone: p.contact_points[1]!.value,
  };
  const linked = s.saveEntity("example", "contacts", c, w.revision, true);
  assert.equal(linked.contacts[0]!.personId, p.person_id);
  assert.equal(linked.contacts[0]!.contactPolicy, "unknown");
  assert.deepEqual(linked.directory.people[0], p);
  assert.throws(
    () =>
      s.person("example", { ...p, ontology_ref: undefined }, linked.revision),
    /immutable/,
  );
  s.close();
});
test("Person is authoritative across multiple contexts; outreach policy stays contextual", () => {
  const s = new SalesStore(":memory:");
  s.import(blankWorkspace("example", "Example", "USD"));
  const p = fixture();
  let w = s.person("example", p, 0);
  for (const id of ["buyer", "partner"])
    w = s.saveEntity(
      "example",
      "contacts",
      {
        ...contact(id),
        personId: p.person_id,
        name: p.display_name,
        email: p.contact_points[0]!.value,
        phone: p.contact_points[1]!.value,
        contactPolicy: id === "buyer" ? "do-not-contact" : "unknown",
      },
      w.revision,
      true,
    );
  const changed = {
    ...p,
    display_name: "Updated synthetic Person",
    updated_at: "2026-10-15T12:00:00.000Z",
  };
  w = s.person("example", changed, w.revision);
  assert.ok(w.contacts.every((c) => c.name === changed.display_name));
  assert.deepEqual(
    w.contacts.map((c) => c.contactPolicy),
    ["do-not-contact", "unknown"],
  );
  assert.throws(
    () =>
      s.saveEntity(
        "example",
        "contacts",
        { ...w.contacts[0]!, name: "Conflicting parallel identity" },
        w.revision,
        false,
      ),
    /canonical projection/,
  );
  assert.throws(
    () => s.person("example", changed, w.revision - 1),
    RevisionConflict,
  );
  s.close();
});
test("Person creation and sales context save are atomic, validated and audited", () => {
  const s = new SalesStore(":memory:");
  s.import(blankWorkspace("example", "Example", "USD"));
  const p = fixture(),
    c = {
      ...contact(),
      personId: p.person_id,
      name: p.display_name,
      email: p.contact_points[0]!.value,
      phone: p.contact_points[1]!.value,
    };
  const w = s.saveEntity("example", "contacts", c, 0, true, { person: p });
  assert.equal(w.directory.people.length, 1);
  assert.ok(
    (w.activities.at(-1)!.changes as Record<string, unknown>).directoryBefore,
  );
  assert.throws(
    () =>
      s.saveEntity(
        "example",
        "contacts",
        { ...c, id: "bad", personId: "mismatched" },
        w.revision,
        true,
        { person: p },
      ),
    /match/,
  );
  assert.throws(
    () =>
      s.person(
        "example",
        {
          ...p,
          person_id: "bad-person",
          contact_points: [
            {
              ...p.contact_points[0]!,
              consent_classification: "fabricated" as never,
            },
          ],
        },
        w.revision,
      ),
    /Person contract/,
  );
  assert.deepEqual(s.read("example"), w);
  s.close();
});
test("accounts may represent Organizations or Persons without asserting membership", () => {
  const s = new SalesStore(":memory:");
  s.import(blankWorkspace("example", "Example", "USD"));
  const organization = {
    organization_id: "urn:uuid:synthetic-organization",
    display_name: "Synthetic organization",
    external_refs: [],
  };
  let w = s.saveEntity(
    "example",
    "accounts",
    {
      ...account(),
      entityRef: { type: "Organization", id: organization.organization_id },
    },
    0,
    true,
    { organization },
  );
  assert.throws(
    () =>
      s.saveEntity(
        "example",
        "accounts",
        {
          ...account(),
          id: "bad",
          entityRef: { type: "Organization", id: "missing" },
        },
        w.revision,
        true,
      ),
    /identity/,
  );
  const p = fixture();
  w = s.person("example", p, w.revision);
  w = s.saveEntity(
    "example",
    "accounts",
    {
      ...account(),
      id: "individual",
      name: p.display_name,
      entityRef: { type: "Person", id: p.person_id },
    },
    w.revision,
    true,
  );
  const projection = JSON.stringify(ontologyProjection(w));
  assert.match(projection, /zn:Person/);
  assert.match(projection, /zn:Organization/);
  assert.doesNotMatch(
    projection,
    /MEMBER_OF|EventReceipt|zn:Proposal|avery.sales|15550101999|contact_points|affiliations/,
  );
  s.close();
});
test("directory projections remain private to each workspace and restore exactly", () => {
  const s = new SalesStore(":memory:");
  s.import(blankWorkspace("one", "One", "USD"));
  s.import(blankWorkspace("two", "Two", "CAD"));
  const p = fixture(),
    one = s.person("one", p, 0);
  assert.deepEqual(s.read("two")!.directory.people, []);
  const restored = new SalesStore(":memory:");
  assert.deepEqual(restored.import(one), one);
  s.close();
  restored.close();
});
test("existing SQLite workspaces migrate once with original snapshot and audit event", () => {
  const dir = mkdtempSync(join(tmpdir(), "sales-ontology-test-")),
    file = join(dir, "test.sqlite");
  try {
    let s = new SalesStore(file);
    s.import(blankWorkspace("example", "Example", "USD"));
    // Simulate the exact pre-directory storage layout, only in this disposable test DB.
    s.db.exec("DELETE FROM sales_directories");
    s.close();
    s = new SalesStore(file);
    const w = s.read("example")!;
    assert.equal(w.revision, 1);
    assert.equal(w.activities.at(-1)!.kind, "ontology.aligned");
    assert.equal(
      (w.documents[0]!.payload as Record<string, unknown>).schema_version,
      "0.2.0",
    );
    s.close();
    s = new SalesStore(file);
    assert.deepEqual(s.read("example"), w);
    s.close();
  } finally {
    rmSync(dir, { recursive: true });
  }
});
