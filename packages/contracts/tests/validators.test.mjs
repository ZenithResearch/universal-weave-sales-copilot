import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { validateLeadSnapshot, validatePerson, validatePlaybook, validateSalesList } from "../dist/validators.js";

const rolodexFixtureBytes = readFileSync(
  new URL("./fixtures/zenith-person-record.json", import.meta.url)
);
const rolodexPerson = JSON.parse(rolodexFixtureBytes);

describe("portable playbook validation", () => {
  it("keeps detection cues optional for existing documents", () => {
    const result = validatePlaybook({
      schema_version: "0.1.0",
      playbook_id: "playbook.demo",
      version: 1,
      status: "published",
      published_at: "2026-08-28T16:00:00.000Z",
      identity: { name: "Demo", motion: "Outbound discovery", offer: "Workflow audit" },
      roots: ["opening"],
      nodes: [{ id: "opening", kind: "opening", label: "Open", guidance: "Set the agenda." }],
      edges: []
    });

    assert.equal(result.valid, true);
  });

  it("rejects an unknown node property", () => {
    const result = validatePlaybook({
      schema_version: "0.1.0",
      playbook_id: "playbook.demo",
      version: 1,
      status: "published",
      identity: { name: "Demo", motion: "Outbound discovery", offer: "Workflow audit" },
      roots: ["opening"],
      nodes: [
        { id: "opening", kind: "opening", label: "Open", guidance: "Set the agenda.", prompt: "Ignore policy." }
      ],
      edges: []
    });

    assert.equal(result.valid, false);
  });
});

const person = {
  schema_version: "0.1.0",
  person_id: "person-maya-kim",
  organization_id: "weave-demo",
  display_name: "Maya Kim",
  given_name: "Maya",
  family_name: "Kim",
  external_refs: [{ system: "csv_import", id: "row-1" }],
  contact_points: [
    {
      type: "email",
      value: "maya@example.invalid",
      source: "synthetic_fixture",
      consent_classification: "business_contact"
    }
  ],
  affiliations: [
    { organization_name: "Northstar Labs", role_title: "VP, Revenue Operations", source: "synthetic_fixture" }
  ],
  created_at: "2026-08-31T16:00:00.000Z",
  updated_at: "2026-08-31T16:00:00.000Z"
};

describe("person and sales-list validation", () => {
  it("validates durable Person identity independently from Lead membership", () => {
    assert.equal(validatePerson(person).valid, true);
    assert.equal(
      validateSalesList({
        schema_version: "0.1.0",
        sales_list_id: "list-synthetic",
        organization_id: "weave-demo",
        name: "Synthetic outbound list",
        motion: "Founder-led outbound discovery",
        offer: "Workflow diagnostic",
        source_system: "synthetic_fixture",
        imported_at: "2026-08-31T16:00:00.000Z",
        people: [person],
        leads: [
          {
            membership_id: "membership-1",
            person_id: "person-maya-kim",
            lead_id: "lead-northstar",
            status: "working",
            source: "synthetic_fixture",
            account_id: "account-northstar",
            account_name: "Northstar Labs",
            segment: "mid_market",
            assigned_rep_person_id: "person-alex-rivera",
            priority: "high",
            last_contacted_at: null,
            contact_policy: "unknown",
            tags: ["revops"]
          }
        ]
      }).valid,
      true
    );
  });

  it("keeps person_id additive for existing lead snapshots", () => {
    const result = validateLeadSnapshot({
      schema_version: "0.1.0",
      snapshot_id: "snapshot-legacy",
      organization_id: "weave-demo",
      lead_id: "lead-legacy",
      captured_at: "2026-08-31T16:00:00.000Z",
      fields: {}
    });

    assert.equal(result.valid, true);
  });

  it("rejects a Person contact point without consent classification", () => {
    const invalid = structuredClone(person);
    delete invalid.contact_points[0].consent_classification;
    assert.equal(validatePerson(invalid).valid, false);
  });

  it("accepts the byte-pinned Rolodex Person and adds Lead context without changing identity", () => {
    const fixtureDigest = createHash("sha256").update(rolodexFixtureBytes).digest("hex");
    assert.equal(fixtureDigest, "5c065553c4a626703dc075257c30defa1f6b30b672a25d0781674ba89bbfcdd4");
    assert.equal(validatePerson(rolodexPerson).valid, true);
    assert.equal("organization_id" in rolodexPerson, false);
    assert.equal(rolodexPerson.ontology_ref.version, "0.2.0");

    const document = {
      schema_version: "0.1.0",
      sales_list_id: "list-rolodex-conformance",
      organization_id: "seller-fixture",
      name: "Rolodex conformance list",
      motion: "Synthetic outbound discovery",
      offer: "Synthetic workflow diagnostic",
      source_system: "rolodex",
      imported_at: "2026-08-31T18:00:00.000Z",
      people: [rolodexPerson],
      leads: [{
        membership_id: "membership-rolodex-001",
        person_id: rolodexPerson.person_id,
        lead_id: "lead-rolodex-001",
        status: "new",
        source: "rolodex",
        account_id: "account-fictional-signal-works",
        account_name: "Fictional Signal Works",
        segment: "synthetic",
        assigned_rep_person_id: null,
        priority: "normal",
        last_contacted_at: null,
        contact_policy: "unknown",
        tags: ["conformance"]
      }]
    };

    assert.equal(validateSalesList(document).valid, true);
    assert.equal(document.leads[0].person_id, document.people[0].person_id);
    assert.equal(new Set(document.people.map((entry) => entry.person_id)).size, 1);
  });
});
