import { useEffect, useState } from "react";
import {
  isEmailDraft,
  type Document,
  type EmailDraft,
  type EmailDraftPayload,
  type SalesWorkspace,
} from "../sales/model";
import {
  draftReview,
  emailCopyText,
  newEmailDraft,
} from "../sales/email-drafts";

export function EmailDraftZone({
  data,
  busy,
  seedAccountId,
  save,
  onDirtyChange,
}: {
  data: SalesWorkspace;
  busy: boolean;
  seedAccountId: string | null;
  save: (draft: EmailDraft, create: boolean) => Promise<boolean>;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const saved = data.documents.filter(isEmailDraft);
  const initial = saved[0] ?? newEmailDraft(crypto.randomUUID(), seedAccountId);
  const [draft, setDraft] = useState<EmailDraft>(() =>
    structuredClone(initial),
  );
  const [baseline, setBaseline] = useState(() => JSON.stringify(initial));
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [preview, setPreview] = useState(false);
  const [notice, setNotice] = useState("");
  const [template, setTemplate] = useState("");
  const dirty = JSON.stringify(draft) !== baseline;
  const exists = saved.some((d) => d.id === draft.id);
  const review = draftReview(data, draft);
  const templates = data.documents.filter(
    (d) => d.kind === "outreach" && !isEmailDraft(d),
  );
  const contacts = data.contacts.filter(
    (c) =>
      !draft.payload.accountId ||
      c.accountId === null ||
      c.accountId === draft.payload.accountId,
  );
  const opportunities = data.opportunities.filter(
    (o) => o.accountId === draft.payload.accountId,
  );
  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function patch(p: Partial<EmailDraftPayload>) {
    setDraft((d) => ({ ...d, payload: { ...d.payload, ...p } }));
    setNotice("");
  }
  function open(d: EmailDraft) {
    if (dirty && !window.confirm("Discard unsaved email edits?")) return;
    setDraft(structuredClone(d));
    setBaseline(JSON.stringify(d));
    setNotice("");
    setPreview(false);
    setTemplate("");
  }
  async function persist() {
    const next: EmailDraft = {
      ...draft,
      title: draft.payload.subject.trim() || "Untitled email",
      payload: { ...draft.payload, updatedAt: new Date().toISOString() },
    };
    if (await save(next, !exists)) {
      setDraft(next);
      setBaseline(JSON.stringify(next));
      setNotice("Draft saved locally. Nothing was sent.");
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(emailCopyText(draft));
      setNotice("Copied current email text. Nothing was sent.");
    } catch {
      setNotice(
        "Clipboard unavailable. Use Preview to select and copy the text manually.",
      );
      setPreview(true);
    }
  }
  function useTemplate(doc: Document) {
    if (
      draft.content.trim() &&
      !window.confirm("Replace this draft's body with the reference text?")
    )
      return;
    setDraft((d) => ({
      ...d,
      content: doc.content,
      payload: { ...d.payload, sourceDocumentId: doc.id },
    }));
    setNotice(
      "Reference copied into the body. Review and personalize it before use.",
    );
  }
  return (
    <section className="email-zone">
      <div className="rw-section-heading">
        <div>
          <p className="rw-eyebrow">PRIVATE OUTREACH WORKBENCH</p>
          <h2>Email drafts</h2>
          <p>
            Prepare the next conversation. Review it here; send it yourself.
          </p>
        </div>
        <button
          className="rw-primary"
          disabled={busy}
          onClick={() =>
            open(newEmailDraft(crypto.randomUUID(), seedAccountId))
          }
        >
          New email draft
        </button>
      </div>
      <div className="email-layout">
        <aside className="email-list" aria-label="Saved email drafts">
          <label>
            Find a draft
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Subject, recipient, account…"
            />
          </label>
          <label>
            Draft status filter
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="">All statuses</option>
              <option value="draft">Draft</option>
              <option value="review">Ready for review</option>
              <option value="archived">Archived</option>
            </select>
          </label>
          <p>
            {saved.length} saved ·{" "}
            {saved.filter((d) => d.payload.status === "review").length} ready
            for review
          </p>
          {saved
            .filter(
              (d) =>
                (!filter || d.payload.status === filter) &&
                [
                  d.payload.subject,
                  d.payload.to,
                  data.accounts.find((a) => a.id === d.payload.accountId)?.name,
                ]
                  .join(" ")
                  .toLowerCase()
                  .includes(search.toLowerCase()),
            )
            .map((d) => (
              <button
                key={d.id}
                aria-current={d.id === draft.id ? "true" : undefined}
                disabled={busy}
                onClick={() => open(d)}
              >
                <strong>{d.payload.subject || "Untitled email"}</strong>
                <span>{d.payload.to || "No recipient yet"}</span>
                <small>
                  {data.accounts.find((a) => a.id === d.payload.accountId)
                    ?.name ?? "Unlinked"}{" "}
                  ·{" "}
                  {d.payload.status === "review"
                    ? "Ready for review"
                    : d.payload.status}
                </small>
              </button>
            ))}
          {!saved.length && (
            <p className="rw-empty">
              Your drafts will appear here after saving. Existing outreach
              references are available in the composer.
            </p>
          )}
        </aside>
        <form
          className="email-composer rw-edit"
          onSubmit={(e) => {
            e.preventDefault();
            void persist();
          }}
        >
          <div className="email-composer-heading">
            <h3>{exists ? "Edit email" : "New email"}</h3>
            <span>
              {dirty
                ? "Unsaved changes"
                : exists
                  ? "Saved locally"
                  : "Not saved yet"}
            </span>
          </div>
          <p className="email-boundary">
            Drafts only · no mailbox connection · no automatic sending
          </p>
          <fieldset disabled={busy}>
            <div className="rw-form-grid">
              <label>
                Account
                <select
                  value={draft.payload.accountId ?? ""}
                  onChange={(e) =>
                    patch({
                      accountId: e.target.value || null,
                      contactId: null,
                      opportunityId: null,
                      to: draft.payload.contactId ? "" : draft.payload.to,
                    })
                  }
                >
                  <option value="">No account link</option>
                  {data.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Contact
                <select
                  value={draft.payload.contactId ?? ""}
                  onChange={(e) => {
                    const c = data.contacts.find(
                      (c) => c.id === e.target.value,
                    );
                    patch({
                      contactId: c?.id ?? null,
                      to: c?.email ?? draft.payload.to,
                    });
                  }}
                >
                  <option value="">Manual recipient / no contact link</option>
                  {contacts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                      {c.email ? " · " + c.email : " · no email recorded"}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Opportunity
                <select
                  value={draft.payload.opportunityId ?? ""}
                  onChange={(e) =>
                    patch({ opportunityId: e.target.value || null })
                  }
                >
                  <option value="">No opportunity link</option>
                  {opportunities.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.title}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Review status
                <select
                  value={draft.payload.status}
                  onChange={(e) =>
                    patch({
                      status: e.target.value as EmailDraftPayload["status"],
                    })
                  }
                >
                  <option value="draft">Draft</option>
                  <option value="review">Ready for review</option>
                  <option value="archived">Archived</option>
                </select>
              </label>
            </div>
            <label>
              To
              <input
                type="email"
                multiple
                value={draft.payload.to}
                onChange={(e) => patch({ to: e.target.value })}
                maxLength={4000}
                placeholder="name@example.invalid"
              />
            </label>
            <label>
              Cc
              <input
                type="email"
                multiple
                value={draft.payload.cc}
                onChange={(e) => patch({ cc: e.target.value })}
                maxLength={4000}
                placeholder="Optional · comma-separated addresses"
              />
            </label>
            <label>
              Subject
              <input
                value={draft.payload.subject}
                onChange={(e) => patch({ subject: e.target.value })}
                maxLength={4000}
                placeholder="A clear, specific reason to connect"
              />
            </label>
            <label>
              Email body
              <textarea
                className="email-body"
                value={draft.content}
                onChange={(e) => {
                  setDraft((d) => ({ ...d, content: e.target.value }));
                  setNotice("");
                }}
                rows={15}
                maxLength={2000000}
                placeholder="Write a personal draft, or start from an outreach reference below…"
              />
            </label>
            <p className={review.blocked ? "rw-error" : "rw-callout"}>
              {review.warning}
            </p>
            <p className="email-boundary">
              Recipient addresses are saved snapshots, not identity changes.
              Selecting a contact does not establish outreach permission. Review
              status is not permission to send.
            </p>
            <div className="email-actions">
              <button className="rw-primary" type="submit">
                Save draft
              </button>
              <button type="button" onClick={() => setPreview(!preview)}>
                {preview ? "Hide preview" : "Preview"}
              </button>
              <button
                type="button"
                disabled={review.blocked || !draft.content.trim()}
                onClick={() => void copy()}
              >
                Copy email
              </button>
            </div>
            {notice && <p role="status">{notice}</p>}
            {preview && (
              <section className="email-preview" aria-label="Email preview">
                <h3>Plain-text preview</h3>
                <pre>{emailCopyText(draft)}</pre>
              </section>
            )}
            <details className="email-reference">
              <summary>
                Start from existing outreach material · {templates.length}{" "}
                references
              </summary>
              <p>
                Reference content is copied verbatim, never sent or treated as
                instructions. Personalize claims, names and offer details.
              </p>
              <label>
                Outreach reference
                <select
                  value={template}
                  onChange={(e) => setTemplate(e.target.value)}
                >
                  <option value="">Choose reference…</option>
                  {templates.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                disabled={!template}
                onClick={() => {
                  const doc = templates.find((d) => d.id === template);
                  if (doc) useTemplate(doc);
                }}
              >
                Use reference as body
              </button>
              {draft.payload.sourceDocumentId && (
                <small>
                  Source document:{" "}
                  {data.documents.find(
                    (d) => d.id === draft.payload.sourceDocumentId,
                  )?.title ?? draft.payload.sourceDocumentId}
                </small>
              )}
            </details>
          </fieldset>
        </form>
      </div>
    </section>
  );
}
