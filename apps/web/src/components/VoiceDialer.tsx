import { useEffect, useRef, useState } from "react";
import type { Call, Device } from "@twilio/voice-sdk";
import { voiceFinished, voiceOutcomes, voiceRequest, type VoiceCall, type VoiceLead, type VoiceOutcome, type VoiceStatus } from "../sales/voice";
import { Icon } from "./Icon";

const statusLabels: Record<VoiceStatus, string> = {
  preparing: "Opening browser audio",
  dialing: "Dialing",
  ringing: "Ringing",
  connected: "Connected",
  ended: "Call ended",
  "no-answer": "No answer",
  busy: "Busy",
  canceled: "Canceled",
  failed: "Call failed",
  unconfirmed: "Browser call ended · carrier status unconfirmed",
};

function mergeCall(current: VoiceCall | null, update: VoiceCall): VoiceCall {
  if (current?.id !== update.id) return update;
  return {
    ...update,
    outcome: current.outcome ?? update.outcome,
    tracking: current.tracking.path.length > update.tracking.path.length ? current.tracking : update.tracking,
  };
}

export function VoiceDialer({ lead, hidden, onBusy, onBack, onConfigure }: {
  lead: VoiceLead;
  hidden: boolean;
  onBusy: (busy: boolean) => void;
  onBack: () => void;
  onConfigure: () => void;
}) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [call, setCall] = useState<VoiceCall | null>(null);
  const [history, setHistory] = useState<VoiceCall[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [active, setActive] = useState(false);
  const [saving, setSaving] = useState(false);
  const [marking, setMarking] = useState(false);
  const [trackingError, setTrackingError] = useState("");
  const [outcome, setOutcome] = useState<VoiceOutcome | "">("");
  const [error, setError] = useState("");
  const [statusError, setStatusError] = useState(false);
  const connection = useRef<{ device?: Device; call?: Call; closed: boolean; hangUp?: () => void } | null>(null);
  const trackedCall = useRef<string | null>(null);
  const selection = useRef({ listId: lead.listId, leadId: lead.leadId, personId: lead.personId }).current;

  async function refreshHistory() {
    setHistory(await voiceRequest<VoiceCall[]>("/history?" + new URLSearchParams(selection)));
  }

  useEffect(() => {
    if (hidden) return;
    let current = true;
    void voiceRequest<{ enabled: boolean }>("/").then(
      (data) => { if (current) setEnabled(data.enabled); },
      () => {
        if (!current) return;
        setEnabled(false);
        setError("The local voice service could not be reached.");
      },
    );
    return () => { current = false; };
  }, [hidden]);

  useEffect(() => {
    void refreshHistory().catch(() => setStatusError(true));
    return () => connection.current?.device?.destroy();
  }, []);

  useEffect(() => {
    const id = call?.id;
    if (!id || (!active && call?.status !== "unconfirmed")) return;
    let canceled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let elapsed = 0;
    async function poll() {
      elapsed += 1;
      try {
        const update = await voiceRequest<VoiceCall>("/calls/" + id);
        if (canceled || trackedCall.current !== id) return;
        setCall((current) => mergeCall(current, update));
        setStatusError(false);
        if (voiceFinished(update.status) && update.status !== "unconfirmed") return;
      } catch {
        if (canceled) return;
        setStatusError(true);
      }
      if (!canceled && (active || elapsed < 20)) timer = setTimeout(poll, 1500);
    }
    timer = setTimeout(poll, 400);
    return () => { canceled = true; clearTimeout(timer); };
  }, [call?.id, active]);

  async function dial() {
    if (!confirmed || !enabled || (connection.current && !connection.current.closed)) return;
    const attempt: NonNullable<typeof connection.current> = { closed: false };
    connection.current = attempt;
    trackedCall.current = null;
    let id: string | undefined;
    setError("");
    setTrackingError("");
    setStatusError(false);
    setCall(null);
    setOutcome("");
    setActive(true);
    onBusy(true);

    async function close() {
      if (attempt.closed) return;
      attempt.closed = true;
      attempt.device?.destroy();
      setActive(false);
      onBusy(false);
      if (!id) return;
      setCall((current) => current && current.id === id && !voiceFinished(current.status) ?
        { ...current, status: "unconfirmed" } : current);
      try {
        const update = await voiceRequest<VoiceCall>("/calls/" + id + "/close", {});
        if (trackedCall.current === id) {
          setCall((current) => mergeCall(current, update));
        }
        await refreshHistory();
      } catch {
        setStatusError(true);
      }
    }

    attempt.hangUp = () => {
      attempt.call?.disconnect();
      void close();
    };
    try {
      const { Device } = await import("@twilio/voice-sdk");
      if (attempt.closed) return;
      const session = await voiceRequest<{ call: VoiceCall; token: string }>("/calls", {
        ...selection, number: lead.number, policy: lead.policy, confirmed: true,
      });
      id = session.call.id;
      if (attempt.closed) {
        await voiceRequest("/calls/" + id + "/close", {});
        return;
      }
      trackedCall.current = id;
      setCall(session.call);
      const device = new Device(session.token, { closeProtection: true });
      attempt.device = device;
      device.on("error", () => {
        if (attempt.closed) return;
        setError("Twilio reported an audio or connection error.");
      });
      const phone = await device.connect({ params: { WeaveCallId: id } });
      if (attempt.closed) {
        phone.disconnect();
        return;
      }
      attempt.call = phone;
      phone.on("disconnect", () => void close());
      phone.on("cancel", () => void close());
      phone.on("reject", () => void close());
      phone.on("error", () => {
        setError("Twilio reported an audio or connection error.");
        if (phone.status() === "closed") void close();
      });
      if (phone.status() === "closed") await close();
    } catch (failure) {
      if (attempt.closed) return;
      setError(failure instanceof Error && /^This number|^Select a contact|^Twilio calling/.test(failure.message)
        ? failure.message : "The call could not start. Check microphone access and the Twilio configuration.");
      await close();
    }
  }

  async function markStage(nodeId: string) {
    if (!call || !active || call.status !== "connected" || marking) return;
    const { id, tracking } = call;
    setMarking(true);
    setTrackingError("");
    try {
      const update = await voiceRequest<VoiceCall>("/calls/" + id + "/stage", {
        nodeId,
        previousOccurrenceId: tracking.path.at(-1)?.occurrenceId ?? null,
      });
      setCall((current) => current?.id === id ? mergeCall(current, { ...update, status: current.status }) : current);
      if (connection.current?.closed) {
        await refreshHistory().catch(() => setStatusError(true));
      }
    } catch (failure) {
      setTrackingError(failure instanceof Error ? failure.message : "Weave couldn’t save the stage.");
    } finally {
      setMarking(false);
    }
  }

  async function saveOutcome() {
    if (!call || !outcome || saving) return;
    setSaving(true);
    setError("");
    try {
      const updated = await voiceRequest<VoiceCall>("/calls/" + call.id + "/outcome", { outcome });
      if (trackedCall.current === call.id) setCall((current) => mergeCall(current, updated));
      await refreshHistory();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The call outcome could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="workspace live-call-workspace voice-workspace" hidden={hidden}>
      <header className="live-command-bar">
        <div className="live-call-identity">
          <p className="editorial-kicker">Live call</p>
          <h1>{lead.name}</h1>
          <p>{lead.number}</p>
        </div>
        <button className="button button--quiet" onClick={onBack}>Sales list</button>
      </header>
      <div className="voice-content">
        <section className="voice-panel" aria-label="Call controls">
          <h2>Phone call</h2>
          <p role="status">{call ? statusLabels[call.status] : active ? "Preparing call…" : "Ready to call"}</p>
          {enabled === false && (
            <div className="voice-actions">
              <p>Twilio calling is off.</p>
              <button className="button button--quiet" onClick={onConfigure}>Configure Twilio</button>
            </div>
          )}
          {!active && <label className="voice-permission">
            <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
            I have permission to call this test contact.
          </label>}
          <div className="voice-actions">
            {active ? (
              <button className="button button--quiet" onClick={() => connection.current?.hangUp?.()}>
                Hang up
              </button>
            ) : (
              <button className="button button--primary" onClick={() => void dial()}
                disabled={!confirmed || !enabled || saving || marking}>
                <Icon name="calls" /> Call {lead.name}
              </button>
            )}
          </div>
          {error && <p role="alert">{error}</p>}
          {statusError && <p role="status">Weave couldn’t refresh call status or history.</p>}
        </section>
        <section className="voice-panel" aria-label="Playbook tracking">
          <h2>Playbook tracking</h2>
          {call?.tracking.path.length ? (
            <ol className="voice-stage-path" aria-label="Marked stages" aria-live="polite">
              {call.tracking.path.map(({ occurrenceId, label }, index) => (
                <li key={occurrenceId} aria-current={index === call.tracking.path.length - 1 ? "step" : undefined}>
                  {label}
                </li>
              ))}
            </ol>
          ) : (
            <p>{active && call?.status === "connected" ? "No stages marked yet." : "Mark stages during a connected call."}</p>
          )}
          {active && call?.status === "connected" && call.tracking.stages.length > 0 && (
            <div className="voice-actions" role="group" aria-label="Mark a stage">
              {call.tracking.stages.map(({ id, label }) => (
                <button key={id} className="button button--quiet" disabled={marking}
                  onClick={() => void markStage(id)}>Mark {label}</button>
              ))}
            </div>
          )}
          {trackingError && <p role="alert">{trackingError}</p>}
        </section>
        <section className="voice-panel voice-outcomes" aria-label="Call outcomes">
          <h2>Outcome</h2>
          {call?.outcome ? <p role="status">Saved · {voiceOutcomes[call.outcome]}</p> : null}
          {call && !active && voiceFinished(call.status) && !call.outcome && (
            <form className="voice-actions" onSubmit={(event) => { event.preventDefault(); void saveOutcome(); }}>
              <label>
                Call result
                <select value={outcome} onChange={(event) => setOutcome(event.target.value as VoiceOutcome | "")}>
                  <option value="">Choose outcome</option>
                  {Object.entries(voiceOutcomes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <button className="button button--primary" disabled={!outcome || saving}>Save outcome</button>
            </form>
          )}
          {history.length > 0 ? (
            <ul className="voice-history">
              {history.map((past) => (
                <li key={past.id}>
                  <time dateTime={past.createdAt}>{new Date(past.createdAt).toLocaleString()}</time>
                  <span>{past.outcome ? voiceOutcomes[past.outcome] : statusLabels[past.status]}</span>
                  {voiceFinished(past.status) && past.id !== call?.id && (!past.outcome || past.tracking.path.length > 0) && (
                    <button className="button button--quiet" disabled={active || saving || marking} onClick={() => {
                      trackedCall.current = past.id;
                      setCall(past);
                      setOutcome("");
                      setTrackingError("");
                    }}>{past.outcome ? "View call" : "Add outcome"}</button>
                  )}
                </li>
              ))}
            </ul>
          ) : <p>Call history will appear here.</p>}
        </section>
      </div>
    </main>
  );
}
