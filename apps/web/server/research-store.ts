import { DatabaseSync } from "node:sqlite";
import { mkdirSync, existsSync, readFileSync, chmodSync } from "node:fs";
import { dirname } from "node:path";
import type {
  Company,
  Workspace,
  WorkspaceDocument,
} from "../src/research/model.ts";
import { stages, scoreKeys } from "../src/research/model.ts";

const textFields = [
  "id",
  "company",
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
  "primary",
  "secondary",
  "geography",
  "trigger",
  "action",
  "xStatus",
  "xSource",
  "relationship",
  "valueMeaning",
  "buyerUrgency",
  "currency",
  "owner",
  "permission",
];
const rateIndexes = [1, 2, 3, 4, 6, 7, 8, 9, 11, 12, 13, 14, 18, 19, 21];
function validCompanies(companies: Company[]) {
  if (!Array.isArray(companies)) throw new Error("Missing companies");
  const ids = new Set<string>();
  for (const c of companies) {
    if (
      !c ||
      textFields.some((k) => typeof c[k as keyof Company] !== "string") ||
      !c.id ||
      ids.has(c.id) ||
      !c.company.trim() ||
      !stages.includes(c.stage) ||
      typeof c.active !== "boolean" ||
      !Number.isFinite(c.value) ||
      c.value < 0 ||
      scoreKeys.some((k) => !Number.isFinite(c[k]) || c[k] < 0 || c[k] > 5) ||
      ["annualRevenue", "expectedCustomerValue", "estimatedHours"].some((k) => {
        const n = c[k as keyof Company];
        return (
          n !== null && (typeof n !== "number" || !Number.isFinite(n) || n < 0)
        );
      }) ||
      (c.nextDate !== null &&
        (typeof c.nextDate !== "string" ||
          !/^\d{4}-\d{2}-\d{2}$/.test(c.nextDate)))
    )
      throw new Error("Invalid company or duplicate record ID");
    ids.add(c.id);
  }
}

export function validateDocument(
  input: unknown,
): asserts input is WorkspaceDocument {
  const d = input as WorkspaceDocument;
  if (
    !d ||
    d.schema_version !== "0.1.0" ||
    d.campaign_id !== "victoria-bc" ||
    typeof d.name !== "string" ||
    !Array.isArray(d.companies) ||
    d.companies.length > 10000 ||
    !Array.isArray(d.controls) ||
    !Array.isArray(d.scenarios) ||
    !Array.isArray(d.costs) ||
    typeof d.plan !== "string" ||
    !Array.isArray(d.outreach) ||
    !Array.isArray(d.source_workbooks)
  )
    throw new Error("Invalid research workspace document");
  validCompanies(d.companies);
  if (d.original_companies) {
    validCompanies(d.original_companies);
    if (
      d.original_companies.length !== d.companies.length ||
      d.original_companies.some((c) => !d.companies.some((a) => a.id === c.id))
    )
      throw new Error("Original and projected company IDs must match");
  }
  if (
    d.controls.length !== 19 ||
    d.scenarios.length !== 22 ||
    d.costs.length !== 5 ||
    d.controls.some(
      (c) =>
        typeof c.label !== "string" ||
        typeof c.meaning !== "string" ||
        !Number.isFinite(c.value) ||
        c.value < 0,
    ) ||
    d.scenarios.some(
      (s, i) =>
        typeof s.label !== "string" ||
        !Array.isArray(s.values) ||
        s.values.length !== 3 ||
        s.values.some(
          (v) =>
            !Number.isFinite(v) || v < 0 || (rateIndexes.includes(i) && v > 1),
        ),
    )
  )
    throw new Error(
      "Invalid planning assumptions; conversion rates must be 0–1",
    );
  if (
    d.controls
      .filter((c) => c.label.startsWith("Paid score"))
      .reduce((s, c) => s + c.value, 0) !== 100 ||
    (d.controls.find((c) => c.label === "Juiced fee")?.value ?? 2) > 1
  )
    throw new Error("Score weights must total 100 and fee must be 0–1");
  if (
    d.costs.some(
      (c) =>
        typeof c.label !== "string" ||
        typeof c.unit !== "string" ||
        [c.quantity, c.rate].some(
          (v) =>
            v !== null &&
            (typeof v !== "number" || !Number.isFinite(v) || v < 0),
        ),
    )
  )
    throw new Error("Invalid software cost");
  for (const w of d.source_workbooks) {
    if (
      typeof w.name !== "string" ||
      !/^[a-f0-9]{64}$/.test(w.sha256) ||
      !Array.isArray(w.sheets)
    )
      throw new Error("Invalid workbook source");
    for (const s of w.sheets)
      if (
        typeof s.name !== "string" ||
        !Array.isArray(s.cells) ||
        s.cells.some(
          (c) =>
            !/^([A-Z]+)([1-9]\d*)$/.test(c.address) ||
            (!["string", "number", "boolean"].includes(typeof c.value) &&
              c.value !== null) ||
            (c.formula !== null && typeof c.formula !== "string"),
        )
      )
        throw new Error("Invalid source cells");
  }
  if (
    d.outreach.some(
      (t) =>
        typeof t.id !== "string" ||
        typeof t.title !== "string" ||
        typeof t.content !== "string",
    ) ||
    typeof d.as_of !== "string"
  )
    throw new Error("Invalid campaign metadata");
  if (
    d.events &&
    (!Array.isArray(d.events) ||
      d.events.some(
        (e) =>
          !e ||
          ![
            "account.updated",
            "research.corrected",
            "planning.updated",
          ].includes(e.kind) ||
          !Number.isFinite(Date.parse(e.occurred_at)) ||
          !e.payload ||
          typeof e.payload !== "object" ||
          Array.isArray(e.payload) ||
          (e.company_id !== "" &&
            !d.companies.some((c) => c.id === e.company_id)),
      ))
  )
    throw new Error("Invalid event history");
}

