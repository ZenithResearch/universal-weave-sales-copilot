import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { SalesRichText } from "./SalesRichText";
import { EmailDraftZone } from "./EmailDraftZone";
import { ProspectLists } from "./ProspectLists";
import {
  evaluateForecast,
  money,
  priority,
  type Account,
  type Collection,
  type Contact,
  type Document,
  type SalesRecord,
  type IdentityUpdate,
  type CanonicalPersonRecord,
  type Fields,
  type Opportunity,
  type SalesWorkspace,
  type Settings,
} from "../sales/model";
type Business = SalesWorkspace["business"];
type Save = (
  collection: Collection,
  record: SalesRecord,
  create: boolean,
  identity?: IdentityUpdate,
) => Promise<boolean>;
const tabs = [
  "Prospect lists",
  "Accounts",
  "Pipeline",
  "Contacts",
  "Email drafts",
  "Forecast",
  "Library",
  "Activity",
  "Ontology",
  "Setup",
] as const;
const id = () => crypto.randomUUID();
const str = (f: FormData, k: string) => String(f.get(k) ?? "");
const num = (f: FormData, k: string) =>
  f.get(k) === "" || f.get(k) === null ? null : Number(f.get(k));
function Form({
  onSubmit,
  children,
  className = "rw-edit",
}: {
  onSubmit: (f: FormData) => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <form
      className={className}
      onSubmit={(e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        onSubmit(new FormData(e.currentTarget));
      }}
    >
      {children}
    </form>
  );
}
function Value({ value }: { value: unknown }) {
  const text =
    value === null || value === undefined ? "Unknown" : String(value);
  return /^https?:\/\/\S+$/i.test(text) ? (
    <a href={text} target="_blank" rel="noreferrer">
      {text} ↗
    </a>
  ) : (
    <>{text}</>
  );
}
function CustomFields({
  data,
  entity,
  values,
}: {
  data: SalesWorkspace;
  entity: "accounts" | "contacts" | "opportunities";
  values: Fields;
}) {
  return (
    <>
      {data.settings.customFields
        .filter((f) => f.entity === entity)
        .map((f) => (
          <label key={f.id}>
            {f.label}
            {f.type === "boolean" ? (
              <select
                name={"custom-" + f.id}
                defaultValue={
                  values[f.id] === null || values[f.id] === undefined
                    ? ""
                    : String(values[f.id])
                }
              >
                <option value="">Unknown</option>
                <option value="true">Yes</option>
                <option value="false">No</option>
              </select>
            ) : (
              <input
                name={"custom-" + f.id}
                type={f.type === "number" ? "number" : "text"}
                step="any"
                defaultValue={String(values[f.id] ?? "")}
              />
            )}
          </label>
        ))}
    </>
  );
}
function custom(
  f: FormData,
  data: SalesWorkspace,
  entity: "accounts" | "contacts" | "opportunities",
  old: Fields,
): Fields {
  const values = { ...old };
  for (const d of data.settings.customFields.filter(
    (d) => d.entity === entity,
  )) {
    const value = str(f, "custom-" + d.id);
    values[d.id] =
      value === ""
        ? null
        : d.type === "number"
          ? Number(value)
          : d.type === "boolean"
            ? value === "true"
            : value;
  }
  return values;
}
export function BusinessWorkspace() {
  const mainRef = useRef<HTMLElement>(null);
  const emailDirty = useRef(false);
  const discardEmail = () =>
    !emailDirty.current ||
    window.confirm("Discard unsaved email edits before leaving this draft?");
  const [businesses, setBusinesses] = useState<Business[]>([]),
    [selected, setSelected] = useState(""),
    [data, setData] = useState<SalesWorkspace | null>(null),
    [initializing, setInitializing] = useState(true),
    [loading, setLoading] = useState(false),
    [creating, setCreating] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [tab, setTab] = useState<(typeof tabs)[number]>(() =>
      new URLSearchParams(location.search).get("section") === "lists"
        ? "Prospect lists"
        : "Accounts",
    ),
    [query, setQuery] = useState(""),
    [campaign, setCampaign] = useState(""),
    [offer, setOffer] = useState(""),
    [stage, setStage] = useState(""),
    [profile, setProfile] = useState(""),
    [archived, setArchived] = useState(false),
    [accountId, setAccountId] = useState(""),
    [adding, setAdding] = useState(false),
    [detail, setDetail] = useState("Overview");
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [tab, selected]);
  async function request(path: string, method = "GET", body?: unknown) {
    const r = await fetch("/api/sales" + path, {
      method,
      ...(body === undefined
        ? {}
        : {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }),
    });
    const result = await r.json();
    if (!r.ok) throw new Error(result.error ?? "Sales request failed");
    return result;
  }
  async function index() {
    const result = await request("");
    setBusinesses(result.workspaces);
    return result.workspaces as Business[];
  }
  useEffect(() => {
    let alive = true;
    void index()
      .then((list) => {
        if (!alive) return;
        const wanted = new URLSearchParams(location.search).get("workspace");
        setSelected(
          list.some((b) => b.id === wanted) ? wanted! : (list[0]?.id ?? ""),
        );
      })
      .catch((e) => setError(String(e)))
      .finally(() => setInitializing(false));
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (!selected) {
      setData(null);
      return;
    }
    let alive = true;
    setLoading(true);
    setData(null);
    setError("");
    void request("/workspaces/" + encodeURIComponent(selected))
      .then((w) => {
        if (alive) {
          setData(w);
          setProfile(w.settings.scoreProfiles[0]?.id ?? "");
        }
      })
      .catch((e) => {
        if (alive) setError(String(e));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    const url = new URL(location.href);
    url.searchParams.set("workspace", selected);
    history.replaceState({}, "", url);
    return () => {
      alive = false;
    };
  }, [selected]);
  async function mutate(path: string, method: string, body: unknown) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const w = await request(path, method, body);
      setData(w);
      await index();
      if (w.business.id !== selected) setSelected(w.business.id);
      setNotice("Saved locally.");
      return true;
    } catch (e) {
      setError(String(e));
      return false;
    } finally {
      setBusy(false);
    }
  }
  const save: Save = async (collection, record, create, identity) => {
    if (!data) return false;
    const saved = await mutate(
      "/workspaces/" + data.business.id + "/records/" + collection,
      create ? "POST" : "PUT",
      { record, identity, revision: data.revision },
    );
    if (saved && create && collection === "accounts") {
      setAdding(false);
      setAccountId(record.id);
      setDetail("Overview");
    }
    return saved;
  };
  const settings = async (value: Settings) => {
    if (data)
      await mutate("/workspaces/" + data.business.id + "/settings", "PUT", {
        settings: value,
        revision: data.revision,
      });
  };
  const scoreProfile = data?.settings.scoreProfiles.find(
    (p) => p.id === profile,
  );
  const matches = (o: Opportunity, includeStage = true) =>
    (!campaign || o.campaignId === campaign) &&
    (!offer || o.offerId === offer) &&
    (!includeStage || !stage || o.stageId === stage);
  const accounts = useMemo(
    () =>
      data?.accounts
        .filter(
          (a) =>
            (archived || !a.archived) &&
            (!query ||
              [
                a.name,
                a.industry,
                a.location,
                JSON.stringify(a.fields),
                ...data.contacts
                  .filter((c) => c.accountId === a.id)
                  .map((c) => c.name),
              ]
                .join(" ")
                .toLowerCase()
                .includes(query.toLowerCase())) &&
            ((!campaign && !offer && !stage) ||
              data.opportunities.some(
                (o) => o.accountId === a.id && matches(o),
              )),
        )
        .sort((a, b) => {
          const score = (a: Account) =>
            Math.max(
              -1,
              ...data.opportunities
                .filter((o) => o.accountId === a.id && matches(o))
                .map((o) =>
                  scoreProfile ? (priority(o, scoreProfile) ?? -1) : -1,
                ),
            );
          return score(b) - score(a) || a.name.localeCompare(b.name);
        }) ?? [],
    [data, query, campaign, offer, stage, archived, scoreProfile],
  );
  const account = accounts.find((a) => a.id === accountId) ?? accounts[0];
  const format = (n: number) => money(n, data!.business.currency);
  async function importFile(file: File | undefined) {
    if (!file || !discardEmail()) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (await mutate("/import", "POST", parsed)) {
        setCreating(false);
        setTab("Accounts");
        resetFilters();
      }
    } catch (e) {
      setError(String(e));
    }
  }
  function resetFilters() {
    setQuery("");
    setCampaign("");
    setOffer("");
    setStage("");
    setArchived(false);
    setAccountId("");
    setAdding(false);
    setDetail("Overview");
  }
  function switchBusiness(value: string) {
    if (!discardEmail()) return;
    setSelected(value);
    setNotice("");
    setTab("Accounts");
    resetFilters();
  }
  return (
    <main ref={mainRef} className="research-workspace business-workspace">
      <header className="rw-header">
        <div>
          <p className="rw-eyebrow">WEAVE / SALES WORKSPACE</p>
          <h1>
            {data?.business.name ?? "Your sales workspace"}
            <span className="rw-local">Private · local</span>
          </h1>
          <p>
            Accounts, relationships, evidence, and the next move. Built around
            your business.
          </p>
        </div>
        <div className="sw-actions">
          <select
            aria-label="Business workspace"
            disabled={busy || initializing}
            value={selected}
            onChange={(e) => switchBusiness(e.target.value)}
          >
            {!businesses.length && <option value="">No business yet</option>}
            {businesses.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} · {b.currency}
              </option>
            ))}
          </select>
          <button
            disabled={busy}
            onClick={() => {
              if (discardEmail()) setCreating(!creating);
            }}
          >
            {creating ? "Cancel" : "New business"}
          </button>
          <label className="sw-upload">
            Import workspace
            <input
              type="file"
              accept="application/json,.json"
              disabled={busy}
              onChange={(e) => {
                void importFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          {data && (
            <a
              className="rw-export"
              href={"/api/sales/workspaces/" + data.business.id + "/export"}
            >
              Export JSON ↗
            </a>
          )}
        </div>
      </header>
      {error && (
        <p className="rw-error" role="alert">
          {error}{" "}
          <button
            onClick={() => {
              if (!discardEmail()) return;
              if (selected) {
                setData(null);
                setLoading(true);
                void request("/workspaces/" + selected)
                  .then(setData)
                  .catch((e) => setError(String(e)))
                  .finally(() => setLoading(false));
              } else void index();
            }}
          >
            Reload current data
          </button>
        </p>
      )}
      {notice && (
        <p className="rw-notice" role="status">
          {notice}
        </p>
      )}
      {(creating || (!initializing && !loading && !businesses.length)) && (
        <section className="rw-document sw-welcome">
          <p className="rw-eyebrow">START WITH YOUR BUSINESS</p>
          <h2>A clean workspace. Your offers. Your market.</h2>
          <p>
            No sector, city, sales motion, or pricing model is assumed. Create
            your business, then add accounts, contacts, offers, and
            opportunities. You can customize the pipeline, scoring, fields, and
            forecast at any point.
          </p>
          <Form
            className="sw-onboarding"
            onSubmit={(f) => {
              void mutate("/workspaces", "POST", {
                name: str(f, "name"),
                currency: str(f, "currency").toUpperCase(),
              }).then((ok) => {
                if (ok) {
                  setCreating(false);
                  resetFilters();
                  setTab("Setup");
                }
              });
            }}
          >
            <div className="rw-form-grid">
              <label>
                Business name
                <input
                  name="name"
                  required
                  maxLength={200}
                  placeholder="Your business"
                />
              </label>
              <label>
                Reporting currency
                <input
                  name="currency"
                  required
                  pattern="[A-Za-z]{3}"
                  minLength={3}
                  maxLength={3}
                  defaultValue="USD"
                  placeholder="USD, CAD, EUR…"
                />
              </label>
            </div>
            <p>
              All monetary values in a workspace use this currency. No automatic
              currency conversion.
            </p>
            <button className="rw-primary" disabled={busy}>
              Create business workspace
            </button>
          </Form>
        </section>
      )}
      {(initializing || loading) && <p role="status">Opening workspace…</p>}
      {data && !loading && !creating && (
        <>
          <div className="rw-stats">
            <div>
              <strong>{data.accounts.filter((a) => !a.archived).length}</strong>
              <span>active accounts</span>
              <small>
                {
                  new Set(
                    data.accounts
                      .filter((a) => !a.archived)
                      .map((a) => a.relationshipId || a.id),
                  ).size
                }{" "}
                distinct relationships
              </small>
            </div>
            <div>
              <strong>{data.contacts.length}</strong>
              <span>contact records</span>
              <small>Identity and contact permission kept separate</small>
            </div>
            <div>
              <strong>
                {
                  data.opportunities.filter(
                    (o) =>
                      data.settings.stages.find((s) => s.id === o.stageId)
                        ?.kind === "open",
                  ).length
                }
              </strong>
              <span>open opportunities</span>
              <small>Multiple offers and campaigns per account</small>
            </div>
            <div>
              <strong>{data.campaigns.length}</strong>
              <span>campaigns</span>
              <small>
                {data.offers.length} offers · {data.business.currency} ·
                revision {data.revision}
              </small>
            </div>
          </div>
          <nav className="rw-tabs" aria-label="Sales workspace sections">
            {tabs.map((t) => (
              <button
                key={t}
                aria-current={t === tab ? "page" : undefined}
                onClick={() => {
                  if (t !== tab && !discardEmail()) return;
                  setTab(t);
                  setAdding(false);
                  setNotice("");
                }}
              >
                {t}
              </button>
            ))}
          </nav>
          {(tab === "Accounts" || tab === "Pipeline") && (
            <>
              <div className="rw-toolbar">
                <input
                  aria-label="Search accounts"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search accounts, contacts, platforms…"
                />
                <select
                  aria-label="Campaign filter"
                  value={campaign}
                  onChange={(e) => setCampaign(e.target.value)}
                >
                  <option value="">All campaigns</option>
                  {data.campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Offer filter"
                  value={offer}
                  onChange={(e) => setOffer(e.target.value)}
                >
                  <option value="">All offers</option>
                  {data.offers.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Stage filter"
                  value={stage}
                  onChange={(e) => setStage(e.target.value)}
                >
                  <option value="">All stages</option>
                  {data.settings.stages.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Scoring profile"
                  value={profile}
                  onChange={(e) => setProfile(e.target.value)}
                >
                  <option value="">Alphabetical · no score</option>
                  {data.settings.scoreProfiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <label className="rw-checkbox">
                  <input
                    type="checkbox"
                    checked={archived}
                    onChange={(e) => setArchived(e.target.checked)}
                  />
                  Archived
                </label>
                <button
                  className="rw-primary"
                  onClick={() => setAdding(!adding)}
                >
                  {adding ? "Cancel" : "Add account"}
                </button>
              </div>
              {adding && (
                <section className="rw-document">
                  <AccountEditor
                    key={"new-" + data.revision}
                    data={data}
                    save={save}
                    busy={busy}
                  />
                </section>
              )}
              {tab === "Accounts" && (
                <div className="rw-browser">
                  <section className="rw-list" aria-label="Account list">
                    <div className="rw-list-caption">
                      {accounts.length} accounts
                      <span>{scoreProfile?.name ?? "ACCOUNT NAME"}</span>
                    </div>
                    {accounts.map((a) => {
                      const opportunities = data.opportunities.filter(
                          (o) => o.accountId === a.id && matches(o),
                        ),
                        score = scoreProfile
                          ? Math.max(
                              -1,
                              ...opportunities.map(
                                (o) => priority(o, scoreProfile) ?? -1,
                              ),
                            )
                          : -1;
                      return (
                        <button
                          className={
                            "rw-account " +
                            (account?.id === a.id ? "is-selected" : "")
                          }
                          key={a.id}
                          onClick={() => {
                            setAccountId(a.id);
                            setDetail("Overview");
                            setNotice("");
                          }}
                        >
                          <span className="rw-monogram">
                            {a.name.slice(0, 2).toUpperCase()}
                          </span>
                          <span className="rw-account-text">
                            <strong>{a.name}</strong>
                            <small>
                              {[a.location, a.industry]
                                .filter(Boolean)
                                .join(" · ") || "Add business context"}
                            </small>
                            <span>
                              <i>
                                {opportunities.length} opportunit
                                {opportunities.length === 1 ? "y" : "ies"}
                              </i>
                              <em>
                                {a.archived
                                  ? "Archived"
                                  : (data.offers.find(
                                      (o) => o.id === opportunities[0]?.offerId,
                                    )?.name ?? "Unassigned offer")}
                              </em>
                            </span>
                          </span>
                          <span className="rw-score">
                            {score < 0 ? "—" : Math.round(score)}
                            <small>{score < 0 ? "unscored" : "/100"}</small>
                          </span>
                        </button>
                      );
                    })}
                    {!accounts.length && (
                      <p className="rw-empty">
                        No accounts match. Add your first account or clear the
                        filters.
                      </p>
                    )}
                  </section>
                  {account ? (
                    <section
                      className="rw-dossier"
                      aria-label="Account dossier"
                    >
                      <header>
                        <p className="rw-eyebrow">
                          {account.industry || "BUSINESS ACCOUNT"} /{" "}
                          {account.location || "LOCATION NOT SET"}
                        </p>
                        <h2>{account.name}</h2>
                        <p>
                          <Value
                            value={account.website || "No website recorded"}
                          />
                        </p>
                        <div className="rw-chips">
                          <span>
                            {
                              data.contacts.filter(
                                (c) => c.accountId === account.id,
                              ).length
                            }{" "}
                            contacts
                          </span>
                          <span>
                            {
                              data.opportunities.filter(
                                (o) => o.accountId === account.id,
                              ).length
                            }{" "}
                            opportunities
                          </span>
                          <span>
                            {
                              data.evidence.filter(
                                (e) => e.accountId === account.id,
                              ).length
                            }{" "}
                            evidence records
                          </span>
                        </div>
                      </header>
                      <nav
                        className="rw-detail-tabs"
                        aria-label="Account sections"
                      >
                        {[
                          "Overview",
                          "Opportunities",
                          "Contacts",
                          "Evidence",
                          "Fields",
                        ].map((d) => (
                          <button
                            key={d}
                            aria-current={detail === d ? "page" : undefined}
                            onClick={() => setDetail(d)}
                          >
                            {d}
                          </button>
                        ))}
                      </nav>
                      {detail === "Overview" && (
                        <>
                          <div className="rw-next">
                            <small>NEXT MOVES</small>
                            {data.opportunities
                              .filter((o) => o.accountId === account.id)
                              .map((o) => (
                                <p key={o.id}>
                                  <strong>{o.title}</strong>
                                  <br />
                                  {o.nextAction || "No next action recorded"}
                                  {o.nextDate ? " · " + o.nextDate : ""}
                                </p>
                              ))}
                            {!data.opportunities.some(
                              (o) => o.accountId === account.id,
                            ) && (
                              <p>
                                Create an opportunity when there is a specific
                                sales motion to track.
                              </p>
                            )}
                          </div>
                          <AccountEditor
                            key={account.id + "-" + data.revision}
                            data={data}
                            account={account}
                            save={save}
                            busy={busy}
                          />
                        </>
                      )}
                      {detail === "Opportunities" && (
                        <>
                          {data.opportunities
                            .filter((o) => o.accountId === account.id)
                            .map((o) => (
                              <details
                                className="rw-template"
                                key={o.id + "-" + data.revision}
                              >
                                <summary>
                                  {o.title} ·{" "}
                                  {
                                    data.settings.stages.find(
                                      (s) => s.id === o.stageId,
                                    )?.name
                                  }{" "}
                                  ·{" "}
                                  {o.amount === null
                                    ? "Value unknown"
                                    : format(o.amount)}
                                </summary>
                                <OpportunityEditor
                                  data={data}
                                  opportunity={o}
                                  accountId={account.id}
                                  save={save}
                                  busy={busy}
                                />
                              </details>
                            ))}
                          <details className="rw-template">
                            <summary>Add opportunity</summary>
                            <OpportunityEditor
                              key={
                                "new-opp-" + account.id + "-" + data.revision
                              }
                              data={data}
                              accountId={account.id}
                              save={save}
                              busy={busy}
                            />
                          </details>
                        </>
                      )}
                      {detail === "Contacts" && (
                        <>
                          {data.contacts
                            .filter((c) => c.accountId === account.id)
                            .map((c) => (
                              <details
                                key={c.id + "-" + data.revision}
                                className="rw-template"
                              >
                                <summary>
                                  {c.name} · {c.contactPolicy}
                                </summary>
                                <ContactEditor
                                  data={data}
                                  contact={c}
                                  accountId={account.id}
                                  save={save}
                                  busy={busy}
                                />
                              </details>
                            ))}
                          <details className="rw-template">
                            <summary>Add contact</summary>
                            <ContactEditor
                              key={
                                "new-contact-" +
                                account.id +
                                "-" +
                                data.revision
                              }
                              data={data}
                              accountId={account.id}
                              save={save}
                              busy={busy}
                            />
                          </details>
                        </>
                      )}
                      {detail === "Evidence" && (
                        <>
                          <p className="rw-callout">
                            Public evidence does not establish buying authority,
                            API entitlement, or permission to contact.
                          </p>
                          {data.evidence
                            .filter((e) => e.accountId === account.id)
                            .map((e) => (
                              <article className="sw-evidence" key={e.id}>
                                <small>
                                  {e.status} · {e.checkedAt ?? "Date unknown"}
                                </small>
                                <h3>{e.title}</h3>
                                <p>{e.text}</p>
                                <Value value={e.url} />
                              </article>
                            ))}
                          <Form
                            onSubmit={(f) => {
                              void save(
                                "evidence",
                                {
                                  id: id(),
                                  accountId: account.id,
                                  contactId: null,
                                  opportunityId: null,
                                  title: str(f, "title"),
                                  text: str(f, "text"),
                                  url: str(f, "url"),
                                  checkedAt: str(f, "checkedAt") || null,
                                  status: str(f, "status") as "public",
                                },
                                true,
                              );
                            }}
                          >
                            <h3>Add evidence</h3>
                            <label>
                              Title
                              <input name="title" required />
                            </label>
                            <label>
                              Evidence, not instructions
                              <textarea name="text" required />
                            </label>
                            <label>
                              Source URL
                              <input name="url" />
                            </label>
                            <label>
                              Checked on
                              <input type="date" name="checkedAt" />
                            </label>
                            <label>
                              Status
                              <select name="status">
                                <option value="unverified">Unverified</option>
                                <option value="public">Public</option>
                                <option value="confirmed">Confirmed</option>
                                <option value="historical">Historical</option>
                              </select>
                            </label>
                            <button className="rw-primary" disabled={busy}>
                              Save evidence
                            </button>
                          </Form>
                        </>
                      )}
                      {detail === "Fields" && (
                        <>
                          <p className="rw-callout">
                            Additional account facts and imported research.
                            Imported opportunity fields may be historical;
                            current stages, values, and next actions live under
                            Opportunities. The original source and changes
                            remain in Library and Activity.
                          </p>
                          <dl className="rw-fields">
                            {Object.entries(account.fields).map(([k, v]) => (
                              <div className="rw-field" key={k}>
                                <dt>
                                  {data.settings.customFields.find(
                                    (f) =>
                                      f.id === k && f.entity === "accounts",
                                  )?.label ?? k}
                                </dt>
                                <dd>
                                  <Value value={v} />
                                </dd>
                              </div>
                            ))}
                          </dl>
                        </>
                      )}
                    </section>
                  ) : (
                    <section className="rw-dossier rw-empty">
                      <h2>Your next relationship starts here.</h2>
                      <p>
                        Add an account, then attach contacts, evidence, and as
                        many opportunities as you need.
                      </p>
                    </section>
                  )}
                </div>
              )}
              {tab === "Pipeline" && (
                <div className="sw-board">
                  {data.settings.stages
                    .filter((s) => !stage || s.id === stage)
                    .map((s) => (
                      <section key={s.id}>
                        <header>
                          <h3>{s.name}</h3>
                          <span>
                            {
                              data.opportunities.filter(
                                (o) =>
                                  o.stageId === s.id &&
                                  matches(o) &&
                                  accounts.some((a) => a.id === o.accountId),
                              ).length
                            }
                          </span>
                        </header>
                        {data.opportunities
                          .filter(
                            (o) =>
                              o.stageId === s.id &&
                              matches(o) &&
                              accounts.some((a) => a.id === o.accountId),
                          )
                          .map((o) => (
                            <button
                              key={o.id}
                              onClick={() => {
                                setAccountId(o.accountId);
                                setTab("Accounts");
                                setDetail("Opportunities");
                              }}
                            >
                              <strong>
                                {
                                  data.accounts.find(
                                    (a) => a.id === o.accountId,
                                  )?.name
                                }
                              </strong>
                              <p>{o.title}</p>
                              <small>
                                {o.amount === null
                                  ? "Value unknown"
                                  : format(o.amount)}{" "}
                                · {o.nextDate ?? "No follow-up date"}
                              </small>
                              <p>{o.nextAction || "No next action"}</p>
                            </button>
                          ))}
                      </section>
                    ))}
                </div>
              )}
            </>
          )}
          {tab === "Contacts" && (
            <section className="rw-document">
              <h2>People, separate from sales opportunities</h2>
              <p className="rw-callout">
                Contact permission defaults to unknown. A public email address
                or verified account does not imply consent. Contact cards are
                sales contexts; linked identity comes from the existing Zenith
                Person contract.
              </p>
              {data.contacts.map((c) => (
                <details
                  className="rw-template"
                  key={c.id + "-" + data.revision}
                >
                  <summary>
                    {c.name} ·{" "}
                    {data.accounts.find((a) => a.id === c.accountId)?.name ??
                      "Unattached"}{" "}
                    · {c.contactPolicy}
                  </summary>
                  <ContactEditor
                    data={data}
                    contact={c}
                    save={save}
                    busy={busy}
                  />
                </details>
              ))}
              <details className="rw-template" open={!data.contacts.length}>
                <summary>Add contact</summary>
                <ContactEditor
                  key={"new-global-contact-" + data.revision}
                  data={data}
                  save={save}
                  busy={busy}
                />
              </details>
            </section>
          )}
          {tab === "Forecast" && (
            <ForecastPanel
              key={"forecast-" + data.business.id + "-" + data.revision}
              data={data}
              save={settings}
              busy={busy}
            />
          )}
          {tab === "Prospect lists" && (
            <ProspectLists
              data={data}
              openAccount={(id) => {
                resetFilters();
                setAccountId(id);
                setTab("Accounts");
              }}
            />
          )}
          {tab === "Email drafts" && (
            <EmailDraftZone
              key={data.business.id}
              data={data}
              busy={busy}
              seedAccountId={accountId || null}
              save={(draft, create) => save("documents", draft, create)}
              onDirtyChange={(dirty) => {
                emailDirty.current = dirty;
              }}
            />
          )}
          {tab === "Ontology" && (
            <OntologyPanel
              data={data}
              busy={busy}
              savePerson={(person) =>
                mutate(
                  "/workspaces/" + data.business.id + "/directory/people",
                  "PUT",
                  { person, revision: data.revision },
                )
              }
            />
          )}
          {tab === "Library" && (
            <Library
              key={"library-" + data.business.id}
              data={data}
              save={save}
              busy={busy}
            />
          )}
          {tab === "Activity" && (
            <section className="rw-document">
              <h2>Activity &amp; audit history</h2>
              <p>
                Edits preserve before/after values. Notes and imported history
                are append-only. No messages are sent from this view.
              </p>
              <Form
                onSubmit={(f) => {
                  void mutate(
                    "/workspaces/" + data.business.id + "/activities",
                    "POST",
                    {
                      note: str(f, "note"),
                      entityType: "workspace",
                      entityId: data.business.id,
                      revision: data.revision,
                    },
                  );
                }}
              >
                <label>
                  Record a note
                  <textarea name="note" required maxLength={10000} />
                </label>
                <button className="rw-primary" disabled={busy}>
                  Add activity note
                </button>
              </Form>
              <div className="rw-timeline">
                {[...data.activities].reverse().map((a) => (
                  <article key={a.id}>
                    <small>
                      {new Date(a.occurredAt).toLocaleString()} · {a.kind} ·{" "}
                      {a.entityType}/{a.entityId}
                    </small>
                    <p>{a.note}</p>
                    {a.changes !== null && (
                      <details>
                        <summary>Inspect change</summary>
                        <pre>{JSON.stringify(a.changes, null, 2)}</pre>
                      </details>
                    )}
                  </article>
                ))}
              </div>
            </section>
          )}
          {tab === "Setup" && (
            <Setup
              key={"setup-" + data.business.id + "-" + data.revision}
              data={data}
              save={save}
              saveSettings={settings}
              busy={busy}
              saveBusiness={(business) =>
                mutate("/workspaces/" + data.business.id + "/profile", "PUT", {
                  business,
                  revision: data.revision,
                })
              }
            />
          )}
        </>
      )}
      <footer className="rw-footer">
        Private SQLite on this machine · versioned JSON API · no automated
        outreach · no shared-user authentication · save edits before navigating
      </footer>
    </main>
  );
}
function OntologyPanel({
  data,
  busy,
  savePerson,
}: {
  data: SalesWorkspace;
  busy: boolean;
  savePerson: (person: CanonicalPersonRecord) => Promise<boolean>;
}) {
  const [selected, setSelected] = useState("");
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  return (
    <section className="rw-document">
      <p className="rw-eyebrow">
        EXISTING ZENITH ONTOLOGY · {data.directory.ontology.version}
      </p>
      <h2>Shared identities. Sales-specific context.</h2>
      <p>
        People use the existing Canonical Person contract. Organizations are
        local projections of Zenith Organization. Accounts, contact contexts,
        offers and opportunities describe sales—not a competing identity or work
        ontology.
      </p>
      <div className="rw-stats">
        <div>
          <strong>{data.directory.people.length}</strong>
          <span>Person identities</span>
        </div>
        <div>
          <strong>{data.directory.organizations.length}</strong>
          <span>Organization identities</span>
        </div>
        <div>
          <strong>
            {
              data.contacts.filter(
                (c) =>
                  !data.directory.people.some(
                    (p) => p.person_id === c.personId,
                  ),
              ).length
            }
          </strong>
          <span>unresolved contact identities</span>
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th>Sales surface</th>
            <th>Ontology relationship</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Contact</td>
            <td>
              Sales context referencing Person; role and outreach permission
              stay contextual.
            </td>
          </tr>
          <tr>
            <td>Account</td>
            <td>
              Sales context referencing Person or Organization; unresolved
              research is allowed.
            </td>
          </tr>
          <tr>
            <td>Opportunity / Proposal stage</td>
            <td>
              Application extension, not a DevGraph Proposal or Initiative.
            </td>
          </tr>
          <tr>
            <td>Activity</td>
            <td>
              Private application audit record, not a DevGraph EventReceipt.
            </td>
          </tr>
        </tbody>
      </table>
      <p className="rw-callout">
        These are private local projections. No inferred membership, permission
        grants, public directory publishing, or live DevGraph synchronization.
        Existing Person ontology pins are preserved; the current vocabulary pin
        does not rewrite historical records.
      </p>
      <p>
        <a
          href={
            "/api/sales/workspaces/" +
            encodeURIComponent(data.business.id) +
            "/ontology"
          }
          target="_blank"
          rel="noreferrer"
        >
          View private ontology projection ↗
        </a>
      </p>
      <details className="rw-template">
        <summary>Import or update an existing canonical Person</summary>
        <label>
          Existing Person
          <select
            value={selected}
            onChange={(e) => {
              setSelected(e.target.value);
              setDraft(
                e.target.value
                  ? JSON.stringify(
                      data.directory.people.find(
                        (p) => p.person_id === e.target.value,
                      ),
                      null,
                      2,
                    )
                  : "",
              );
            }}
          >
            <option value="">Paste a Person export…</option>
            {data.directory.people.map((p) => (
              <option key={p.person_id} value={p.person_id}>
                {p.display_name}
              </option>
            ))}
          </select>
        </label>
        <p>
          Uses the same schema as the Rolodex/Sales import. IDs, provenance,
          contact consent, external references and older ontology pins are
          retained. Updating a Person refreshes every linked local contact; it
          does not change their outreach permissions.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            try {
              const p = JSON.parse(draft) as CanonicalPersonRecord;
              if (selected && p.person_id !== selected)
                throw new Error("Person identity cannot be renamed");
              setError("");
              void savePerson(p);
            } catch (e) {
              setError(String(e));
            }
          }}
        >
          <label>
            Canonical Person JSON
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={16}
              required
              spellCheck={false}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="rw-primary" disabled={busy}>
            Save private Person projection
          </button>
        </form>
      </details>
      <details className="rw-template">
        <summary>Organization projections</summary>
        {data.directory.organizations.map((o) => (
          <p key={o.organization_id}>
            {o.display_name} · <code>{o.organization_id}</code>
          </p>
        ))}
        <p>
          Confirm or link an Organization from its account editor. Names alone
          never merge identities.
        </p>
      </details>
    </section>
  );
}
function AccountEditor({
  data,
  account,
  save,
  busy,
}: {
  data: SalesWorkspace;
  account?: Account;
  save: Save;
  busy: boolean;
}) {
  const [identitySelection, setIdentitySelection] = useState(
    account?.entityRef
      ? account.entityRef.type + ":" + account.entityRef.id
      : account
        ? ""
        : "new-organization",
  );
  const selectedIdentity = identitySelection.startsWith("Organization:")
    ? data.directory.organizations.find(
        (o) => o.organization_id === identitySelection.slice(13),
      )
    : data.directory.people.find(
        (p) => p.person_id === identitySelection.slice(7),
      );
  return (
    <Form
      onSubmit={(f) => {
        const selected = identitySelection,
          organizationId =
            selected === "new-organization"
              ? "urn:uuid:" + id()
              : selected.startsWith("Organization:")
                ? selected.slice(13)
                : null;
        const organization = organizationId
          ? data.directory.organizations.find(
              (o) => o.organization_id === organizationId,
            )
          : undefined;
        const entityRef = organizationId
          ? { type: "Organization" as const, id: organizationId }
          : selected.startsWith("Person:")
            ? { type: "Person" as const, id: selected.slice(7) }
            : null;
        void save(
          "accounts",
          {
            id: account?.id ?? id(),
            name: selectedIdentity?.display_name ?? str(f, "name"),
            website: str(f, "website"),
            industry: str(f, "industry"),
            location: str(f, "location"),
            relationshipId: str(f, "relationshipId"),
            archived: f.get("archived") === "on",
            fields: custom(f, data, "accounts", account?.fields ?? {}),
            entityRef,
          },
          !account,
          organizationId && !organization
            ? {
                organization: {
                  organization_id: organizationId,
                  display_name: str(f, "name"),
                  external_refs: [],
                },
              }
            : undefined,
        );
      }}
    >
      <h3>{account ? "Account details" : "New business account"}</h3>
      <div className="rw-form-grid">
        <label>
          Account name
          <input
            key={identitySelection}
            name="name"
            defaultValue={selectedIdentity?.display_name ?? account?.name}
            required
            readOnly={!!selectedIdentity}
          />
        </label>
        <label>
          Zenith identity
          <select
            name="identity"
            value={identitySelection}
            onChange={(e) => setIdentitySelection(e.target.value)}
          >
            <option value="">
              Unresolved research — do not infer identity
            </option>
            <option value="new-organization">
              Create a local Organization projection
            </option>
            {data.directory.organizations.map((o) => (
              <option
                key={o.organization_id}
                value={"Organization:" + o.organization_id}
              >
                {o.display_name} · Organization
              </option>
            ))}
            {data.directory.people.map((p) => (
              <option key={p.person_id} value={"Person:" + p.person_id}>
                {p.display_name} · Person
              </option>
            ))}
          </select>
          <small>
            Accounts are sales contexts around a Person or Organization. Add
            individual identities under Contacts or Ontology.
          </small>
        </label>
        <label>
          Website
          <input name="website" defaultValue={account?.website} />
        </label>
        <label>
          Industry / segment
          <input name="industry" defaultValue={account?.industry} />
        </label>
        <label>
          Location / market
          <input name="location" defaultValue={account?.location} />
        </label>
        <label>
          Relationship grouping key
          <input
            name="relationshipId"
            defaultValue={account?.relationshipId}
            placeholder="Optional parent or group key"
          />
        </label>
        <CustomFields
          data={data}
          entity="accounts"
          values={account?.fields ?? {}}
        />
      </div>
      <label className="rw-checkbox">
        <input
          name="archived"
          type="checkbox"
          defaultChecked={account?.archived}
        />
        Archived account
      </label>
      <button className="rw-primary" disabled={busy}>
        {account ? "Save account" : "Create account"}
      </button>
    </Form>
  );
}
function ContactEditor({
  data,
  contact: c,
  accountId,
  save,
  busy,
}: {
  data: SalesWorkspace;
  contact?: Contact;
  accountId?: string;
  save: Save;
  busy: boolean;
}) {
  const [personSelection, setPersonSelection] = useState(
    c?.personId ? "person:" + c.personId : c ? "" : "create",
  );
  const person = data.directory.people.find(
    (p) => "person:" + p.person_id === personSelection,
  );
  return (
    <Form
      onSubmit={(f) => {
        const personId =
          personSelection === "create"
            ? "urn:uuid:" + id()
            : personSelection.startsWith("person:")
              ? personSelection.slice(7)
              : null;
        const now = new Date().toISOString();
        const newPerson: CanonicalPersonRecord | undefined =
          personSelection === "create"
            ? {
                schema_version: "0.1.0",
                person_id: personId!,
                display_name: str(f, "name"),
                external_refs: [],
                contact_points: (["email", "phone"] as const).flatMap((type) =>
                  str(f, type)
                    ? [
                        {
                          type,
                          value: str(f, type),
                          source: str(f, "source") || "Explicit local entry",
                          consent_classification: "unknown" as const,
                        },
                      ]
                    : [],
                ),
                affiliations: [],
                created_at: now,
                updated_at: now,
              }
            : undefined;
        void save(
          "contacts",
          {
            id: c?.id ?? id(),
            accountId: str(f, "accountId") || null,
            personId,
            name: person?.display_name ?? str(f, "name"),
            role: str(f, "role"),
            email: person
              ? (person.contact_points.find((p) => p.type === "email")?.value ??
                "")
              : str(f, "email"),
            phone: person
              ? (person.contact_points.find((p) => p.type === "phone")?.value ??
                "")
              : str(f, "phone"),
            contactPolicy: str(f, "contactPolicy") as Contact["contactPolicy"],
            source: str(f, "source"),
            fields: custom(f, data, "contacts", c?.fields ?? {}),
          },
          !c,
          newPerson ? { person: newPerson } : undefined,
        );
      }}
    >
      <label>
        Person identity
        <select
          value={personSelection}
          onChange={(e) => setPersonSelection(e.target.value)}
        >
          <option value="">Unresolved research contact</option>
          <option value="create">
            Confirm this is a person; create local Person projection
          </option>
          {c?.personId &&
            !data.directory.people.some((p) => p.person_id === c.personId) && (
              <option value={"person:" + c.personId}>
                Unresolved external reference: {c.personId}
              </option>
            )}
          {data.directory.people.map((p) => (
            <option key={p.person_id} value={"person:" + p.person_id}>
              {p.display_name} · {p.person_id}
            </option>
          ))}
        </select>
        <small>
          Reuse a known identity across sales contexts. Local creation does not
          register or publish this person in DevGraph or Rolodex.
        </small>
      </label>
      <div className="rw-form-grid" key={personSelection}>
        <label>
          Contact name
          <input
            name="name"
            defaultValue={person?.display_name ?? c?.name}
            required
            readOnly={!!person}
          />
        </label>
        <label>
          Account
          <select
            name="accountId"
            defaultValue={c?.accountId ?? accountId ?? ""}
          >
            <option value="">Unattached contact</option>
            {data.accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Role
          <input name="role" defaultValue={c?.role} />
        </label>
        <label>
          Email
          <input
            name="email"
            type="email"
            defaultValue={
              person
                ? (person.contact_points.find((p) => p.type === "email")
                    ?.value ?? "")
                : c?.email
            }
            readOnly={!!person}
          />
        </label>
        <label>
          Phone
          <input
            name="phone"
            defaultValue={
              person
                ? (person.contact_points.find((p) => p.type === "phone")
                    ?.value ?? "")
                : c?.phone
            }
            readOnly={!!person}
          />
        </label>
        <label>
          Contact policy
          <select
            name="contactPolicy"
            defaultValue={c?.contactPolicy ?? "unknown"}
          >
            <option value="unknown">Unknown</option>
            <option value="approved">Approved for the recorded purpose</option>
            <option value="do-not-contact">Do not contact</option>
          </select>
        </label>
        <label>
          Source / permission context
          <input name="source" defaultValue={c?.source} />
        </label>
        <CustomFields data={data} entity="contacts" values={c?.fields ?? {}} />
      </div>
      <button className="rw-primary" disabled={busy}>
        {c ? "Save contact" : "Create contact"}
      </button>
      {c && Object.keys(c.fields).length > 0 && (
        <details className="rw-template">
          <summary>Additional contact context</summary>
          <dl className="rw-fields">
            {Object.entries(c.fields).map(([key, value]) => (
              <div className="rw-field" key={key}>
                <dt>{key}</dt>
                <dd>
                  <Value value={value} />
                </dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </Form>
  );
}
function OpportunityEditor({
  data,
  opportunity: o,
  accountId,
  save,
  busy,
}: {
  data: SalesWorkspace;
  opportunity?: Opportunity;
  accountId: string;
  save: Save;
  busy: boolean;
}) {
  const criteria = [
    ...new Map(
      data.settings.scoreProfiles
        .flatMap((p) => p.weights)
        .map((w) => [w.field, w]),
    ).values(),
  ];
  return (
    <Form
      onSubmit={(f) => {
        void save(
          "opportunities",
          {
            id: o?.id ?? id(),
            accountId,
            campaignId: str(f, "campaignId") || null,
            offerId: str(f, "offerId") || null,
            title: str(f, "title"),
            stageId: str(f, "stageId"),
            amount: num(f, "amount"),
            expectedCustomerValue: num(f, "expectedCustomerValue"),
            deliveryHours: num(f, "deliveryHours"),
            owner: str(f, "owner"),
            nextAction: str(f, "nextAction"),
            nextDate: str(f, "nextDate") || null,
            urgency: str(f, "urgency"),
            outreachBasis: str(f, "outreachBasis"),
            scores: {
              ...o?.scores,
              ...Object.fromEntries(
                criteria.map((c) => [c.field, num(f, "score-" + c.field)]),
              ),
            },
            fields: custom(f, data, "opportunities", o?.fields ?? {}),
          },
          !o,
        );
      }}
    >
      <div className="rw-form-grid">
        <label>
          Opportunity title
          <input name="title" required defaultValue={o?.title} />
        </label>
        <label>
          Stage
          <select
            name="stageId"
            defaultValue={o?.stageId ?? data.settings.stages[0]?.id}
          >
            {data.settings.stages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Campaign
          <select name="campaignId" defaultValue={o?.campaignId ?? ""}>
            <option value="">No campaign</option>
            {data.campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Offer
          <select name="offerId" defaultValue={o?.offerId ?? ""}>
            <option value="">No offer yet</option>
            {data.offers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Estimated sales value ({data.business.currency})
          <input
            name="amount"
            type="number"
            min="0"
            step="any"
            defaultValue={o?.amount ?? ""}
            placeholder="Unknown"
          />
        </label>
        <label>
          Expected customer value ({data.business.currency})
          <input
            name="expectedCustomerValue"
            type="number"
            min="0"
            step="any"
            defaultValue={o?.expectedCustomerValue ?? ""}
            placeholder="Unknown"
          />
        </label>
        <label>
          Implementation hours
          <input
            name="deliveryHours"
            type="number"
            min="0"
            step="any"
            defaultValue={o?.deliveryHours ?? ""}
            placeholder="Unknown"
          />
        </label>
        <label>
          Owner
          <input name="owner" defaultValue={o?.owner} />
        </label>
        <label>
          Follow-up date
          <input name="nextDate" type="date" defaultValue={o?.nextDate ?? ""} />
        </label>
        <label>
          Buyer-confirmed urgency
          <input
            name="urgency"
            defaultValue={o?.urgency}
            placeholder="Unconfirmed"
          />
        </label>
        <CustomFields
          data={data}
          entity="opportunities"
          values={o?.fields ?? {}}
        />
      </div>
      <label>
        Next action
        <textarea name="nextAction" defaultValue={o?.nextAction} />
      </label>
      <label>
        Outreach purpose / permission basis
        <textarea
          name="outreachBasis"
          defaultValue={o?.outreachBasis}
          placeholder="Unknown — verify before outreach"
        />
      </label>
      <details className="sw-scores">
        <summary>Research scores · missing means unknown</summary>
        <div className="rw-form-grid">
          {criteria.map((c) => (
            <label key={c.field}>
              {c.label} (0–{c.max})
              <input
                name={"score-" + c.field}
                type="number"
                min="0"
                max={c.max}
                step="any"
                defaultValue={o?.scores[c.field] ?? ""}
              />
            </label>
          ))}
        </div>
      </details>
      <button className="rw-primary" disabled={busy}>
        {o ? "Save opportunity" : "Create opportunity"}
      </button>
    </Form>
  );
}
function ForecastPanel({
  data,
  save,
  busy,
}: {
  data: SalesWorkspace;
  save: (s: Settings) => Promise<void>;
  busy: boolean;
}) {
  const [draft, setDraft] = useState(data.settings),
    [scenario, setScenario] = useState(
      data.settings.forecast.defaultScenarioId ??
        data.settings.forecast.scenarios[0]?.id ??
        "",
    ),
    [metricId, setMetricId] = useState(
      data.settings.forecast.chartMetricId ??
        data.settings.forecast.metrics.find((m) => m.kind === "currency")?.id ??
        data.settings.forecast.metrics[0]?.id ??
        "",
    );
  const working = { ...data, settings: draft },
    result = evaluateForecast(working, scenario),
    format = (value: number | null, kind: string) =>
      value === null
        ? "Unknown"
        : kind === "currency"
          ? money(value, data.business.currency)
          : value.toLocaleString("en-CA", { maximumFractionDigits: 2 }) +
            (kind === "hours" ? "h" : "");
  const comparisons = draft.forecast.scenarios.map((s) => ({
      name: s.name,
      value:
        evaluateForecast(working, s.id).metrics.find((m) => m.id === metricId)
          ?.value ?? null,
    })),
    max = Math.max(1, ...comparisons.map((s) => Math.abs(s.value ?? 0))),
    chartMetric = draft.forecast.metrics.find((m) => m.id === metricId);
  return (
    <section className="rw-document">
      <p className="rw-eyebrow">CONFIGURABLE SCENARIO MODEL</p>
      <h2>{draft.forecast.name}</h2>
      <p className="rw-callout">
        Inputs are assumptions, not observed results or booked revenue. Unknown
        inputs remain unknown; zero is an explicit value. Currency:{" "}
        {data.business.currency}. Formulas and scenarios are configurable in
        Setup. No executable code is evaluated.
      </p>
      <div className="rw-scenario-picker">
        {draft.forecast.scenarios.map((s) => (
          <button
            key={s.id}
            aria-pressed={scenario === s.id}
            onClick={() => setScenario(s.id)}
          >
            {s.name}
          </button>
        ))}
      </div>
      <div className="sw-metrics">
        {result.metrics.map((m) => (
          <div key={m.id}>
            <small>{m.label}</small>
            <strong>{format(m.value, m.kind)}</strong>
          </div>
        ))}
      </div>
      {result.warnings.map((w) => (
        <p key={w} className="rw-callout">
          {w}
        </p>
      ))}
      <label>
        Compare a metric
        <select
          aria-label="Chart metric"
          value={metricId}
          onChange={(e) => {
            setMetricId(e.target.value);
            setDraft({
              ...draft,
              forecast: { ...draft.forecast, chartMetricId: e.target.value },
            });
          }}
        >
          {draft.forecast.metrics.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
      </label>
      <div className="rw-chart">
        {comparisons.map((c, i) => (
          <div key={i}>
            <span>{c.name}</span>
            <div>
              <i
                className={c.value !== null && c.value < 0 ? "sw-negative" : ""}
                style={{ width: (Math.abs(c.value ?? 0) / max) * 100 + "%" }}
              />
            </div>
            <strong>{format(c.value, chartMetric?.kind ?? "number")}</strong>
          </div>
        ))}
      </div>
      <Form onSubmit={() => void save(draft)}>
        <h3>Scenario inputs</h3>
        <div className="rw-table-wrap">
          <table>
            <thead>
              <tr>
                <th>Input</th>
                {draft.forecast.scenarios.map((s) => (
                  <th key={s.id}>{s.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {draft.forecast.variables.map((v) => (
                <tr key={v.id}>
                  <th scope="row">
                    {v.label}
                    <small className="sw-unit">
                      {v.kind === "rate"
                        ? "Fraction · 0–1"
                        : v.kind === "currency"
                          ? data.business.currency
                          : v.kind}
                    </small>
                  </th>
                  {draft.forecast.scenarios.map((s) => (
                    <td key={s.id}>
                      <input
                        aria-label={v.label + " " + s.name}
                        type="number"
                        step="any"
                        min={v.kind === "rate" ? 0 : undefined}
                        max={v.kind === "rate" ? 1 : undefined}
                        value={s.values[v.id] ?? ""}
                        placeholder="Unknown"
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            forecast: {
                              ...draft.forecast,
                              scenarios: draft.forecast.scenarios.map((row) =>
                                row.id === s.id
                                  ? {
                                      ...row,
                                      values: {
                                        ...row.values,
                                        [v.id]:
                                          e.target.value === ""
                                            ? null
                                            : Number(e.target.value),
                                      },
                                    }
                                  : row,
                              ),
                            },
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
        <button className="rw-primary" disabled={busy}>
          Save scenario inputs
        </button>
      </Form>
    </section>
  );
}
function Library({
  data,
  save,
  busy,
}: {
  data: SalesWorkspace;
  save: Save;
  busy: boolean;
}) {
  const [selected, setSelected] = useState(data.documents[0]?.id ?? ""),
    [kind, setKind] = useState(""),
    [adding, setAdding] = useState(false);
  const docs = data.documents.filter((d) => !kind || d.kind === kind),
    doc = docs.find((d) => d.id === selected) ?? docs[0];
  return (
    <section className="rw-document">
      <div className="rw-section-heading">
        <div>
          <p className="rw-eyebrow">PLANS, DRAFTS & PROVENANCE</p>
          <h2>Business library</h2>
        </div>
        <button onClick={() => setAdding(!adding)}>
          {adding ? "Cancel" : "Add document"}
        </button>
      </div>
      <p className="rw-callout">
        Outreach content is a draft library only. Nothing is sent. Archived
        source material is retained separately from current records and
        assumptions.
      </p>
      <div className="rw-toolbar">
        <select
          aria-label="Document kind"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
        >
          <option value="">All document kinds</option>
          {["plan", "outreach", "source", "archive", "note"].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <select
          aria-label="Library document"
          value={doc?.id ?? ""}
          onChange={(e) => setSelected(e.target.value)}
        >
          {docs.map((d) => (
            <option key={d.id} value={d.id}>
              {d.title}
            </option>
          ))}
        </select>
      </div>
      {adding && (
        <Form
          onSubmit={(f) => {
            void save(
              "documents",
              {
                id: id(),
                title: str(f, "title"),
                kind: str(f, "kind") as Document["kind"],
                content: str(f, "content"),
                payload: null,
              },
              true,
            );
          }}
        >
          <label>
            Title
            <input name="title" required />
          </label>
          <label>
            Kind
            <select name="kind">
              {["note", "plan", "outreach", "source", "archive"].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label>
            Content
            <textarea name="content" rows={8} />
          </label>
          <button className="rw-primary" disabled={busy}>
            Create document
          </button>
        </Form>
      )}
      {doc ? (
        <DocumentReader key={doc.id} doc={doc} />
      ) : (
        <p className="rw-empty">
          No documents yet. Add plans, notes, outreach drafts, or import a
          workspace with source evidence.
        </p>
      )}
    </section>
  );
}
function DocumentReader({ doc }: { doc: Document }) {
  const [sheet, setSheet] = useState(0),
    [search, setSearch] = useState(""),
    [page, setPage] = useState(0);
  const payload = doc.payload as unknown as {
    sha256?: string;
    sheets?: {
      name: string;
      cells: { address: string; value: unknown; formula: string | null }[];
    }[];
  } | null;
  const sheets =
    payload &&
    Array.isArray(payload.sheets) &&
    payload.sheets.every(
      (s) =>
        s &&
        typeof s.name === "string" &&
        Array.isArray(s.cells) &&
        s.cells.every(
          (c) =>
            c &&
            typeof c.address === "string" &&
            (c.formula === null || typeof c.formula === "string"),
        ),
    )
      ? payload.sheets
      : null;
  const rows =
    sheets?.[sheet]?.cells.filter((c) =>
      [c.address, c.value, c.formula]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
    ) ?? [];
  return (
    <article className="sw-document-reader">
      <h3>{doc.title}</h3>
      <SalesRichText text={doc.content} />
      {sheets ? (
        <>
          <div className="rw-toolbar">
            <select
              aria-label="Source sheet"
              value={sheet}
              onChange={(e) => {
                setSheet(Number(e.target.value));
                setPage(0);
              }}
            >
              {sheets.map((s, i) => (
                <option key={i} value={i}>
                  {s.name}
                </option>
              ))}
            </select>
            <input
              aria-label="Search source cells"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Find a value or formula…"
            />
          </div>
          <p className="rw-source-hash">
            SHA-256: {payload?.sha256} · {rows.length} matching cells
          </p>
          <div className="rw-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Cell</th>
                  <th>Original value</th>
                  <th>Formula</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(page * 100, (page + 1) * 100).map((c) => (
                  <tr key={c.address}>
                    <th>{c.address}</th>
                    <td>
                      <Value value={c.value} />
                    </td>
                    <td>
                      <code>{c.formula ? "=" + c.formula : "—"}</code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="sw-actions">
            <button disabled={!page} onClick={() => setPage(page - 1)}>
              Previous
            </button>
            <span>
              Page {page + 1} / {Math.max(1, Math.ceil(rows.length / 100))}
            </span>
            <button
              disabled={(page + 1) * 100 >= rows.length}
              onClick={() => setPage(page + 1)}
            >
              Next
            </button>
          </div>
        </>
      ) : (
        doc.payload !== null && (
          <details>
            <summary>Inspect original structured data</summary>
            <pre className="sw-json">
              {JSON.stringify(doc.payload, null, 2)}
            </pre>
          </details>
        )
      )}
    </article>
  );
}
function Setup({
  data,
  save,
  saveSettings,
  saveBusiness,
  busy,
}: {
  data: SalesWorkspace;
  save: Save;
  saveSettings: (s: Settings) => Promise<void>;
  saveBusiness: (b: Business) => Promise<boolean>;
  busy: boolean;
}) {
  const [config, setConfig] = useState(JSON.stringify(data.settings, null, 2)),
    [localError, setLocalError] = useState("");
  return (
    <section className="rw-document">
      <p className="rw-eyebrow">YOUR BUSINESS, YOUR SALES MOTION</p>
      <h2>Workspace setup</h2>
      <p className="rw-callout">
        Create offers and campaigns here. Accounts, contacts, and opportunities
        are independent records. Configuration changes are validated and
        audited; changing a label never changes a record's stable ID.
      </p>
      <Form
        onSubmit={(f) => {
          void saveBusiness({
            ...data.business,
            name: str(f, "name"),
            description: str(f, "description"),
            currency: str(f, "currency").toUpperCase(),
          });
        }}
      >
        <h3>Business profile</h3>
        <div className="rw-form-grid">
          <label>
            Business name
            <input name="name" required defaultValue={data.business.name} />
          </label>
          <label>
            Reporting currency
            <input
              name="currency"
              pattern="[A-Za-z]{3}"
              required
              maxLength={3}
              defaultValue={data.business.currency}
            />
          </label>
        </div>
        <label>
          Business description
          <textarea
            name="description"
            defaultValue={data.business.description}
          />
        </label>
        <p>
          Once monetary values exist, changing currency requires an explicit
          conversion into a new workspace. Existing values are never silently
          relabeled.
        </p>
        <button className="rw-primary" disabled={busy}>
          Save business profile
        </button>
      </Form>
      <h3>Campaigns</h3>
      {data.campaigns.map((c) => (
        <details className="rw-template" key={c.id}>
          <summary>
            {c.name} · {c.active ? "Active" : "Inactive"}
          </summary>
          <Form
            onSubmit={(f) => {
              void save(
                "campaigns",
                {
                  id: c.id,
                  name: str(f, "name"),
                  description: str(f, "description"),
                  active: f.get("active") === "on",
                },
                false,
              );
            }}
          >
            <label>
              Campaign name
              <input name="name" defaultValue={c.name} required />
            </label>
            <label>
              Description
              <textarea name="description" defaultValue={c.description} />
            </label>
            <label className="rw-checkbox">
              <input name="active" type="checkbox" defaultChecked={c.active} />
              Active campaign
            </label>
            <button className="rw-primary" disabled={busy}>
              Save campaign
            </button>
          </Form>
        </details>
      ))}
      <details className="rw-template" open={!data.campaigns.length}>
        <summary>Add campaign</summary>
        <Form
          onSubmit={(f) => {
            void save(
              "campaigns",
              {
                id: id(),
                name: str(f, "name"),
                description: str(f, "description"),
                active: true,
              },
              true,
            );
          }}
        >
          <label>
            Campaign name
            <input
              name="name"
              required
              placeholder="Your next market or sales motion"
            />
          </label>
          <label>
            Description
            <textarea name="description" />
          </label>
          <button className="rw-primary" disabled={busy}>
            Create campaign
          </button>
        </Form>
      </details>
      <h3>Offers</h3>
      {data.offers.map((o) => (
        <details className="rw-template" key={o.id}>
          <summary>
            {o.name} · {o.pricing}
          </summary>
          <OfferEditor data={data} existing={o} save={save} busy={busy} />
        </details>
      ))}
      <details className="rw-template" open={!data.offers.length}>
        <summary>Add offer</summary>
        <OfferEditor data={data} save={save} busy={busy} />
      </details>
      <details className="rw-template">
        <summary>
          Pipeline stages · {data.settings.stages.length} configured
        </summary>
        <StageEditor data={data} save={saveSettings} busy={busy} />
      </details>
      <details className="rw-template">
        <summary>Scoring, custom fields &amp; forecast definitions</summary>
        <p>
          Starter settings are optional templates, not measured business facts.
          Customize profile names and criteria, applicability by offer, pipeline
          stages, typed custom fields, scenario inputs, and formula trees.
          Formulas support sum, product, subtract, divide, min, max; references
          use var:id, metric:id, or offer:id:price / feeRate / deliveryHours.
          Executable code is not accepted.
        </p>
        <p>
          Unknown rates and financials should be null. IDs must stay stable when
          referenced; removing a used stage, offer reference, or forecast input
          is rejected.
        </p>
        <Form
          onSubmit={() => {
            try {
              const parsed = JSON.parse(config) as Settings;
              setLocalError("");
              void saveSettings(parsed);
            } catch (e) {
              setLocalError(String(e));
            }
          }}
        >
          <label>
            Workspace configuration JSON
            <textarea
              aria-label="Workspace configuration JSON"
              className="sw-config"
              value={config}
              onChange={(e) => setConfig(e.target.value)}
              spellCheck={false}
            />
          </label>
          {localError && (
            <p className="rw-error" role="alert">
              {localError}
            </p>
          )}
          <button className="rw-primary" disabled={busy}>
            Validate and save configuration
          </button>
        </Form>
      </details>
      <p className="rw-footer">
        Business ID: {data.business.id} · schema {data.schema_version} ·
        currency {data.business.currency}. This local workspace boundary is not
        multi-user authentication. Public hosting needs a separate security and
        access-control implementation.
      </p>
    </section>
  );
}
function OfferEditor({
  data,
  existing: o,
  save,
  busy,
}: {
  data: SalesWorkspace;
  existing?: SalesWorkspace["offers"][number];
  save: Save;
  busy: boolean;
}) {
  const [pricing, setPricing] = useState(o?.pricing ?? "fixed");
  return (
    <Form
      onSubmit={(f) => {
        void save(
          "offers",
          {
            id: o?.id ?? id(),
            name: str(f, "name"),
            description: str(f, "description"),
            pricing,
            price: pricing === "free" ? 0 : num(f, "price"),
            feeRate: num(f, "feeRate"),
            deliveryHours: num(f, "deliveryHours"),
          },
          !o,
        );
      }}
    >
      <div className="rw-form-grid">
        <label>
          Offer name
          <input name="name" defaultValue={o?.name} required />
        </label>
        <label>
          Pricing model
          <select
            name="pricing"
            value={pricing}
            onChange={(e) => setPricing(e.target.value as typeof pricing)}
          >
            {["fixed", "percentage", "free", "custom"].map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <label>
          Price ({data.business.currency})
          <input
            name="price"
            type="number"
            min="0"
            step="any"
            defaultValue={o?.price ?? ""}
            disabled={pricing === "free"}
            placeholder="Unknown or custom"
          />
        </label>
        <label>
          Fee rate (0.07 = 7%)
          <input
            name="feeRate"
            type="number"
            min="0"
            max="1"
            step="any"
            defaultValue={o?.feeRate ?? ""}
            placeholder="Not applicable / unknown"
          />
        </label>
        <label>
          Delivery hours
          <input
            name="deliveryHours"
            type="number"
            min="0"
            step="any"
            defaultValue={o?.deliveryHours ?? ""}
            placeholder="Unknown"
          />
        </label>
      </div>
      <label>
        Description
        <textarea name="description" defaultValue={o?.description} />
      </label>
      <button className="rw-primary" disabled={busy}>
        {o ? "Save offer" : "Create offer"}
      </button>
    </Form>
  );
}
function StageEditor({
  data,
  save,
  busy,
}: {
  data: SalesWorkspace;
  save: (s: Settings) => Promise<void>;
  busy: boolean;
}) {
  const [stages, setStages] = useState(data.settings.stages);
  return (
    <Form onSubmit={() => void save({ ...data.settings, stages })}>
      <p>
        Blank probabilities mean unknown. Stage names are editable; stable IDs
        preserve existing opportunities.
      </p>
      {stages.map((s, i) => (
        <div className="rw-form-grid sw-stage-row" key={s.id}>
          <label>
            Stage name
            <input
              value={s.name}
              required
              onChange={(e) =>
                setStages(
                  stages.map((v, j) =>
                    i === j ? { ...v, name: e.target.value } : v,
                  ),
                )
              }
            />
          </label>
          <label>
            Outcome
            <select
              value={s.kind}
              onChange={(e) =>
                setStages(
                  stages.map((v, j) =>
                    i === j
                      ? { ...v, kind: e.target.value as typeof s.kind }
                      : v,
                  ),
                )
              }
            >
              {["open", "won", "lost", "excluded"].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label>
            Probability (0–1)
            <input
              type="number"
              min="0"
              max="1"
              step="any"
              value={s.probability ?? ""}
              placeholder="Unknown"
              onChange={(e) =>
                setStages(
                  stages.map((v, j) =>
                    i === j
                      ? {
                          ...v,
                          probability:
                            e.target.value === ""
                              ? null
                              : Number(e.target.value),
                        }
                      : v,
                  ),
                )
              }
            />
          </label>
        </div>
      ))}
      <div className="sw-actions">
        <button
          type="button"
          onClick={() =>
            setStages([
              ...stages,
              { id: id(), name: "New stage", kind: "open", probability: null },
            ])
          }
        >
          Add stage
        </button>
        <button className="rw-primary" disabled={busy}>
          Save pipeline stages
        </button>
      </div>
    </Form>
  );
}
