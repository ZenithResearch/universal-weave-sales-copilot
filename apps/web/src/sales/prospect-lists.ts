import type { Document, SalesWorkspace } from "./model.ts";
export type ProspectMember = {
  accountId: string;
  status: "listed" | "qualified" | "candidate" | "excluded";
  reason: string;
  nextAction: string;
  evidenceIds: string[];
};
export type ProspectListPayload = {
  recordType: "prospect-list";
  schema_version: "0.1.0";
  scope: string;
  criteria: string[];
  members: ProspectMember[];
  sourceUrls: string[];
  coverage: string;
  sourceListingCount: number | null;
  checkedAt: string;
};
export type ProspectList = Omit<Document, "payload" | "kind"> & {
  kind: "plan";
  payload: ProspectListPayload;
};
export function isProspectList(d: Document): d is ProspectList {
  return (
    d.kind === "plan" &&
    !!d.payload &&
    typeof d.payload === "object" &&
    !Array.isArray(d.payload) &&
    d.payload.recordType === "prospect-list" &&
    d.payload.schema_version === "0.1.0"
  );
}
export function validateProspectLists(w: SalesWorkspace) {
  const fail = (ok: unknown, error: string) => {
    if (!ok) throw new Error(error);
  };
  for (const d of w.documents) {
    if (
      !d.payload ||
      typeof d.payload !== "object" ||
      Array.isArray(d.payload) ||
      d.payload.recordType !== "prospect-list"
    )
      continue;
    fail(isProspectList(d), "Unsupported prospect list contract");
    const p = d.payload as ProspectListPayload;
    const keys = [
      "recordType",
      "schema_version",
      "scope",
      "criteria",
      "members",
      "sourceUrls",
      "coverage",
      "sourceListingCount",
      "checkedAt",
    ];
    fail(
      Object.keys(p).length === keys.length && keys.every((k) => k in p),
      "Unexpected prospect list metadata",
    );
    fail(
      typeof p.scope === "string" &&
        typeof p.coverage === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(p.checkedAt) &&
        Number.isFinite(Date.parse(p.checkedAt)),
      "Invalid list scope, coverage or checked date",
    );
    fail(
      Array.isArray(p.criteria) &&
        p.criteria.length <= 30 &&
        p.criteria.every((s) => typeof s === "string" && s.length <= 4000),
      "Invalid list criteria",
    );
    fail(
      Array.isArray(p.sourceUrls) &&
        p.sourceUrls.length <= 500 &&
        p.sourceUrls.every(
          (s) => typeof s === "string" && /^https?:\/\//.test(s),
        ),
      "Invalid list sources",
    );
    fail(
      p.sourceListingCount === null ||
        (Number.isSafeInteger(p.sourceListingCount) &&
          p.sourceListingCount >= 0),
      "Invalid directory listing count",
    );
    fail(
      Array.isArray(p.members) && p.members.length <= 10000,
      "Invalid list membership",
    );
    const seen = new Set<string>();
    for (const m of p.members) {
      fail(
        m &&
          Object.keys(m).length === 5 &&
          ["accountId", "status", "reason", "nextAction", "evidenceIds"].every(
            (k) => k in m,
          ),
        "Invalid list member shape",
      );
      fail(
        w.accounts.some((a) => a.id === m.accountId) && !seen.has(m.accountId),
        "Duplicate or out-of-workspace list account",
      );
      seen.add(m.accountId);
      fail(
        ["listed", "qualified", "candidate", "excluded"].includes(m.status) &&
          typeof m.reason === "string" &&
          typeof m.nextAction === "string",
        "Invalid list assessment",
      );
      fail(
        Array.isArray(m.evidenceIds) &&
          new Set(m.evidenceIds).size === m.evidenceIds.length &&
          m.evidenceIds.every((id) =>
            w.evidence.some(
              (e) =>
                e.id === id &&
                (e.accountId === null || e.accountId === m.accountId),
            ),
          ),
        "List evidence must belong to its account and not repeat",
      );
      fail(
        m.status !== "qualified" || m.evidenceIds.length > 0,
        "Qualified matches need evidence, not inference",
      );
    }
  }
}
