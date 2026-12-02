import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, chmodSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type {
  NormalizedCallEvent, PerCallLeadSnapshot, PortablePlaybookVersion, StateCommitPayload,
} from "@sales-copilot/contracts";
import { replayCall } from "@sales-copilot/inference-worker";
import { voiceFinished, type VoiceCall, type VoiceOutcome, type VoiceStatus } from "../src/sales/voice.ts";

const playbook: PortablePlaybookVersion = {
  schema_version: "0.1.0",
  playbook_id: "manual-outbound-pilot",
  version: 2,
  status: "published",
  identity: { name: "Manual outbound pilot", motion: "Manual test call", offer: "Voice connectivity test" },
  roots: ["opening"],
  nodes: [
    { id: "opening", kind: "custom", label: "Opening", guidance: "Opening of the test call." },
    { id: "conversation", kind: "custom", label: "Conversation", guidance: "Main conversation." },
    { id: "follow-up", kind: "custom", label: "Follow-up", guidance: "Discussion of follow-up." },
    { id: "wrap-up", kind: "custom", label: "Wrap-up", guidance: "Close of the test call." },
  ],
  edges: [
    { source: "opening", target: "conversation", priority: 1 },
    { source: "opening", target: "wrap-up", priority: 2 },
    { source: "conversation", target: "follow-up", priority: 1 },
    { source: "conversation", target: "wrap-up", priority: 2 },
    { source: "follow-up", target: "wrap-up", priority: 1 },
  ],
};

export function leadKey(listId: string, leadId: string, personId: string) {
  return createHash("sha256").update(JSON.stringify([listId, leadId, personId])).digest("hex");
}

export class VoiceJournal {
  readonly db: DatabaseSync;

  constructor(path: string) {
    if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(path);
    if (path !== ":memory:") chmodSync(path, 0o600);
    this.db.exec(`
      PRAGMA foreign_keys=ON;
      CREATE TABLE IF NOT EXISTS voice_calls (
        id TEXT PRIMARY KEY, lead_key TEXT NOT NULL, created_at TEXT NOT NULL,
        snapshot TEXT NOT NULL, playbook TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS voice_calls_lead ON voice_calls(lead_key, created_at);
      CREATE TABLE IF NOT EXISTS voice_events (
        ordinal INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE,
        call_id TEXT NOT NULL REFERENCES voice_calls(id), data TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS voice_events_call ON voice_events(call_id);
    `);
  }

  create(key: string, createdAt: string) {
    const id = randomUUID();
    const snapshot: PerCallLeadSnapshot = {
      schema_version: "0.1.0",
      organization_id: "local",
      snapshot_id: id,
      lead_id: key,
      captured_at: createdAt,
      fields: {},
    };
    this.db.prepare("INSERT INTO voice_calls VALUES(?, ?, ?, ?, ?)")
      .run(id, key, createdAt, JSON.stringify(snapshot), JSON.stringify(playbook));
    return id;
  }

  record(id: string, input: {
    type: NormalizedCallEvent["type"];
    source: string;
    key: string;
    occurredAt?: string;
    sequence?: number;
    payload: Record<string, unknown>;
  }) {
    const receivedAt = new Date().toISOString();
    const event: NormalizedCallEvent = {
      schema_version: "0.1.0",
      organization_id: "local",
      call_id: id,
      event_id: id + ":" + input.key,
      trace_id: id,
      occurred_at: input.occurredAt ?? receivedAt,
      received_at: receivedAt,
      source: input.source,
      type: input.type,
      provider_idempotency_key: input.source === "twilio" ? input.key : null,
      source_sequence: input.sequence ?? null,
      payload: input.payload,
    };
    this.db.prepare("INSERT INTO voice_events (id, call_id, data) VALUES(?, ?, ?) ON CONFLICT(id) DO NOTHING")
      .run(event.event_id, id, JSON.stringify(event));
  }

