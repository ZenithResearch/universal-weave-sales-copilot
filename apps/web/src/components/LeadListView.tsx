import { useMemo, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import type { SalesListDocument } from "@sales-copilot/contracts";
import {
  importSalesListCsv,
  type SalesListImportIssue,
} from "../sales/import-sales-list";
import { Icon } from "./Icon";
import { LeadOntologyGraph, type LeadGraphRow } from "./LeadOntologyGraph";

import { phoneNumber, type VoiceLead } from "../sales/voice";

function titleCase(value: string | null | undefined): string {
  return value
    ? value
        .replaceAll("_", " ")
        .replace(/\b\w/g, (character) => character.toUpperCase())
    : "—";
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function formatDate(value: string | null | undefined): string {
  if (!value) return "No activity";
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
  }).format(new Date(value));
}

function tagValue(
  tags: readonly string[] | undefined,
  prefix: string,
): string | null {
  const value = tags
    ?.find((tag) => tag.startsWith(`${prefix}:`))
    ?.slice(prefix.length + 1);
  return value ? titleCase(value) : null;
}

const emptySalesList: SalesListDocument = {
  schema_version: "0.1.0",
  sales_list_id: "sales-list-empty",
  organization_id: "local",
  name: "Sales list",
  motion: "Founder-led outbound discovery",
  offer: "Workflow diagnostic",
  source_system: "csv_import",
  imported_at: new Date().toISOString(),
  people: [],
  leads: [],
};

