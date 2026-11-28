import { DatabaseSync } from "node:sqlite";
import { mkdirSync, chmodSync } from "node:fs";
import { dirname } from "node:path";
import { randomUUID, createHash } from "node:crypto";
import {
  blankWorkspace,
  isEmailDraft,
  collections,
  type Collection,
  type SalesRecord,
  type IdentityUpdate,
  type SalesWorkspace,
  type Settings,
  type Activity,
} from "../src/sales/model.ts";
import { emptyDirectory } from "../src/sales/model.ts";
import {
  projectIdentities,
  updateIdentity,
  upgradeSalesWorkspace,
} from "./sales-ontology.ts";
import { validId, validateSalesWorkspace } from "./sales-validation.ts";
export class RevisionConflict extends Error {}
export type BatchRecord = {
  collection: "accounts" | "evidence" | "documents";
  record: SalesWorkspace["accounts" | "evidence" | "documents"][number];
  action: "create" | "update";
};
export class SalesStore {
  readonly db: DatabaseSync;
  constructor(path: string) {
    if (path !== ":memory:")
      mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(path);
    if (path !== ":memory:") {
      chmodSync(dirname(path), 0o700);
      chmodSync(path, 0o600);
    }
    this.db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;
      CREATE TABLE IF NOT EXISTS sales_workspaces(id TEXT PRIMARY KEY, profile TEXT NOT NULL, settings TEXT NOT NULL, revision INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS sales_migrations(id TEXT PRIMARY KEY, workspace_id TEXT NOT NULL REFERENCES sales_workspaces(id));
      CREATE TABLE IF NOT EXISTS sales_activities(workspace_id TEXT NOT NULL REFERENCES sales_workspaces(id), id TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY(workspace_id,id));`);
    this.db.exec(
      "CREATE TABLE IF NOT EXISTS sales_directories(workspace_id TEXT PRIMARY KEY REFERENCES sales_workspaces(id), data TEXT NOT NULL)",
    );
    for (const type of collections)
      this.db.exec(
        `CREATE TABLE IF NOT EXISTS sales_${type}(workspace_id TEXT NOT NULL REFERENCES sales_workspaces(id), id TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY(workspace_id,id))`,
      );
    // One audited, reversible, additive migration; old identity references stay unresolved.
    for (const row of this.db
      .prepare(
        "SELECT id FROM sales_workspaces WHERE id NOT IN (SELECT workspace_id FROM sales_directories)",
      )
      .all()) {
      const id = String(row.id),
        current = this.read(id)!;
      const { directory: _, ...snapshot } = current;
      const upgraded = upgradeSalesWorkspace({
        ...snapshot,
        schema_version: "0.2.0",
      }) as SalesWorkspace;
      this.change(id, current.revision, (w) => {
        w.directory = upgraded.directory;
        w.documents = upgraded.documents;
        return this.event("workspace", id, "ontology.aligned", {
          from: "0.2.0",
          to: "0.3.0",
          ontology: w.directory.ontology,
        });
      });
    }
  }
  list() {
    return this.db
      .prepare("SELECT profile,revision FROM sales_workspaces ORDER BY rowid")
      .all()
      .map((r) => ({
        ...JSON.parse(String(r.profile)),
        revision: Number(r.revision),
      }));
  }
  read(id: string): SalesWorkspace | null {
    validId(id);
    const row = this.db
      .prepare("SELECT * FROM sales_workspaces WHERE id=?")
      .get(id);
    if (!row) return null;
    const w = {
      schema_version: "0.3.0",
      directory: JSON.parse(
        String(
          this.db
            .prepare("SELECT data FROM sales_directories WHERE workspace_id=?")
            .get(id)?.data ?? JSON.stringify(emptyDirectory()),
        ),
      ),
      business: JSON.parse(String(row.profile)),
      settings: JSON.parse(String(row.settings)),
      revision: Number(row.revision),
    } as SalesWorkspace;
    for (const type of collections)
      Object.assign(w, {
        [type]: this.db
          .prepare(
            `SELECT data FROM sales_${type} WHERE workspace_id=? ORDER BY rowid`,
          )
          .all(id)
          .map((r) => JSON.parse(String(r.data))),
      });
    w.activities = this.db
      .prepare(
        "SELECT data FROM sales_activities WHERE workspace_id=? ORDER BY rowid",
      )
      .all(id)
      .map((r) => JSON.parse(String(r.data)));
    return projectIdentities(w);
  }
  create(name: string, currency: string) {
    const w = blankWorkspace(randomUUID(), name, currency);
    this.import(w);
    return this.read(w.business.id)!;
  }
  import(input: unknown, migrationKey?: string) {
    const upgraded = upgradeSalesWorkspace(input);
    validateSalesWorkspace(upgraded);
    const w = projectIdentities(upgraded);
    this.db.exec("BEGIN IMMEDIATE");
    try {
      if (this.read(w.business.id))
        throw new Error(
          "Workspace ID already exists; existing data was not replaced",
        );
      this.db
        .prepare("INSERT INTO sales_workspaces VALUES(?,?,?,?)")
        .run(
          w.business.id,
          JSON.stringify(w.business),
          JSON.stringify(w.settings),
          w.revision,
        );
      this.db
        .prepare("INSERT INTO sales_directories VALUES(?,?)")
        .run(w.business.id, JSON.stringify(w.directory));
      for (const type of collections)
        for (const entity of w[type])
          this.db
            .prepare(`INSERT INTO sales_${type} VALUES(?,?,?)`)
            .run(w.business.id, entity.id, JSON.stringify(entity));
      for (const activity of w.activities)
        this.db
          .prepare("INSERT INTO sales_activities VALUES(?,?,?)")
          .run(w.business.id, activity.id, JSON.stringify(activity));
      if (migrationKey)
        this.db
          .prepare("INSERT INTO sales_migrations VALUES(?,?)")
          .run(migrationKey, w.business.id);
      this.db.exec("COMMIT");
      return this.read(w.business.id)!;
    } catch (e) {
      this.db.exec("ROLLBACK");
      throw e;
    }
  }
  migrated(key: string) {
    return this.db
      .prepare("SELECT workspace_id FROM sales_migrations WHERE id=?")
      .get(key)?.workspace_id as string | undefined;
  }
  private change(
    id: string,
    revision: number,
    mutate: (w: SalesWorkspace) => Activity,
  ): SalesWorkspace {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      let w = this.read(id);
      if (!w) throw new Error("Unknown business workspace");
      if (!Number.isSafeInteger(revision) || revision !== w.revision)
        throw new RevisionConflict(
          "This workspace changed. Reload it before saving; your draft was not applied.",
        );
      const event = mutate(w);
      w = projectIdentities(w);
      w.revision++;
      w.activities.push(event);
      validateSalesWorkspace(w);
      this.db
        .prepare(
          "UPDATE sales_workspaces SET profile=?,settings=?,revision=? WHERE id=?",
        )
        .run(
          JSON.stringify(w.business),
          JSON.stringify(w.settings),
          w.revision,
          id,
        );
      this.db
        .prepare(
          "INSERT INTO sales_directories VALUES(?,?) ON CONFLICT(workspace_id) DO UPDATE SET data=excluded.data",
        )
        .run(id, JSON.stringify(w.directory));
      for (const type of collections)
        for (const entity of w[type])
          this.db
            .prepare(
              `INSERT INTO sales_${type} VALUES(?,?,?) ON CONFLICT(workspace_id,id) DO UPDATE SET data=excluded.data`,
            )
            .run(id, entity.id, JSON.stringify(entity));
      this.db
        .prepare("INSERT INTO sales_activities VALUES(?,?,?)")
        .run(id, event.id, JSON.stringify(event));
      this.db.exec("COMMIT");
      return this.read(id)!;
    } catch (e) {
      this.db.exec("ROLLBACK");
      throw e;
    }
  }
  private event(
    entityType: string,
    entityId: string,
    kind: string,
    changes: Activity["changes"],
    note = "",
  ): Activity {
    return {
      id: randomUUID(),
      occurredAt: new Date().toISOString(),
      entityType,
      entityId,
      kind,
      changes,
      note,
    };
  }
  saveEntity(
    id: string,
    type: Collection,
    record: SalesRecord,
    revision: number,
    create: boolean,
    identity?: IdentityUpdate,
  ) {
    if (!collections.includes(type)) throw new Error("Unknown collection");
    validId(record?.id);
    return this.change(id, revision, (w) => {
      const directoryBefore = structuredClone(w.directory);
      updateIdentity(w, type, record as never, identity);
      const items = w[type] as SalesRecord[],
        index = items.findIndex((e) => e.id === record.id);
      if (create && index !== -1) throw new Error("Entity ID already exists");
      if (!create && index === -1)
        throw new Error("Unknown entity in this workspace");
      const previous = index === -1 ? null : items[index]!;
      if (
        type === "documents" &&
        previous &&
        "payload" in previous &&
        isEmailDraft(previous)
      ) {
        if (
          !("payload" in record) ||
          !isEmailDraft(record) ||
          record.payload.createdAt !== previous.payload.createdAt ||
          Date.parse(record.payload.updatedAt) <
            Date.parse(previous.payload.updatedAt)
        )
          throw new Error(
            "Preserve the email draft contract, creation time and monotonic update time",
          );
      }
      if (
        type === "documents" &&
        previous &&
        "kind" in previous &&
        previous.kind === "archive"
      )
        throw new Error(
          "Source archives are immutable; add a new note or document instead",
        );
      if (index === -1) items.push(record);
      else items[index] = record;
      const projected = projectIdentities(w)[type].find(
        (x) => x.id === record.id,
      )!;
      if (JSON.stringify(projected) !== JSON.stringify(record))
        throw new Error(
          "Linked identity fields must match the canonical projection; update the Person or Organization explicitly",
        );
      return this.event(
        type,
        record.id,
        create ? "record.created" : "record.updated",
        {
          before: previous as unknown as Activity["changes"],
          after: record as unknown as Activity["changes"],
          ...(identity
            ? {
                directoryBefore:
                  directoryBefore as unknown as Activity["changes"],
                directoryAfter: w.directory as unknown as Activity["changes"],
              }
            : {}),
        },
      );
    });
  }
  settings(id: string, settings: Settings, revision: number) {
    return this.change(id, revision, (w) => {
      const before = w.settings;
      w.settings = settings;
      return this.event("workspace", id, "settings.updated", {
        before: before as unknown as Activity["changes"],
        after: settings as unknown as Activity["changes"],
      });
    });
  }
  batch(
    id: string,
    records: BatchRecord[],
    revision: number,
    importKey: string,
    note: string,
  ) {
    validId(importKey);
    if (
      !Array.isArray(records) ||
      !records.length ||
      records.length > 10000 ||
      typeof note !== "string" ||
      note.length > 10000
    )
      throw new Error("Invalid bounded research batch");
    const digest = createHash("sha256")
      .update(JSON.stringify(records))
      .digest("hex");
    const current = this.read(id);
    if (!current) throw new Error("Unknown business workspace");
    const prior = current.activities.find(
      (a) =>
        a.kind === "research.batch.imported" &&
        a.changes &&
        typeof a.changes === "object" &&
        !Array.isArray(a.changes) &&
        a.changes.importKey === importKey,
    );
    if (prior) {
      if ((prior.changes as Record<string, unknown>).digest !== digest)
        throw new Error("Import key was already used with different content");
      return current;
    }
    return this.change(id, revision, (w) => {
      const seen = new Set<string>(),
        changes: { collection: string; before: unknown; after: unknown }[] = [];
      for (const entry of records) {
        if (
          !entry ||
          !["accounts", "evidence", "documents"].includes(entry.collection) ||
          !["create", "update"].includes(entry.action)
        )
          throw new Error(
            "Research batches support explicit account/evidence/document creates or updates only",
          );
        validId(entry.record?.id);
        const key = entry.collection + ":" + entry.record.id;
        if (seen.has(key)) throw new Error("Duplicate record in import batch");
        seen.add(key);
        const items = w[entry.collection] as (typeof entry.record)[];
        const index = items.findIndex((x) => x.id === entry.record.id),
          before = index < 0 ? null : items[index]!;
        if ((entry.action === "create") !== index < 0)
          throw new Error("Batch create/update conflicts with existing record");
        if (
          entry.collection === "documents" &&
          before &&
          "kind" in before &&
          (before.kind === "archive" || isEmailDraft(before))
        )
          throw new Error(
            "Research batch cannot rewrite source archives or email drafts",
          );
        if (index < 0) items.push(entry.record);
        else items[index] = entry.record;
        changes.push({
          collection: entry.collection,
          before,
          after: entry.record,
        });
      }
      const projection = projectIdentities(w);
      for (const e of records)
        if (
          JSON.stringify(
            projection[e.collection].find((x) => x.id === e.record.id),
          ) !== JSON.stringify(e.record)
        )
          throw new Error(
            "Import cannot replace linked canonical identity fields",
          );
      return this.event(
        "workspace",
        id,
        "research.batch.imported",
        { importKey, digest, records: changes as never },
        note,
      );
    });
  }
  person(
    id: string,
    person: SalesWorkspace["directory"]["people"][number],
    revision: number,
  ) {
    return this.change(id, revision, (w) => {
      if (!person || typeof person.person_id !== "string")
        throw new Error("A canonical Person record is required");
      const index = w.directory.people.findIndex(
        (p) => p.person_id === person.person_id,
      );
      const before = index < 0 ? null : w.directory.people[index]!;
      if (
        before &&
        (before.created_at !== person.created_at ||
          JSON.stringify(before.ontology_ref) !==
            JSON.stringify(person.ontology_ref))
      )
        throw new Error(
          "Existing Person creation time and ontology pin are immutable",
        );
      if (index < 0) w.directory.people.push(person);
      else w.directory.people[index] = person;
      return this.event("Person", person.person_id, "directory.person.saved", {
        before: before as never,
        after: person as never,
      });
    });
  }
  profile(id: string, profile: SalesWorkspace["business"], revision: number) {
    return this.change(id, revision, (w) => {
      if (profile.id !== id || profile.createdAt !== w.business.createdAt)
        throw new Error("Business identity and creation time are immutable");
      if (
        profile.currency !== w.business.currency &&
        (w.offers.some((o) => o.price !== null) ||
          w.opportunities.some(
            (o) => o.amount !== null || o.expectedCustomerValue !== null,
          ) ||
          w.settings.forecast.variables.some(
            (v) =>
              v.kind === "currency" &&
              w.settings.forecast.scenarios.some(
                (s) => s.values[v.id] !== null && s.values[v.id] !== undefined,
              ),
          ))
      )
        throw new Error(
          "Currency cannot be relabeled once financial values exist; export and convert explicitly into a new workspace",
        );
      const before = w.business;
      w.business = profile;
      return this.event("workspace", id, "business.updated", {
        before,
        after: profile,
      });
    });
  }
  note(
    id: string,
    note: string,
    entityType: string,
    entityId: string,
    revision: number,
  ) {
    return this.change(id, revision, (w) => {
      if (typeof note !== "string" || !note.trim() || note.length > 10000)
        throw new Error("Enter a bounded activity note");
      if (
        entityType !== "workspace" &&
        (!collections.includes(entityType as Collection) ||
          !w[entityType as Collection].some((e) => e.id === entityId))
      )
        throw new Error("Activity target is outside this workspace");
      if (entityType === "workspace" && entityId !== id)
        throw new Error("Wrong workspace activity target");
      return this.event(entityType, entityId, "note.added", null, note);
    });
  }
  close() {
    this.db.close();
  }
}
