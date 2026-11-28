import {
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  forecast,
  scoreKeys,
  scores,
  stages,
  usd,
  type Company,
  type Workspace,
} from "../research/model";

type Panel =
  | "Prospects"
  | "Pipeline"
  | "Outreach"
  | "Forecast"
  | "Operating plan"
  | "Sources";
const panels: Panel[] = [
  "Prospects",
  "Pipeline",
  "Outreach",
  "Forecast",
  "Operating plan",
  "Sources",
];
const caseNames = ["Downside", "Base", "Strong"];
function Link({ value }: { value: unknown }) {
  const text = String(value ?? "Not established");
  return /^https?:\/\/\S+$/i.test(text) ? (
    <a href={text} target="_blank" rel="noreferrer">
      {text.replace(/^https?:\/\//, "")} ↗
    </a>
  ) : (
    <>{text}</>
  );
}
function Field({ label, value }: { label: string; value: unknown }) {
  return (
    <div className="rw-field">
      <dt>{label}</dt>
      <dd>
        <Link value={value} />
      </dd>
    </div>
  );
}
function inline(text: string): ReactNode[] {
  return text
    .split(
      /(\[[^\]]+\]\(https?:\/\/[^\s)]+\)|\*\*[^*]+\*\*|`[^`]+`|https?:\/\/[^\s)]+)/g,
    )
    .map((part, i) => {
      const link = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(part);
      if (link)
        return (
          <a key={i} href={link[2]} target="_blank" rel="noreferrer">
            {link[1]} ↗
          </a>
        );
      if (part.startsWith("**"))
        return <strong key={i}>{part.slice(2, -2)}</strong>;
      if (part.startsWith("`")) return <code key={i}>{part.slice(1, -1)}</code>;
      return /^https?:/.test(part) ? <Link key={i} value={part} /> : part;
    });
}
function Reader({ text }: { text: string }) {
  const lines = text.split("\n"),
    blocks: ReactNode[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (!line.trim()) continue;
    if (line.startsWith("```")) {
      const code: string[] = [];
      while (++i < lines.length && !lines[i]!.startsWith("```"))
        code.push(lines[i]!);
      blocks.push(<pre key={i}>{code.join("\n")}</pre>);
      continue;
    }
    if (/^#{1,4} /.test(line)) {
      blocks.push(<h3 key={i}>{inline(line.replace(/^#+ /, ""))}</h3>);
      continue;
    }
    if (line.startsWith("|") && lines[i + 1]?.match(/^\|[\s:|-]+\|$/)) {
      const cells = (s: string) =>
        s
          .replace(/^\||\|$/g, "")
          .split("|")
          .map((s) => s.trim());
      const header = cells(line),
        rows: string[][] = [];
      i++;
      while (lines[i + 1]?.startsWith("|")) rows.push(cells(lines[++i]!));
      blocks.push(
        <div className="rw-table-wrap" key={i}>
          <table>
            <thead>
              <tr>
                {header.map((h, j) => (
                  <th key={j}>{inline(h)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, j) => (
                <tr key={j}>
                  {r.map((v, k) => (
                    <td key={k}>{inline(v)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }
    if (/^[-*] /.test(line)) {
      const items = [line.slice(2)];
      while (/^[-*] /.test(lines[i + 1] ?? ""))
        items.push(lines[++i]!.slice(2));
      blocks.push(
        <ul key={i}>
          {items.map((s, j) => (
            <li key={j}>{inline(s)}</li>
          ))}
        </ul>,
      );
      continue;
    }
    if (/^\d+\. /.test(line)) {
      const items = [line.replace(/^\d+\. /, "")];
      while (/^\d+\. /.test(lines[i + 1] ?? ""))
        items.push(lines[++i]!.replace(/^\d+\. /, ""));
      blocks.push(
        <ol key={i}>
          {items.map((s, j) => (
            <li key={j}>{inline(s)}</li>
          ))}
        </ol>,
      );
      continue;
    }
    blocks.push(<p key={i}>{inline(line)}</p>);
  }
  return <article className="rw-reader">{blocks}</article>;
}
export function ResearchWorkspace() {
  const [data, setData] = useState<Workspace | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true);
  const [panel, setPanel] = useState<Panel>("Prospects"),
    [query, setQuery] = useState(""),
    [offer, setOffer] = useState("All offers"),
    [area, setArea] = useState("All areas"),
    [stage, setStage] = useState("All stages"),
    [sort, setSort] = useState("Commercial priority"),
    [showExcluded, setShowExcluded] = useState(false),
    [selected, setSelected] = useState("BC-001");
  const [detail, setDetail] = useState<
    "Overview" | "Evidence" | "Activity" | "All fields"
  >("Overview");
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  async function load() {
    try {
      const r = await fetch("/api/research/");
      const body = await r.json();
      if (!r.ok) throw new Error(body.error);
      setData(body);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  async function write(path: string, body: unknown, method = "PATCH") {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const r = await fetch("/api/research/" + path, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const next = await r.json();
      if (!r.ok) throw new Error(next.error);
      setData(next);
      setNotice("Saved to the local database.");
      return true;
    } catch (e) {
      setError(String(e));
      return false;
    } finally {
      setBusy(false);
    }
  }
  const weights = data?.controls
    .filter((c) => c.label.startsWith("Paid score"))
    .map((c) => c.value);
  const filtered = useMemo(
    () =>
      data?.companies
        .filter(
          (c) =>
            (showExcluded || (c.active && c.stage !== "Excluded")) &&
            (offer === "All offers" || c.primary === offer) &&
            (area === "All areas" || c.area === area) &&
            (stage === "All stages" || c.stage === stage) &&
            [
              c.company,
              c.person,
              c.area,
              c.platform,
              c.segment,
              c.primary,
              c.evidence,
            ]
              .join(" ")
              .toLowerCase()
              .includes(query.toLowerCase()),
        )
        .sort((a, b) =>
          sort === "Company name"
            ? a.company.localeCompare(b.company)
            : sort === "Pilot fit"
              ? scores(b, weights).pilot - scores(a, weights).pilot
              : scores(b, weights).commercial - scores(a, weights).commercial,
        ) ?? [],
    [data, query, offer, area, stage, sort, showExcluded],
  );
  const company = filtered.find((c) => c.id === selected) ?? filtered[0];
  if (loading)
    return (
      <main className="research-workspace">
        <p role="status">Opening the research workspace…</p>
      </main>
    );
  if (!data)
    return (
      <main className="research-workspace">
        <h1>Research workspace</h1>
        <p role="alert">{error || "No campaign imported."}</p>
        <p>
          Import the one-time workspace JSON. Your existing sales list and Loom
          are unchanged.
        </p>
        <input
          aria-label="Import research JSON"
          type="file"
          accept=".json,application/json"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (f)
              try {
                await write("import", JSON.parse(await f.text()), "POST");
              } catch (e) {
                setError(String(e));
              }
          }}
        />
        <button
          onClick={() => {
            setLoading(true);
            void load();
          }}
        >
          Retry
        </button>
      </main>
    );
  const active = data.companies.filter(
      (c) => c.active && c.stage !== "Excluded",
    ),
    relationships = new Set(active.map((c) => c.relationship)).size;
  const forecastBase = forecast(data, 1);
  return (
    <main className="research-workspace">
      <header className="rw-header">
        <div>
          <p className="rw-eyebrow">ZENITH / SALES INTELLIGENCE</p>
          <h1>
            Victoria &amp; BC<span className="rw-local">Local workspace</span>
          </h1>
          <p>One place for the businesses, the evidence, and the next move.</p>
        </div>
        <a className="rw-export" href="/api/research/export">
          Export data ↗
        </a>
      </header>
      <div className="rw-stats">
        <div>
          <strong>{relationships}</strong>
          <span>active relationships</span>
          <small>
            {data.companies.length} source records · {active.length} active
          </small>
        </div>
        <div>
          <strong>{active.filter((c) => c.primary === "Zendo").length}</strong>
          <span>Zendo prospects</span>
          <small>Free pilots · separate from paid ranking</small>
        </div>
        <div>
          <strong>{usd(forecastBase.total)}</strong>
          <span>90-day base sales model</span>
          <small>Planning hypothesis, not booked revenue</small>
        </div>
        <div>
          <strong>
            {data.source_workbooks.reduce((n, w) => n + w.sheets.length, 0)}
          </strong>
          <span>source sheets preserved</span>
          <small>Research snapshot · {data.as_of.slice(0, 10)}</small>
        </div>
      </div>
      <nav className="rw-tabs" aria-label="Research sections">
        {panels.map((p) => (
          <button
            key={p}
            aria-current={p === panel ? "page" : undefined}
            onClick={() => {
              setPanel(p);
              setNotice("");
            }}
          >
            {p}
          </button>
        ))}
      </nav>
      {error && (
        <p className="rw-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="rw-notice" role="status">
          {notice}
        </p>
      )}
      {(panel === "Prospects" || panel === "Pipeline") && (
        <>
          <div className="rw-toolbar">
            <input
              aria-label="Search prospects"
              placeholder="Search business, person, platform…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <select
              aria-label="Offer filter"
              value={offer}
              onChange={(e) => setOffer(e.target.value)}
            >
              {[
                "All offers",
                ...new Set(data.companies.map((c) => c.primary)),
              ].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
            <select
              aria-label="Area filter"
              value={area}
              onChange={(e) => setArea(e.target.value)}
            >
              {["All areas", ...new Set(data.companies.map((c) => c.area))].map(
                (v) => (
                  <option key={v}>{v}</option>
                ),
              )}
            </select>
            <select
              aria-label="Stage filter"
              value={stage}
              onChange={(e) => setStage(e.target.value)}
            >
              {["All stages", ...stages].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
            <select
              aria-label="Ranking"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              {["Commercial priority", "Pilot fit", "Company name"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
            <label className="rw-checkbox">
              <input
                type="checkbox"
                checked={showExcluded}
                onChange={(e) => setShowExcluded(e.target.checked)}
              />
              Include excluded
            </label>
          </div>
          {panel === "Pipeline" && (
            <div className="rw-pipeline">
              {stages.map((s) => {
                const items = filtered.filter((c) => c.stage === s);
                return (
                  <button
                    key={s}
                    onClick={() => setStage(stage === s ? "All stages" : s)}
                  >
                    <span>{s}</span>
                    <strong>{items.length}</strong>
                  </button>
                );
              })}
            </div>
          )}
          <div className="rw-browser">
            <section className="rw-list" aria-label="Prospect list">
              <div className="rw-list-caption">
                {filtered.length} records{" "}
                <span>
                  {sort === "Pilot fit" ? "PILOT FIT" : "COMMERCIAL PRIORITY"}
                </span>
              </div>
              {filtered.map((c) => (
                <button
                  className={
                    "rw-account " + (company?.id === c.id ? "is-selected" : "")
                  }
                  key={c.id}
                  onClick={() => {
                    setSelected(c.id);
                    setDetail("Overview");
                    setNotice("");
                  }}
                >
                  <span className="rw-monogram">
                    {c.company.slice(0, 2).toUpperCase()}
                  </span>
                  <span className="rw-account-text">
                    <strong>{c.company}</strong>
                    <small>
                      {c.area} · {c.segment}
                    </small>
                    <span>
                      <i>{c.primary}</i>
                      <em>{c.stage}</em>
                    </span>
                  </span>
                  <span className="rw-score">
                    {Math.round(
                      scores(c, weights)[
                        sort === "Pilot fit" ? "pilot" : "commercial"
                      ],
                    )}
                    <small>/100</small>
                  </span>
                </button>
              ))}
              {!filtered.length && (
                <p className="rw-empty">No matches. Try another filter.</p>
              )}
            </section>
            {company ? (
              <section className="rw-dossier" aria-label="Business dossier">
                <header>
                  <p className="rw-eyebrow">
                    {company.id} / {company.type}
                  </p>
                  <h2>{company.company}</h2>
                  <p>{company.evidence}</p>
                  <div className="rw-chips">
                    <span>{company.primary}</span>
                    <span>{company.area}</span>
                    <span>{company.evidenceStatus}</span>
                    {!company.active && (
                      <span>Excluded · historical record</span>
                    )}
                  </div>
                </header>
                <nav className="rw-detail-tabs" aria-label="Dossier sections">
                  {(
                    ["Overview", "Evidence", "Activity", "All fields"] as const
                  ).map((d) => (
                    <button
                      key={d}
                      aria-current={d === detail ? "page" : undefined}
                      onClick={() => setDetail(d)}
                    >
                      {d}
                    </button>
                  ))}
                </nav>
                {detail === "Overview" && (
                  <>
                    <div className="rw-next">
                      <small>RECOMMENDED NEXT MOVE</small>
                      <p>{company.action}</p>
                    </div>
                    <dl className="rw-fields">
                      <Field label="Public contact" value={company.person} />
                      <Field label="Contact route" value={company.contact} />
                      <Field
                        label="Buying authority"
                        value={company.personStatus}
                      />
                      <Field
                        label="Chamber relationship"
                        value={company.chamber}
                      />
                      <Field
                        label="Platform"
                        value={`${company.platform} · ${company.platformStatus}`}
                      />
                      <Field label="API access" value={company.api} />
                      <Field
                        label="Commercial value"
                        value={`${usd(company.value)} · ${company.valueMeaning}`}
                      />
                      <Field
                        label="Secondary opportunity"
                        value={company.secondary}
                      />
                    </dl>
                    <AccountForm
                      key={company.id + "-" + data.events.length}
                      company={company}
                      busy={busy}
                      save={(changes) =>
                        write(
                          "accounts/" + encodeURIComponent(company.id),
                          changes,
                        )
                      }
                    />
                  </>
                )}
                {detail === "Evidence" && (
                  <>
                    <p className="rw-callout">
                      Public platform evidence is not proof of API entitlement,
                      buying authority, or permission to contact. Unknowns
                      remain unknown until confirmed.
                    </p>
                    <dl className="rw-fields">
                      <Field
                        label="Business evidence"
                        value={company.evidence}
                      />
                      <Field label="Primary source" value={company.source} />
                      <Field label="Last checked" value={company.refreshed} />
                      <Field
                        label="Contact source"
                        value={company.contactSource}
                      />
                      <Field
                        label="Platform evidence"
                        value={company.platformEvidence}
                      />
                      <Field
                        label="Platform source"
                        value={company.platformSource}
                      />
                      <Field label="Buyer trigger" value={company.trigger} />
                      <Field
                        label="X / Burb research"
                        value={company.xStatus}
                      />
                      <Field
                        label="X source"
                        value={company.xSource || "Not established"}
                      />
                      <Field
                        label="Relationship deduplication key"
                        value={company.relationship}
                      />
                    </dl>
                  </>
                )}
                {detail === "Activity" && (
                  <div className="rw-timeline">
                    <p>Append-only changes. Original research is retained.</p>
                    {data.events
                      .filter((e) => e.company_id === company.id)
                      .reverse()
                      .map((e) => (
                        <article key={e.id}>
                          <small>
                            {new Date(e.occurred_at).toLocaleString()} ·{" "}
                            {e.kind}
                          </small>
                          <dl>
                            {Object.entries(e.payload).map(([k, v]) => (
                              <Field key={k} label={k} value={v} />
                            ))}
                          </dl>
                        </article>
                      ))}
                    {!data.events.some((e) => e.company_id === company.id) && (
                      <p>No changes or outreach recorded.</p>
                    )}
                  </div>
                )}
                {detail === "All fields" && (
                  <dl className="rw-fields">
                    {Object.entries(company).map(([k, v]) => (
                      <Field
                        key={k}
                        label={k}
                        value={
                          v === null
                            ? "Unknown"
                            : typeof v === "boolean"
                              ? v
                                ? "Yes"
                                : "No"
                              : v
                        }
                      />
                    ))}
                  </dl>
                )}
              </section>
            ) : (
              <section className="rw-dossier rw-empty">
                Select a business to view its evidence and next action.
              </section>
            )}
          </div>
        </>
      )}
      {panel === "Forecast" && (
        <Forecast
          key={"forecast-" + data.events.length}
          data={data}
          busy={busy}
          save={(changes) => write("planning", changes)}
        />
      )}
      {panel === "Outreach" && (
        <div className="rw-document">
          <p className="rw-callout">
            Draft library only. Nothing is sent from this application. Review
            the outreach basis and personalize against verified business needs.
          </p>
          {data.outreach.map((t) => (
            <details key={t.id} className="rw-template">
              <summary>{t.title}</summary>
              <Reader text={t.content} />
            </details>
          ))}
        </div>
      )}
      {panel === "Operating plan" && (
        <div className="rw-document">
          <Reader text={data.plan} />
        </div>
      )}
      {panel === "Sources" && <Sources data={data} />}
      <footer className="rw-footer">
        Private SQLite on this machine · no outreach automation · USD unless
        stated otherwise · research ≠ buyer confirmation
      </footer>
    </main>
  );
}
function AccountForm({
  company: c,
  busy,
  save,
}: {
  company: Company;
  busy: boolean;
  save: (v: Record<string, unknown>) => Promise<boolean>;
}) {
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      changes: Record<string, unknown> = {};
    for (const k of ["stage", "owner", "action", "permission", "buyerUrgency"])
      changes[k] = String(f.get(k));
    for (const k of [
      "annualRevenue",
      "expectedCustomerValue",
      "estimatedHours",
    ])
      changes[k] = f.get(k) === "" ? null : Number(f.get(k));
    changes.nextDate = f.get("nextDate") || null;
    for (const k of scoreKeys) changes[k] = Number(f.get(k));
    await save(changes);
  }
  return (
    <form className="rw-edit" onSubmit={(e) => void submit(e)}>
      <h3>Discovery &amp; next action</h3>
      <p>
        Capture what you learn. An empty financial field means unknown, not
        zero.
      </p>
      <div className="rw-form-grid">
        <label>
          Stage
          <select name="stage" defaultValue={c.stage}>
            {stages.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Owner
          <input name="owner" defaultValue={c.owner} />
        </label>
        <label>
          Next follow-up
          <input name="nextDate" type="date" defaultValue={c.nextDate ?? ""} />
        </label>
        <label>
          Buyer-confirmed urgency
          <input name="buyerUrgency" defaultValue={c.buyerUrgency} />
        </label>
        <label>
          Annual revenue (USD)
          <input
            name="annualRevenue"
            type="number"
            min="0"
            step="any"
            defaultValue={c.annualRevenue ?? ""}
            placeholder="Unknown"
          />
        </label>
        <label>
          Expected customer value (USD)
          <input
            name="expectedCustomerValue"
            type="number"
            min="0"
            step="any"
            defaultValue={c.expectedCustomerValue ?? ""}
            placeholder="Unknown"
          />
        </label>
        <label>
          Implementation hours
          <input
            name="estimatedHours"
            type="number"
            min="0"
            step="any"
            defaultValue={c.estimatedHours ?? ""}
            placeholder="Unknown"
          />
        </label>
      </div>
      <label>
        Next action
        <textarea name="action" defaultValue={c.action} />
      </label>
      <label>
        Outreach basis / permission
        <textarea name="permission" defaultValue={c.permission} />
      </label>
      <details>
        <summary>Review research scores (0–5)</summary>
        <p>
          These are prioritization judgments, not measured revenue or
          probability.
        </p>
        <div className="rw-form-grid">
          {scoreKeys.map((k) => (
            <label key={k}>
              {k}
              <input
                name={k}
                type="number"
                min="0"
                max="5"
                step="any"
                defaultValue={c[k]}
              />
            </label>
          ))}
        </div>
      </details>
      <button className="rw-primary" disabled={busy}>
        {busy ? "Saving…" : "Save business"}
      </button>
    </form>
  );
}
function Forecast({
  data,
  busy,
  save,
}: {
  data: Workspace;
  busy: boolean;
  save: (v: Record<string, unknown>) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState(data),
    [which, setWhich] = useState(
      Math.min(
        2,
        Math.max(
          0,
          (data.controls.find((c) => c.label === "Scenario selector")?.value ??
            2) - 1,
        ),
      ),
    ),
    [editing, setEditing] = useState(false);
  const f = forecast(draft, which),
    max = Math.max(...[0, 1, 2].map((i) => forecast(draft, i).total), 1);
  return (
    <div className="rw-document">
      <div className="rw-section-heading">
        <div>
          <p className="rw-eyebrow">90-DAY PLANNING MODEL</p>
          <h2>Value, capacity, and uncertainty</h2>
        </div>
        <button onClick={() => setEditing(!editing)}>
          {editing ? "Hide assumptions" : "Edit assumptions"}
        </button>
      </div>
      <p className="rw-callout">
        This is a scenario model, not a prediction or cashflow statement. Counts
        are expected values. No new acquisition, payroll, or consulting overhead
        has been invented. Cash collection timing and software costs are not yet
        established.
      </p>
      <div className="rw-scenario-picker">
        {caseNames.map((n, i) => (
          <button
            key={n}
            aria-pressed={which === i}
            onClick={() => {
              setWhich(i);
              setDraft({
                ...draft,
                controls: draft.controls.map((c) =>
                  c.label === "Scenario selector" ? { ...c, value: i + 1 } : c,
                ),
              });
            }}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="rw-forecast-stats">
        <div>
          <small>Modeled sales value</small>
          <strong>{usd(f.total)}</strong>
        </div>
        <div>
          <small>Founder hours, total</small>
          <strong>{f.hours.toFixed(1)}h</strong>
        </div>
        <div>
          <small>Sales / founder hour</small>
          <strong>{usd(f.perHour)}</strong>
        </div>
        <div>
          <small>Software cost</small>
          <strong>{f.cost === null ? "Unmeasured" : usd(f.cost)}</strong>
        </div>
      </div>
      <div className="rw-chart" aria-label="Scenario comparison">
        {caseNames.map((name, i) => {
          const row = forecast(draft, i);
          return (
            <div key={name}>
              <span>{name}</span>
              <div>
                <i style={{ width: (row.foundationValue / max) * 100 + "%" }} />
                <b style={{ width: (row.juiced / max) * 100 + "%" }} />
              </div>
              <strong>{usd(row.total)}</strong>
            </div>
          );
        })}
        <p>
          <i />
          Foundation <b />
          Juiced fees · creator compensation excluded
        </p>
      </div>
      <dl className="rw-fields">
        <Field
          label="Foundation implementations"
          value={`${f.foundations.toFixed(2)} expected · ${usd(f.foundationValue)}`}
        />
        <Field
          label="Juiced activations"
          value={`${f.activations.toFixed(2)} expected · ${usd(f.juiced)} fee revenue`}
        />
        <Field
          label="Creator compensation (pass-through)"
          value={usd(f.creatorGMV)}
        />
        <Field
          label="Free Zendo pilots"
          value={`${f.pilots.toFixed(2)} live / ${f.completedPilots.toFixed(2)} completed · $0 revenue`}
        />
        <Field
          label="Acquisition / delivery hours"
          value={`${f.acquisition.toFixed(1)} / ${f.delivery.toFixed(1)}`}
        />
        <Field
          label="Capacity warning"
          value={
            f.overCapacity
              ? `${f.overCapacity.toFixed(1)} delivery hours above capacity`
              : "Within modeled delivery capacity"
          }
        />
        <Field
          label="After software costs, before other costs"
          value={
            f.afterSoftware === null
              ? "Unknown — enter measured quantities and rates"
              : usd(f.afterSoftware)
          }
        />
        <Field
          label="Community and hosted services"
          value="Not included; offer and price not finalized"
        />
      </dl>
      {editing && (
        <form
          className="rw-assumptions"
          onSubmit={(e) => {
            e.preventDefault();
            void save({
              controls: draft.controls,
              scenarios: draft.scenarios,
              costs: draft.costs,
            });
          }}
        >
          <h3>Offer, capacity &amp; scoring controls</h3>
          <div className="rw-form-grid">
            {draft.controls.map((c, i) => (
              <label key={c.label}>
                {c.label}
                <input
                  aria-label={c.label}
                  type="number"
                  min="0"
                  step="any"
                  value={c.value}
                  readOnly={c.label === "Scenario selector"}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      controls: draft.controls.map((v, j) =>
                        i === j ? { ...v, value: Number(e.target.value) } : v,
                      ),
                    })
                  }
                />
                <small>{c.meaning}</small>
              </label>
            ))}
          </div>
          <h3>Funnel assumptions</h3>
          <p>
            Conversion rates are fractions (0.4 = 40%). Scenarios remain
            hypotheses until replaced with observed results.
          </p>
          <div className="rw-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Driver</th>
                  {caseNames.map((n) => (
                    <th key={n}>{n}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {draft.scenarios.map((s, i) => (
                  <tr key={s.label}>
                    <th scope="row">{s.label}</th>
                    {s.values.map((v, j) => (
                      <td key={j}>
                        <input
                          aria-label={`${s.label} ${caseNames[j]}`}
                          type="number"
                          min="0"
                          step="any"
                          value={v}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              scenarios: draft.scenarios.map((a, b) =>
                                b === i
                                  ? {
                                      ...a,
                                      values: a.values.map((n, k) =>
                                        k === j ? Number(e.target.value) : n,
                                      ) as [number, number, number],
                                    }
                                  : a,
                              ),
                            })
                          }
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h3>Measured software costs (USD, same 90-day period)</h3>
          <div className="rw-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Cost</th>
                  <th>Quantity</th>
                  <th>Rate per unit</th>
                  <th>Unit</th>
                </tr>
              </thead>
              <tbody>
                {draft.costs.map((c, i) => (
                  <tr key={c.label}>
                    <th scope="row">{c.label}</th>
                    {(["quantity", "rate"] as const).map((k) => (
                      <td key={k}>
                        <input
                          aria-label={`${c.label} ${k}`}
                          type="number"
                          min="0"
                          step="any"
                          placeholder="Unknown"
                          value={c[k] ?? ""}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              costs: draft.costs.map((a, j) =>
                                i === j
                                  ? {
                                      ...a,
                                      [k]:
                                        e.target.value === ""
                                          ? null
                                          : Number(e.target.value),
                                    }
                                  : a,
                              ),
                            })
                          }
                        />
                      </td>
                    ))}
                    <td>{c.unit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button className="rw-primary" disabled={busy}>
            {busy ? "Saving…" : "Save planning assumptions"}
          </button>
        </form>
      )}
    </div>
  );
}
function Sources({ data }: { data: Workspace }) {
  const [book, setBook] = useState(0),
    [sheet, setSheet] = useState(0),
    [q, setQ] = useState("");
  const w = data.source_workbooks[book],
    s = w?.sheets[sheet];
  return (
    <div className="rw-document">
      <h2>Source library</h2>
      <p>
        Every non-empty cell and formula from both workbooks is retained for
        traceability. Current business records and planning controls live in the
        application; archived formula results are not recalculated here.
      </p>
      <div className="rw-toolbar">
        <select
          aria-label="Source workbook"
          value={book}
          onChange={(e) => {
            setBook(Number(e.target.value));
            setSheet(0);
            setQ("");
          }}
        >
          {data.source_workbooks.map((w, i) => (
            <option key={w.name} value={i}>
              {w.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Source sheet"
          value={sheet}
          onChange={(e) => {
            setSheet(Number(e.target.value));
            setQ("");
          }}
        >
          {w?.sheets.map((s, i) => (
            <option key={s.name} value={i}>
              {s.name}
            </option>
          ))}
        </select>
        <input
          aria-label="Search source cells"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Find text or formula…"
        />
      </div>
      <p className="rw-source-hash">
        SHA-256: {w?.sha256} · {s?.cells.length} cells in {s?.name}
      </p>
      <div className="rw-table-wrap">
        <table>
          <thead>
            <tr>
              <th>Cell</th>
              <th>Original value / cached result</th>
              <th>Original formula</th>
            </tr>
          </thead>
          <tbody>
            {s?.cells
              .filter((c) =>
                [c.address, c.value, c.formula]
                  .join(" ")
                  .toLowerCase()
                  .includes(q.toLowerCase()),
              )
              .map((c) => (
                <tr key={c.address}>
                  <th scope="row">{c.address}</th>
                  <td>
                    <Link value={c.value} />
                  </td>
                  <td>
                    <code>{c.formula ? "=" + c.formula : "—"}</code>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
