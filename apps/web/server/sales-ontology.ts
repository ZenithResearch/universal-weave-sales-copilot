import type {
  SalesWorkspace,
  Contact,
  Account,
  IdentityUpdate,
} from "../src/sales/model.ts";
import { emptyDirectory, zenithOntology } from "../src/sales/model.ts";

// Only explicit reviewed identity links join this local projection to Person/Organization.
// No name matching, public directory publication, or DevGraph Work mutations happen here.
export function projectIdentities(w: SalesWorkspace): SalesWorkspace {
  const result = structuredClone(w);
  for (const c of result.contacts) {
    const p = result.directory.people.find((p) => p.person_id === c.personId);
    if (!p) continue; // An unresolved external Person reference stays unresolved.
    c.name = p.display_name;
    c.email = p.contact_points.find((p) => p.type === "email")?.value ?? "";
    c.phone = p.contact_points.find((p) => p.type === "phone")?.value ?? "";
  }
  for (const a of result.accounts) {
    const ref = a.entityRef;
    if (!ref) continue;
    const entity =
      ref.type === "Person"
        ? result.directory.people.find((p) => p.person_id === ref.id)
        : result.directory.organizations.find(
            (o) => o.organization_id === ref.id,
          );
    if (entity) a.name = entity.display_name;
  }
  return result;
}

export function updateIdentity(
  w: SalesWorkspace,
  type: string,
  record: Contact | Account,
  update?: IdentityUpdate,
) {
  if (!update) return;
  if (
    typeof update !== "object" ||
    Object.keys(update).some((k) => !["person", "organization"].includes(k)) ||
    (update.person && update.organization)
  )
    throw new Error("Supply one matching identity update");
  if (update.person) {
    const p = update.person;
    const ref =
      type === "contacts"
        ? (record as Contact).personId
        : (record as Account).entityRef?.type === "Person"
          ? (record as Account).entityRef?.id
          : null;
    if (ref !== p.person_id || !["contacts", "accounts"].includes(type))
      throw new Error("Person update must match the selected identity");
    const i = w.directory.people.findIndex((x) => x.person_id === p.person_id);
    if (
      i >= 0 &&
      (p.created_at !== w.directory.people[i]!.created_at ||
        JSON.stringify(p.ontology_ref) !==
          JSON.stringify(w.directory.people[i]!.ontology_ref))
    )
      throw new Error(
        "Existing Person creation time and ontology pin are immutable",
      );
    if (i < 0) w.directory.people.push(p);
    else w.directory.people[i] = p;
  }
  if (update.organization) {
    const o = update.organization,
      ref = (record as Account).entityRef;
    if (
      type !== "accounts" ||
      ref?.type !== "Organization" ||
      ref.id !== o.organization_id
    )
      throw new Error("Organization update must match the selected identity");
    const i = w.directory.organizations.findIndex(
      (x) => x.organization_id === o.organization_id,
    );
    if (i < 0) w.directory.organizations.push(o);
    else w.directory.organizations[i] = o;
  }
}

export function upgradeSalesWorkspace(input: unknown): unknown {
  const old = input as {
    schema_version?: string;
    directory?: unknown;
    documents?: unknown[];
  };
  if (old?.schema_version !== "0.2.0") return input;
  if (old.directory !== undefined)
    throw new Error("Legacy export contains an unexpected directory");
  const w = structuredClone(input) as SalesWorkspace;
  w.schema_version = "0.3.0";
  w.directory = emptyDirectory();
  // Keep all prior snapshots and references unchanged. No inferred identities on upgrade.
  w.documents.push({
    id: "pre-ontology-0-2",
    title: "Original sales workspace 0.2.0",
    kind: "archive",
    content: "Unmodified export before ontology alignment.",
    payload: structuredClone(input) as never,
  });
  return w;
}

export function ontologyProjection(w: SalesWorkspace) {
  const base = `urn:zenith:sales:${encodeURIComponent(w.business.id)}:`;
  const local = (kind: string, id: string) =>
    base + kind + ":" + encodeURIComponent(id);
  const identity = (kind: string, id: string) => ({
    "@id": local(kind, id),
    "sales:directoryId": id,
  });
  // Private by construction: this endpoint intentionally omits contact points, notes,
  // documents and affiliations. Directory IDs are references, not authorization.
  return {
    "@context": {
      zn: "https://zenith-research.ca/ontology/terms/",
      sales: "https://universal-weave-sales-copilot.local/terms/",
    },
    ontology: zenithOntology,
    scope:
      "private-local-projection; not a public Rolodex export or DevGraph synchronization",
    "@graph": [
      ...w.directory.people.map((p) => ({
        ...identity("Person", p.person_id),
        "@type": "zn:Person",
        "sales:displayName": p.display_name,
      })),
      ...w.directory.organizations.map((o) => ({
        ...identity("Organization", o.organization_id),
        "@type": "zn:Organization",
        "sales:displayName": o.display_name,
      })),
      ...w.accounts.map((a) => ({
        "@id": local("Account", a.id),
        "@type": "sales:Account",
        ...(a.entityRef
          ? {
              "sales:entity": {
                "@id": local(a.entityRef.type, a.entityRef.id),
              },
            }
          : {}),
      })),
      ...w.contacts.map((c) => ({
        "@id": local("ContactContext", c.id),
        "@type": "sales:ContactContext",
        ...(c.personId
          ? { "sales:person": { "@id": local("Person", c.personId) } }
          : {}),
      })),
      ...w.opportunities.map((o) => ({
        "@id": local("Opportunity", o.id),
        "@type": "sales:Opportunity",
        "sales:account": { "@id": local("Account", o.accountId) },
      })),
    ],
  };
}