export function LeadListView({
  hidden,
  voiceBusy,
  onOpenVoice,
  onOpenLiveCall,
  onOpenProspectLists,
}: {
  hidden: boolean;
  voiceBusy: boolean;
  onOpenVoice: (lead: VoiceLead) => void;
  onOpenLiveCall: () => void;
  onOpenProspectLists?: () => void;
}) {
  const [salesList, setSalesList] = useState<SalesListDocument>(emptySalesList);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [issues, setIssues] = useState<SalesListImportIssue[]>([]);
  const [selectedLeadId, setSelectedLeadId] = useState("");
  const [listView, setListView] = useState<"graph" | "table">("graph");
  const fileInput = useRef<HTMLInputElement>(null);

  const people = useMemo(
    () => new Map(salesList.people.map((person) => [person.person_id, person])),
    [salesList],
  );
  const rows = useMemo(
    () =>
      salesList.leads
        .map((lead) => ({ lead, person: people.get(lead.person_id) }))
        .filter((row) => row.person),
    [salesList, people],
  );
  const visibleRows = rows.filter(({ lead, person }) => {
    const matchesStatus = status === "all" || lead.status === status;
    const haystack =
      `${person?.display_name} ${lead.account_name} ${person?.affiliations[0]?.role_title} ${lead.segment} ${lead.tags?.join(" ")}`.toLowerCase();
    return matchesStatus && haystack.includes(query.trim().toLowerCase());
  }) as LeadGraphRow[];
  const selected =
    rows.find(({ lead }) => lead.lead_id === selectedLeadId) ?? rows[0];
  const selectedPhone = selected?.person?.contact_points.find((point) =>
    point.type === "phone" && point.consent_classification !== "restricted" &&
    point.consent_classification !== "prohibited" && phoneNumber(point.value),
  );
  const selectedNumber = selectedPhone ? phoneNumber(selectedPhone.value) : null;
  const contactBlocked = selected?.lead.contact_policy === "restricted" || selected?.lead.contact_policy === "prohibited";
  const selectedEvidence = selected?.person?.external_refs.find((reference) =>
    reference.system.endsWith(":decisionmaker_evidence"),
  );
  const counts = salesList.leads.reduce<Record<string, number>>(
    (result, lead) => {
      result[lead.status] = (result[lead.status] ?? 0) + 1;
      return result;
    },
    {},
  );
  const policyReviewCount = salesList.leads.filter(
    (lead) => lead.contact_policy !== "allowed",
  ).length;

  async function importCsv(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    const result = importSalesListCsv(await file.text(), {
      organizationId: emptySalesList.organization_id,
      listName: file.name.replace(/\.csv$/i, ""),
      motion: "Founder-led outbound discovery",
      offer: "Workflow diagnostic",
      sourceSystem: "csv_import",
    });
    setIssues(result.issues);
    if (result.document.leads.length) {
      setSalesList(result.document);
      setSelectedLeadId(result.document.leads[0]?.lead_id ?? "");
      setQuery("");
      setStatus("all");
    }
    event.currentTarget.value = "";
  }

  return (
    <main className="workspace lead-workspace" hidden={hidden}>
      <header className="topbar lead-topbar">
        <div>
          <div className="breadcrumb">
            <span>People</span>
            <Icon name="chevron" />
            <strong>Sales list</strong>
          </div>
          <div className="title-row">
            <h1>{salesList.name}</h1>
            <span className="status-pill status-pill--accent">
              Ontology v0.2
            </span>
          </div>
          <p className="topbar-subtitle">
            Person identity stays durable; Lead state belongs to this sales
            context.
          </p>
        </div>
        <div className="topbar-actions">
          {onOpenProspectLists && (
            <button
              className="button button--quiet"
              onClick={onOpenProspectLists}
            >
              Company prospect lists
            </button>
          )}
          <a
            className="button button--quiet"
            href="/demo/sales-list-template.csv"
            download
          >
            <Icon name="download" /> CSV template
          </a>
          <button
            className="button button--primary"
            onClick={() => fileInput.current?.click()}
          >
            <Icon name="upload" /> Import sales list
          </button>
          <input
            ref={fileInput}
            className="visually-hidden"
            type="file"
            accept=".csv,text/csv"
            onChange={importCsv}
            aria-label="Import sales list CSV"
          />
        </div>
      </header>

      <section className="list-summary" aria-label="Sales list summary">
        <article>
          <span className="summary-icon summary-icon--violet">
            <Icon name="people" />
          </span>
          <div>
            <small>People</small>
            <strong>{salesList.people.length}</strong>
            <p>durable identities</p>
          </div>
        </article>
        <article>
          <span className="summary-icon summary-icon--teal">
            <Icon name="activity" />
          </span>
          <div>
            <small>Working</small>
            <strong>{counts.working ?? 0}</strong>
            <p>active lead roles</p>
          </div>
        </article>
        <article>
          <span className="summary-icon summary-icon--amber">
            <Icon name="check" />
          </span>
          <div>
            <small>Qualified</small>
            <strong>{counts.qualified ?? 0}</strong>
            <p>policy matched</p>
          </div>
        </article>
        <article>
          <span className="summary-icon summary-icon--coral">
            <Icon name="evidence" />
          </span>
          <div>
            <small>Policy review</small>
            <strong>{policyReviewCount}</strong>
            <p>not cleared to contact</p>
          </div>
        </article>
      </section>

      {issues.length ? (
        <section
          className={`import-notice ${issues.some((issue) => issue.severity === "error") ? "has-errors" : ""}`}
          aria-live="polite"
        >
          <Icon name="evidence" />
          <div>
            <strong>Import review</strong>
            <p>
              {salesList.people.length} people loaded · {issues.length} row{" "}
              {issues.length === 1 ? "issue" : "issues"}. Data remains in this
              browser session.
            </p>
          </div>
        </section>
      ) : null}

      <div className="lead-list-layout">
        <section
          className="panel lead-table-panel"
          aria-labelledby="lead-table-heading"
        >
          <div className="lead-table-toolbar">
            <div>
              <p className="eyebrow">Contextual roles</p>
              <h2 id="lead-table-heading">
                {listView === "graph" ? "Relationship graph" : "Leads"}
              </h2>
            </div>
            <div className="lead-filters">
              <div
                className="lead-view-toggle"
                role="group"
                aria-label="Lead display"
              >
                <button
                  className={listView === "graph" ? "is-active" : ""}
                  onClick={() => setListView("graph")}
                  aria-pressed={listView === "graph"}
                >
                  <Icon name="weave" /> Graph
                </button>
                <button
                  className={listView === "table" ? "is-active" : ""}
                  onClick={() => setListView("table")}
                  aria-pressed={listView === "table"}
                >
                  <Icon name="people" /> Table
                </button>
              </div>
              <label>
                <span className="visually-hidden">Search people</span>
                <Icon name="search" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.currentTarget.value)}
                  placeholder="Search people or accounts"
                />
              </label>
              <label>
                <span className="visually-hidden">Filter lead status</span>
                <select
                  value={status}
                  onChange={(event) => setStatus(event.currentTarget.value)}
                >
                  <option value="all">All statuses</option>
                  <option value="new">New</option>
                  <option value="working">Working</option>
                  <option value="qualified">Qualified</option>
                  <option value="disqualified">Disqualified</option>
                  <option value="converted">Converted</option>
                  <option value="archived">Archived</option>
                </select>
              </label>
            </div>
          </div>

          {listView === "graph" ? (
            <LeadOntologyGraph
              key={salesList.sales_list_id}
              rows={visibleRows}
              listName={salesList.name}
              selectedLeadId={selected?.lead.lead_id ?? ""}
              onSelectLead={setSelectedLeadId}
            />
          ) : (
            <div className="lead-table-scroll">
              <table className="lead-table">
                <thead>
                  <tr>
                    <th>Person</th>
                    <th>Account</th>
                    <th>Lead state</th>
                    <th>Segment</th>
                    <th>Last touch</th>
                    <th>Contact policy</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map(({ lead, person }) =>
                    person ? (
                      <tr
                        className={
                          lead.lead_id === selected?.lead.lead_id
                            ? "is-selected"
                            : ""
                        }
                        key={lead.membership_id}
                      >
                        <td>
                          <button
                            className="person-cell"
                            onClick={() => setSelectedLeadId(lead.lead_id)}
                          >
                            <span>{initials(person.display_name)}</span>
                            <div>
                              <strong>{person.display_name}</strong>
                              <small>
                                {person.affiliations[0]?.role_title ??
                                  "Role not supplied"}
                              </small>
                            </div>
                          </button>
                        </td>
                        <td>
                          <strong>{lead.account_name ?? "Independent"}</strong>
                          <small>{lead.source}</small>
                        </td>
                        <td>
                          <span
                            className={`lead-state lead-state--${lead.status}`}
                          >
                            {titleCase(lead.status)}
                          </span>
                        </td>
                        <td>
                          <strong>{titleCase(lead.segment)}</strong>
                          {tagValue(lead.tags, "research-priority") ? (
                            <small>
                              Research priority{" "}
                              {tagValue(lead.tags, "research-priority")}
                            </small>
                          ) : null}
                        </td>
                        <td>{formatDate(lead.last_contacted_at)}</td>
                        <td>
                          <span
                            className={`policy-state policy-state--${lead.contact_policy}`}
                          >
                            <i />
                            {titleCase(lead.contact_policy)}
                          </span>
                        </td>
                      </tr>
                    ) : null,
                  )}
                </tbody>
              </table>
              {!visibleRows.length ? (
                <div className="table-empty">No people match this view.</div>
              ) : null}
            </div>
          )}
        </section>

        <aside
          className="person-detail"
          aria-label="Selected Person and Lead context"
        >
          {selected?.person ? (
            <>
              <section className="person-card">
                <div className="person-card-head">
                  <span className="person-avatar">
                    {initials(selected.person.display_name)}
                  </span>
                  <div>
                    <p className="eyebrow">Canonical Person</p>
                    <h2>{selected.person.display_name}</h2>
                    <span>
                      {selected.person.affiliations[0]?.role_title ??
                        "Role not supplied"}
                    </span>
                  </div>
                </div>
                <dl>
                  <div>
                    <dt>Person ID</dt>
                    <dd>{selected.person.person_id}</dd>
                  </div>
                  <div>
                    <dt>Account</dt>
                    <dd>{selected.lead.account_name ?? "—"}</dd>
                  </div>
                  <div>
                    <dt>Contact</dt>
                    <dd>
                      {selected.person.contact_points[0]?.value ??
                        "Not supplied"}
                    </dd>
                  </div>
                  <div>
                    <dt>Source</dt>
                    <dd>
                      {selected.person.external_refs[0]?.system ??
                        selected.lead.source}
                    </dd>
                  </div>
                  <div>
                    <dt>Evidence</dt>
                    <dd>
                      {selectedEvidence ? (
                        <a
                          href={selectedEvidence.id}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Open source
                        </a>
                      ) : (
                        "Not supplied"
                      )}
                    </dd>
                  </div>
                </dl>
              </section>

              <section className="ontology-card">
                <div className="ontology-card-head">
                  <div>
                    <p className="eyebrow">Published vocabulary</p>
                    <h3>Identity map</h3>
                  </div>
                  <span>v0.2</span>
                </div>
                <div className="ontology-chain">
                  <div>
                    <span className="ontology-node ontology-node--lead">
                      <Icon name="activity" />
                    </span>
                    <p>
                      <strong>Lead</strong>
                      <small>{titleCase(selected.lead.status)}</small>
                    </p>
                  </div>
                  <span className="ontology-edge">
                    <b>is_a</b>
                    <Icon name="arrow" />
                  </span>
                  <div>
                    <span className="ontology-node ontology-node--person">
                      <Icon name="user" />
                    </span>
                    <p>
                      <strong>Person</strong>
                      <small>durable identity</small>
                    </p>
                  </div>
                </div>
                <ul>
                  <li>
                    <span />
                    Lead for{" "}
                    <strong>
                      {selected.lead.account_name ?? "no account"}
                    </strong>
                  </li>
                  <li>
                    <span />
                    In <strong>{salesList.name}</strong>
                  </li>
                  <li>
                    <span />
                    Qualification{" "}
                    <strong>
                      {tagValue(selected.lead.tags, "qualification") ??
                        titleCase(selected.lead.status)}
                    </strong>
                  </li>
                  <li>
                    <span />
                    Evidence confidence{" "}
                    <strong>
                      {tagValue(selected.lead.tags, "evidence-confidence") ??
                        "Not supplied"}
                    </strong>
                  </li>
                  <li>
                    <span />
                    Contact policy{" "}
                    <strong>{titleCase(selected.lead.contact_policy)}</strong>
                  </li>
                </ul>
              </section>

              <section className="start-call-card" aria-label="Lead calling">
                <div>
                  <span className="spark-icon"><Icon name="calls" /></span>
                  <div>
                    <strong>Phone call</strong>
                    <p>{contactBlocked ? "This lead’s contact policy blocks calling." : selectedNumber ?? "No callable phone number."}</p>
                  </div>
                </div>
                <button className="button button--primary"
                  disabled={!voiceBusy && (!selectedNumber || contactBlocked)}
                  onClick={() => {
                    if (voiceBusy) {
                      onOpenLiveCall();
                    } else if (selectedNumber && selected.person) {
                      onOpenVoice({
                        listId: salesList.sales_list_id, leadId: selected.lead.lead_id,
                        personId: selected.person.person_id, name: selected.person.display_name,
                        number: selectedNumber, policy: selected.lead.contact_policy,
                      });
                    }
                  }}>
                  {voiceBusy ? "Return to call" : "Call lead"} <Icon name="arrow" />
                </button>
              </section>

              <section className="start-call-card">
                <div>
                  <span className="spark-icon">
                    <Icon name="spark" />
                  </span>
                  <div>
                    <strong>Open the mock live call</strong>
                    <p>
                      Synthetic audio drives Maya Kim's live transcript and
                      read-only loom.
                    </p>
                  </div>
                </div>
                <button
                  className="button button--primary"
                  onClick={onOpenLiveCall}
                >
                  {voiceBusy ? "Return to call" : "Open demo call"} <Icon name="arrow" />
                </button>
              </section>
            </>
          ) : null}
        </aside>
      </div>

      <footer className="audit-strip lead-audit">
        <span>
          <Icon name="clock" /> Session-only import
        </span>
        <span>{salesList.source_system}</span>
        <span>{salesList.motion}</span>
        <span>{salesList.offer}</span>
        <span>Lead is_a Person</span>
        <span>No contact authorization inferred</span>
      </footer>
    </main>
  );
}