export class ResearchStore {
  readonly db: DatabaseSync;
  constructor(path: string, seed?: string) {
    if (path !== ":memory:")
      mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(path);
    if (path !== ":memory:") {
      chmodSync(dirname(path), 0o700);
      chmodSync(path, 0o600);
    }
    this.db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;
      CREATE TABLE IF NOT EXISTS research_campaigns(id TEXT PRIMARY KEY, document TEXT NOT NULL, imported_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS research_accounts(id TEXT PRIMARY KEY, campaign_id TEXT NOT NULL REFERENCES research_campaigns(id), relationship_id TEXT NOT NULL, name TEXT NOT NULL, raw_record TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS research_accounts_relationship ON research_accounts(relationship_id);
      CREATE TABLE IF NOT EXISTS research_facts(account_id TEXT NOT NULL REFERENCES research_accounts(id), field TEXT NOT NULL, value TEXT NOT NULL, source TEXT, checked_on TEXT, PRIMARY KEY(account_id,field));
      CREATE TABLE IF NOT EXISTS research_source_workbooks(id INTEGER PRIMARY KEY, campaign_id TEXT NOT NULL REFERENCES research_campaigns(id), name TEXT NOT NULL, sha256 TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS research_source_sheets(workbook_id INTEGER NOT NULL REFERENCES research_source_workbooks(id), name TEXT NOT NULL, PRIMARY KEY(workbook_id,name));
      CREATE TABLE IF NOT EXISTS research_source_cells(workbook_id INTEGER NOT NULL REFERENCES research_source_workbooks(id), sheet TEXT NOT NULL, address TEXT NOT NULL, value TEXT, formula TEXT, PRIMARY KEY(workbook_id,sheet,address));
      CREATE TABLE IF NOT EXISTS research_events(id INTEGER PRIMARY KEY AUTOINCREMENT, campaign_id TEXT NOT NULL, account_id TEXT NOT NULL, kind TEXT NOT NULL, occurred_at TEXT NOT NULL, payload TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS research_settings(campaign_id TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY(campaign_id,key));`);
    if (
      seed &&
      existsSync(seed) &&
      !this.db.prepare("SELECT id FROM research_campaigns LIMIT 1").get()
    )
      this.importDocument(JSON.parse(readFileSync(seed, "utf8")));
  }
  importDocument(input: unknown) {
    validateDocument(input);
    if (
      this.db
        .prepare("SELECT id FROM research_campaigns WHERE id=?")
        .get(input.campaign_id)
    )
      throw new Error(
        "This campaign is already imported; existing changes were preserved",
      );
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const {
        companies,
        source_workbooks,
        original_companies,
        events,
        ...metadata
      } = input;
      this.db
        .prepare("INSERT INTO research_campaigns VALUES(?,?,?)")
        .run(
          input.campaign_id,
          JSON.stringify(metadata),
          new Date().toISOString(),
        );
      const account = this.db.prepare(
        "INSERT INTO research_accounts VALUES(?,?,?,?,?)",
      );
      const fact = this.db.prepare(
        "INSERT INTO research_facts VALUES(?,?,?,?,?)",
      );
      const cell = this.db.prepare(
        "INSERT INTO research_source_cells VALUES(?,?,?,?,?)",
      );
      for (const c of original_companies ?? companies) {
        account.run(
          c.id,
          input.campaign_id,
          c.relationship,
          c.company,
          JSON.stringify(c),
        );
        for (const [key, value] of Object.entries(c))
          fact.run(
            c.id,
            key,
            JSON.stringify(value),
            key.startsWith("platform") ? c.platformSource : c.source,
            c.refreshed,
          );
      }
      for (const w of source_workbooks) {
        const result = this.db
          .prepare(
            "INSERT INTO research_source_workbooks(campaign_id,name,sha256) VALUES(?,?,?)",
          )
          .run(input.campaign_id, w.name, w.sha256);
        for (const s of w.sheets) {
          this.db
            .prepare("INSERT INTO research_source_sheets VALUES(?,?)")
            .run(result.lastInsertRowid, s.name);
          for (const c of s.cells)
            cell.run(
              result.lastInsertRowid,
              s.name,
              c.address,
              JSON.stringify(c.value),
              c.formula,
            );
        }
      }
      if (events) {
        for (const e of events)
          this.db
            .prepare(
              "INSERT INTO research_events(campaign_id,account_id,kind,occurred_at,payload) VALUES(?,?,?,?,?)",
            )
            .run(
              input.campaign_id,
              e.company_id,
              e.kind,
              e.occurred_at,
              JSON.stringify(e.payload),
            );
      } else
        for (const correction of input.corrections ?? []) {
          if (!companies.some((c) => c.id === correction.company_id))
            throw new Error("Correction references an unknown company");
          this.append(correction.company_id, "research.corrected", {
            ...correction.changes,
            correction_reason: correction.reason,
          });
        }
      // Validate the reconstructed projection before accepting a backup or correction.
      validCompanies(this.read()!.companies);
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
  private append(
    account: string,
    kind: string,
    payload: Record<string, unknown>,
  ) {
    this.db
      .prepare(
        "INSERT INTO research_events(campaign_id,account_id,kind,occurred_at,payload) VALUES(?,?,?,?,?)",
      )
      .run(
        "victoria-bc",
        account,
        kind,
        new Date().toISOString(),
        JSON.stringify(payload),
      );
  }
  read(): Workspace | null {
    const campaign = this.db
      .prepare("SELECT document FROM research_campaigns WHERE id=?")
      .get("victoria-bc");
    if (!campaign) return null;
    const metadata = JSON.parse(String(campaign.document));
    const companies = this.db
      .prepare(
        "SELECT raw_record FROM research_accounts WHERE campaign_id=? ORDER BY id",
      )
      .all("victoria-bc")
      .map((r) => JSON.parse(String(r.raw_record)) as Company);
    const events = this.db
      .prepare("SELECT * FROM research_events WHERE campaign_id=? ORDER BY id")
      .all("victoria-bc")
      .map((r) => ({
        id: Number(r.id),
        company_id: String(r.account_id),
        kind: String(r.kind),
        occurred_at: String(r.occurred_at),
        payload: JSON.parse(String(r.payload)),
      }));
    for (const event of events) {
      const c = companies.find((c) => c.id === event.company_id);
      if (c)
        for (const [k, v] of Object.entries(event.payload))
          if (k !== "correction_reason") Object.assign(c, { [k]: v });
    }
    for (const setting of this.db
      .prepare("SELECT key,value FROM research_settings WHERE campaign_id=?")
      .all("victoria-bc"))
      metadata[String(setting.key)] = JSON.parse(String(setting.value));
    const source_workbooks = this.db
      .prepare(
        "SELECT * FROM research_source_workbooks WHERE campaign_id=? ORDER BY id",
      )
      .all("victoria-bc")
      .map((w) => {
        const rows = this.db
          .prepare(
            "SELECT sheet,address,value,formula FROM research_source_cells WHERE workbook_id=? ORDER BY rowid",
          )
          .all(w.id as number);
        const registered = this.db
          .prepare(
            "SELECT name FROM research_source_sheets WHERE workbook_id=? ORDER BY rowid",
          )
          .all(w.id as number)
          .map((r) => String(r.name));
        const sheets = (
          registered.length
            ? registered
            : [...new Set(rows.map((r) => String(r.sheet)))]
        ).map((name) => ({
          name,
          cells: rows
            .filter((r) => r.sheet === name)
            .map((r) => ({
              address: String(r.address),
              value: JSON.parse(String(r.value)),
              formula: r.formula === null ? null : String(r.formula),
            })),
        }));
        return { name: String(w.name), sha256: String(w.sha256), sheets };
      });
    const original_companies = this.db
      .prepare(
        "SELECT raw_record FROM research_accounts WHERE campaign_id=? ORDER BY id",
      )
      .all("victoria-bc")
      .map((r) => JSON.parse(String(r.raw_record)) as Company);
    return {
      ...metadata,
      companies,
      original_companies,
      source_workbooks,
      events,
    };
  }
  updateAccount(id: string, input: unknown) {
    if (!this.db.prepare("SELECT id FROM research_accounts WHERE id=?").get(id))
      throw new Error("Unknown company");
    if (!input || typeof input !== "object" || Array.isArray(input))
      throw new Error("Expected an update object");
    const changes = input as Record<string, unknown>;
    const strings = ["owner", "action", "permission", "buyerUrgency"];
    const numbers = [
      "annualRevenue",
      "expectedCustomerValue",
      "estimatedHours",
    ];
    const keys = Object.keys(changes);
    if (!keys.length || keys.length > 16)
      throw new Error("Empty or oversized update");
    for (const [k, v] of Object.entries(changes)) {
      if (k === "stage") {
        if (!stages.includes(v as Company["stage"]))
          throw new Error("Unknown stage");
      } else if ((scoreKeys as readonly string[]).includes(k)) {
        if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 5)
          throw new Error("Scores must be between zero and five");
      } else if (strings.includes(k)) {
        if (typeof v !== "string" || v.length > 4000)
          throw new Error("Invalid text field");
      } else if (numbers.includes(k)) {
        if (
          v !== null &&
          (typeof v !== "number" || !Number.isFinite(v) || v < 0)
        )
          throw new Error("Invalid numeric discovery field");
      } else if (k === "nextDate") {
        if (
          v !== null &&
          (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v))
        )
          throw new Error("Use a calendar date");
      } else throw new Error(`Field is not editable: ${k}`);
    }
    this.append(id, "account.updated", changes);
  }
  updatePlanning(input: unknown) {
    const changes = input as Partial<WorkspaceDocument>;
    const existing = this.read();
    if (!existing) throw new Error("Import a campaign first");
    if (
      !changes ||
      Object.keys(changes).some(
        (k) => !["controls", "scenarios", "costs"].includes(k),
      )
    )
      throw new Error("Unknown planning field");
    const candidate = { ...existing, ...changes };
    validateDocument(candidate);
    for (const key of ["controls", "scenarios", "costs"] as const)
      if (
        changes[key] &&
        candidate[key].some((v, i) => v.label !== existing[key][i]?.label)
      )
        throw new Error(
          "Planning driver identities and order must be preserved",
        );
    if (
      candidate.costs.some(
        (c) =>
          (c.quantity !== null &&
            (!Number.isFinite(c.quantity) || c.quantity < 0)) ||
          (c.rate !== null && (!Number.isFinite(c.rate) || c.rate < 0)),
      )
    )
      throw new Error("Invalid software cost");
    const weights = candidate.controls
      .filter((c) => c.label.startsWith("Paid score"))
      .reduce((s, c) => s + c.value, 0);
    if (weights !== 100) throw new Error("Score weights must total 100");
    this.db.exec("BEGIN IMMEDIATE");
    try {
      for (const [key, value] of Object.entries(changes))
        this.db
          .prepare(
            "INSERT INTO research_settings VALUES(?,?,?) ON CONFLICT(campaign_id,key) DO UPDATE SET value=excluded.value",
          )
          .run("victoria-bc", key, JSON.stringify(value));
      this.append("", "planning.updated", changes as Record<string, unknown>);
      this.db.exec("COMMIT");
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
  close() {
    this.db.close();
  }
}