  read(id: string, now = Date.now()): VoiceCall | null {
    const row = this.db.prepare("SELECT created_at, snapshot, playbook FROM voice_calls WHERE id=?").get(id);
    if (!row) return null;
    const createdAt = String(row.created_at);
    const events = this.db.prepare("SELECT data FROM voice_events WHERE call_id=? ORDER BY ordinal")
      .all(id).map(({ data }) => JSON.parse(String(data)) as NormalizedCallEvent);
    const progress = events.filter(({ source }) => source === "twilio")
      .sort((a, b) => Number(a.source_sequence) - Number(b.source_sequence));
    const outcome = events.findLast(({ type }) => type === "outcome.recorded")?.payload.outcome as VoiceOutcome | undefined;
    const last = progress.at(-1);
    const providerStatus = last?.payload.status as VoiceStatus | undefined;
    const browserClosed = events.find(({ event_id }) => event_id === id + ":browser-closed");
    let status = providerStatus ?? "preparing";
    if (!voiceFinished(status)) {
      if (browserClosed) status = browserClosed.payload.status as VoiceStatus;
      else if (!last && now - Date.parse(createdAt) > 120_000) status = "unconfirmed";
      else if (now - Date.parse(createdAt) > 3_700_000) status = "unconfirmed";
    }
    const pinnedPlaybook = JSON.parse(String(row.playbook)) as PortablePlaybookVersion;
    const snapshot = JSON.parse(String(row.snapshot)) as PerCallLeadSnapshot;
    const { commits, suggestions } = replayCall(pinnedPlaybook, snapshot, events);
    const labels = new Map(pinnedPlaybook.nodes.map(({ id, label }) => [id, label]));
    const tracking = {
      path: commits.map(({ occurrenceId, nodeId }) => ({ occurrenceId, label: labels.get(nodeId) ?? nodeId })),
      stages: suggestions.map(({ node }) => ({ id: node.id, label: node.label })),
    };
    return { id, createdAt, status, outcome: outcome ?? null, tracking };
  }

  markStage(id: string, nodeId: string, previousOccurrenceId: string | null) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const result = this.appendStage(id, nodeId, previousOccurrenceId);
      this.db.exec("COMMIT");
      return result;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  private appendStage(id: string, nodeId: string, previousOccurrenceId: string | null) {
    const call = this.read(id);
    if (!call) return { status: 404, data: { error: "Call not found." } };
    const key = ["stage", previousOccurrenceId ?? "root", nodeId].join(":");
    if (this.db.prepare("SELECT 1 FROM voice_events WHERE id=?").get(id + ":" + key)) {
      return { status: 200, data: call };
    }

    if (call.status !== "connected") {
      return { status: 409, data: { error: "Stages can be marked while the call is connected." } };
    }
    const current = call.tracking.path.at(-1)?.occurrenceId ?? null;
    if (previousOccurrenceId !== current || !call.tracking.stages.some(({ id }) => id === nodeId)) {
      return { status: 409, data: { error: "This stage is no longer available for the current path." } };
    }

    const payload: StateCommitPayload = {
      node_id: nodeId,
      occurrence_id: randomUUID(),
      previous_occurrence_id: previousOccurrenceId,
      commit_source: "manual_navigation",
      evidence_segment_ids: [],
    };
    this.record(id, { type: "state.committed", source: "user", key, payload: { ...payload } });
    return { status: 200, data: this.read(id) };
  }

  hasActiveCalls(now = Date.now()) {
    const recent = this.db.prepare("SELECT id FROM voice_calls WHERE created_at >= ?")
      .all(new Date(now - 3_700_000).toISOString());
    return recent.some(({ id }) => {
      const call = this.read(String(id), now);
      return call !== null && !voiceFinished(call.status);
    });
  }

  history(key: string) {
    return this.db.prepare("SELECT id FROM voice_calls WHERE lead_key=? ORDER BY rowid DESC LIMIT 10")
      .all(key).map(({ id }) => this.read(String(id))!);
  }
}
