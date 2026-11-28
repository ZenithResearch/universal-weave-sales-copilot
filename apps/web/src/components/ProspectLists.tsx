import { useState } from "react";
import { isProspectList, type ProspectList } from "../sales/prospect-lists";
import type { Account, SalesWorkspace } from "../sales/model";
import {
  consultingFit,
  orderProspects,
  fitDimensions,
} from "../sales/consulting-fit";
const labels = {
  listed: "Directory-listed",
  qualified: "Criteria matched",
  candidate: "Needs verification",
  excluded: "Excluded",
};
export function ProspectLists({
  data,
  openAccount,
}: {
  data: SalesWorkspace;
  openAccount: (id: string) => void;
}) {
  const lists = data.documents.filter(isProspectList);
  const [selection, setSelection] = useState(
    new URLSearchParams(location.search).get("prospectList") ??
      lists[0]?.id ??
      "",
  );
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState<"recommended" | "name" | "fit">(
    "recommended",
  );
  const list = lists.find((l) => l.id === selection) ?? lists[0];
  const accounts = new Map(data.accounts.map((a) => [a.id, a]));
  function select(l: ProspectList) {
    setSelection(l.id);
    setSearch("");
    setStatus("");
    setPage(0);
    setSort("recommended");
    const url = new URL(location.href);
    url.searchParams.set("prospectList", l.id);
    history.replaceState({}, "", url);
  }
  const members = orderProspects(
    list?.payload.members ?? [],
    accounts,
    sort,
  ).filter((m) => {
    const a = accounts.get(m.accountId);
    return (
      a &&
      (!status || m.status === status) &&
      [
        a.name,
        a.industry,
        a.location,
        m.reason,
        a.fields.consultingProposedOutcome,
        a.fields.consultingVerificationGaps,
      ]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase())
    );
  });
  const hasRanking = list?.payload.members.some(
    (m) => consultingFit(accounts.get(m.accountId)) !== null,
  );
  const amount = (a: Account) =>
    typeof a.fields.researchRevenueAmount === "number"
      ? `${a.fields.researchRevenueCurrency ?? "Currency unknown"} ${a.fields.researchRevenueAmount.toLocaleString()}`
      : "Unknown";
  return (
    <section className="prospect-lists">
      <p className="rw-eyebrow">COMPANY RESEARCH · SOURCED LIST MEMBERSHIP</p>
      <h2>Prospect lists</h2>
      <p>
        Directory inclusion is not buying intent. A candidate is not a verified
        match. Company accounts remain separate from Person identities and
        call-ready Leads.
      </p>
      <div className="pl-cards">
        {lists.map((l) => (
          <button
            key={l.id}
            onClick={() => select(l)}
            aria-current={list?.id === l.id ? "true" : undefined}
          >
            <strong>{l.title}</strong>
            <span>{l.payload.members.length.toLocaleString()} accounts</span>
            <small>
              {l.payload.members.filter((m) => m.status === "qualified").length}{" "}
              criteria matched ·{" "}
              {l.payload.members.filter((m) => m.status === "candidate").length}{" "}
              to verify
            </small>
          </button>
        ))}
      </div>
      {!list ? (
        <p className="rw-empty">No prospect lists imported yet.</p>
      ) : (
        <section className="rw-document">
          <h3>{list.title}</h3>
          <p>{list.payload.scope}</p>
          <ul>
            {list.payload.criteria.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <p className="rw-callout">
            {list.payload.coverage} · Checked {list.payload.checkedAt}
            {list.payload.sourceListingCount !== null
              ? ` · ${list.payload.sourceListingCount.toLocaleString()} source listings`
              : ""}
          </p>
          <details>
            <summary>Source coverage & methodology</summary>
            <p>{list.content}</p>
            {list.payload.sourceUrls.map((url) => (
              <p key={url}>
                <a href={url} target="_blank" rel="noreferrer">
                  {url}
                </a>
              </p>
            ))}
          </details>
          {hasRanking && (
            <p className="rw-callout">
              Consulting fit is an analyst hypothesis, not buying intent or a
              probability of closing. Scores cover process fit, decision
              structure, bounded setup scope and measurable benefit (0–5 each).
              Eligibility and evidence confidence remain separate. ERP is
              optional context—not a requirement, exclusion or scoring input.
            </p>
          )}
          <div className="rw-toolbar">
            <input
              aria-label="Search prospect list"
              placeholder="Business, municipality, category…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
            />
            <select
              aria-label="Qualification filter"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(0);
              }}
            >
              <option value="">All assessments</option>
              {Object.entries(labels).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
            <select
              aria-label="Prospect sort order"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as typeof sort);
                setPage(0);
              }}
            >
              <option value="recommended">Recommended order</option>
              <option value="fit">Consulting fit: highest first</option>
              <option value="name">Business name: A–Z</option>
            </select>
            <span>{members.length.toLocaleString()} matching accounts</span>
          </div>
          <div className="rw-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Business / area</th>
                  <th>Assessment</th>
                  {hasRanking && (
                    <th>Consulting fit / proposed starting point</th>
                  )}
                  <th>Revenue / team / optional software context</th>
                  <th>Evidence & next step</th>
                </tr>
              </thead>
              <tbody>
                {members.slice(page * 75, (page + 1) * 75).map((m) => {
                  const a = accounts.get(m.accountId)!;
                  return (
                    <tr key={m.accountId}>
                      <td>
                        <button
                          className="pl-name"
                          onClick={() => openAccount(a.id)}
                        >
                          {a.name}
                        </button>
                        <small>
                          {a.location} · {a.industry}
                        </small>
                        {a.website && (
                          <a href={a.website} target="_blank" rel="noreferrer">
                            Website ↗
                          </a>
                        )}
                      </td>
                      <td>
                        <span className={"pl-status pl-" + m.status}>
                          {labels[m.status]}
                        </span>
                        <p>{m.reason}</p>
                        {a.fields.consultingEvidenceConfidence && (
                          <small>
                            Evidence confidence:{" "}
                            {String(a.fields.consultingEvidenceConfidence)}
                          </small>
                        )}
                      </td>
                      {hasRanking && (
                        <td>
                          {consultingFit(a) === null ? (
                            <span>Not assessed</span>
                          ) : (
                            <>
                              <strong>
                                {consultingFit(a)} / 20 · analyst fit
                              </strong>
                              <small>
                                {fitDimensions
                                  .map(
                                    (d) =>
                                      `${d}: ${a.fields[`consultingFit${d}`]}/5`,
                                  )
                                  .join(" · ")}
                              </small>
                              <p>
                                {String(a.fields.consultingFitRationale ?? "")}
                              </p>
                              <strong>
                                Proposed outcome—not a confirmed need
                              </strong>
                              <p>
                                {String(
                                  a.fields.consultingProposedOutcome ??
                                    "Not assessed",
                                )}
                              </p>
                              <small>
                                {String(
                                  a.fields.consultingRecommendedMotion ??
                                    "Discovery first",
                                )}
                              </small>
                            </>
                          )}
                        </td>
                      )}
                      <td>
                        <strong>{amount(a)}</strong>
                        <small>
                          {String(
                            a.fields.researchRevenueStatus ??
                              "Revenue not researched",
                          )}
                          {a.fields.researchRevenueYear
                            ? " · " + a.fields.researchRevenueYear
                            : ""}
                        </small>
                        <p>
                          Employees:{" "}
                          {String(a.fields.researchEmployeeCount ?? "Unknown")}
                        </p>
                        <small>
                          {String(
                            a.fields.researchEmployeeStatus ??
                              "Count not verified",
                          )}
                        </small>
                        {a.fields.researchERP && (
                          <>
                            <p>
                              Software context: {String(a.fields.researchERP)}
                            </p>
                            <small>
                              {String(
                                a.fields.researchERPStatus ?? "Not researched",
                              )}
                            </small>
                          </>
                        )}
                      </td>
                      <td>
                        {a.fields.consultingVerificationGaps && (
                          <>
                            <strong>Still to verify</strong>
                            <p>
                              {String(
                                a.fields.consultingVerificationSummary ??
                                  "Eligibility, current entity, sponsor and baseline remain to confirm.",
                              )}
                            </p>
                            <details>
                              <summary>Qualification questions</summary>
                              <ul>
                                {String(a.fields.consultingVerificationGaps)
                                  .split("\n")
                                  .filter(Boolean)
                                  .map((g) => (
                                    <li key={g}>{g}</li>
                                  ))}
                              </ul>
                            </details>
                          </>
                        )}
                        <p>{m.nextAction}</p>
                        {m.evidenceIds.map((id) => {
                          const e = data.evidence.find((e) => e.id === id);
                          return e ? (
                            <details key={id}>
                              <summary>{e.title}</summary>
                              <p>{e.text}</p>
                              <a href={e.url} target="_blank" rel="noreferrer">
                                Source ↗
                              </a>
                            </details>
                          ) : null;
                        })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="rw-toolbar">
            <button disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
              Previous page
            </button>
            <span>
              Page {page + 1} / {Math.max(1, Math.ceil(members.length / 75))}
            </span>
            <button
              disabled={(page + 1) * 75 >= members.length}
              onClick={() => setPage((p) => p + 1)}
            >
              Next page
            </button>
          </div>
        </section>
      )}
    </section>
  );
}
