import { useEffect, useMemo, useRef, useState } from "react";
import type { NormalizedCallEvent } from "@sales-copilot/contracts";
import { replayCall } from "@sales-copilot/inference-worker";
import { Icon, type IconName } from "./components/Icon";
import { LeadListView } from "./components/LeadListView";
import { VoiceDialer } from "./components/VoiceDialer";
import { TwilioSettings } from "./components/TwilioSettings";
import type { VoiceLead } from "./sales/voice";
import { BusinessWorkspace } from "./components/BusinessWorkspace";
import { EditorialLoom } from "./components/EditorialLoom";
import { demoEvents, demoLead, demoPlaybook } from "./fixtures/demo-call";

type WorkspaceView = "leads" | "live" | "research" | "twilio";
type MockCallState = "ready" | "live" | "paused" | "complete";

const MOCK_CALL_TIMELINE_MS = 61_000;
const MOCK_AUDIO_FALLBACK_SECONDS = 56.33875;
const mockCallStartedAt = Date.parse(
  demoEvents[0]?.occurred_at ?? "2026-08-28T16:02:00.000Z",
);

function initialWorkspaceView(): WorkspaceView {
  const view = new URLSearchParams(window.location.search).get("view");
  if (view === "research" || view === "twilio") return view;
  return view === "live" || view === "replay" ? "live" : "leads";
}

const navigation: Array<{
  label: string;
  icon: IconName;
  view?: WorkspaceView;
}> = [
  { label: "Sales list", icon: "people", view: "leads" },
  { label: "Business workspace", icon: "insights", view: "research" },
  { label: "Live call", icon: "calls", view: "live" },
  { label: "Playbooks", icon: "book" },
  { label: "Calls", icon: "activity" },
  { label: "Insights", icon: "insights" },
  { label: "Twilio settings", icon: "settings", view: "twilio" },
];

function formatTime(milliseconds: number): string {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function eventOffsetMilliseconds(event: NormalizedCallEvent): number {
  if (
    event.type === "transcript.interim" ||
    event.type === "transcript.final"
  ) {
    const end = (event.payload as { end_ms?: unknown }).end_ms;
    if (typeof end === "number") return end;
  }
  return Math.max(0, Date.parse(event.occurred_at) - mockCallStartedAt);
}

export function App() {
  const [workspaceView, setWorkspaceView] =
    useState<WorkspaceView>(initialWorkspaceView);
  const [voiceLead, setVoiceLead] = useState<VoiceLead | null>(null);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [audioTime, setAudioTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(
    MOCK_AUDIO_FALLBACK_SECONDS,
  );
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const transcriptFollowingRef = useRef(true);

  const callTimeMs = Math.min(
    MOCK_CALL_TIMELINE_MS,
    (audioTime / Math.max(audioDuration, 0.01)) * MOCK_CALL_TIMELINE_MS,
  );
  const visibleEvents = useMemo(
    () =>
      demoEvents.filter(
        (event) => eventOffsetMilliseconds(event) <= callTimeMs,
      ),
    [callTimeMs],
  );
  const replay = useMemo(
    () => replayCall(demoPlaybook, demoLead, visibleEvents),
    [visibleEvents],
  );
  const displayTranscript = useMemo(
    () =>
      replay.transcript.filter((segment) => {
        if (segment.final) return true;
        return !replay.transcript.some(
          (candidate) =>
            candidate.final &&
            candidate.speaker === segment.speaker &&
            candidate.start_ms <= segment.end_ms &&
            candidate.end_ms >= segment.start_ms,
        );
      }),
    [replay.transcript],
  );
  const latestDisplaySegment = displayTranscript.at(-1) ?? null;
  const latestFinalSegment =
    [...displayTranscript].reverse().find((segment) => segment.final) ?? null;
  const currentId = replay.currentNode?.id ?? null;
  const latestRawSegment = replay.transcript.at(-1) ?? null;
  const latestProposal = latestRawSegment
    ? (replay.proposals
        .filter((proposal) =>
          proposal.evidenceSegmentIds.includes(latestRawSegment.segment_id),
        )
        .sort((left, right) => right.confidence - left.confidence)[0] ?? null)
    : null;
  const liveProposal =
    latestProposal?.provisional &&
    latestRawSegment &&
    !latestRawSegment.final &&
    latestProposal.evidenceSegmentIds.includes(latestRawSegment.segment_id)
      ? latestProposal
      : null;
  const evidenceIds = new Set(latestProposal?.evidenceSegmentIds ?? []);
  const callFinished = ended || visibleEvents.length >= demoEvents.length;
  const callState: MockCallState = callFinished
    ? "complete"
    : playing
      ? "live"
      : audioTime > 0
        ? "paused"
        : "ready";
  const progress = Math.min(
    100,
    (audioTime / Math.max(audioDuration, 0.01)) * 100,
  );
  const disclosureConfirmed = replay.commits.some(
    (commit) => commit.nodeId === "recording-disclosure",
  );
  const captureState = !replay.captureAllowed
    ? "paused"
    : disclosureConfirmed
      ? "confirmed"
      : "required";
  const captureLabel =
    captureState === "paused"
      ? "Capture paused"
      : captureState === "confirmed"
        ? "Disclosure confirmed"
        : "Disclosure required";

  useEffect(() => {
    const url = new URL(window.location.href);
    if (workspaceView === "leads") url.searchParams.delete("view");
    else url.searchParams.set("view", workspaceView);
    window.history.replaceState({}, "", url);
  }, [workspaceView]);

  useEffect(() => {
    const transcript = transcriptRef.current;
    if (!transcript || !transcriptFollowingRef.current) return;
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    transcript.scrollTo({
      top: transcript.scrollHeight,
      behavior: reducedMotion ? "auto" : "smooth",
    });
  }, [displayTranscript.length]);

  async function toggleCall() {
    const audio = audioRef.current;
    if (!audio || audioError) return;
    if (callFinished || audio.currentTime >= audio.duration - 0.05) {
      audio.currentTime = 0;
      setAudioTime(0);
      setEnded(false);
    }
    if (audio.paused) {
      try {
        await audio.play();
      } catch {
        setAudioError(
          "The mock audio could not start. Use the audio controls below to retry.",
        );
      }
    } else {
      audio.pause();
    }
  }

  function resetCall() {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    setAudioTime(0);
    setPlaying(false);
    setEnded(false);
    setAudioError(null);
  }

  const statusLabel =
    callState === "complete"
      ? "Call complete"
      : callState === "live"
        ? "Live"
        : callState === "paused"
          ? "Paused"
          : "Ready";

  function openVoiceDialer(lead: VoiceLead) {
    if (!voiceBusy) {
      resetCall();
      setVoiceLead(lead);
    }
    setWorkspaceView("live");
  }

  return (
    <div
      className={`app-shell ${workspaceView === "live" ? "app-shell--live" : ""}`}
    >
      <aside className="sidebar">
        <div className="brand-mark" aria-label="Weave sales copilot">
          <span className="brand-icon">
            <Icon name="weave" />
          </span>
          <span>weave</span>
        </div>
        <nav aria-label="Primary navigation">
          <ul className="nav-list">
            {navigation.map((item) => (
              <li key={item.label}>
                <button
                  aria-label={item.label}
                  aria-current={
                    item.view === workspaceView ? "page" : undefined
                  }
                  className={`nav-item ${item.view === workspaceView ? "is-active" : ""}`}
                  disabled={!item.view}
                  onClick={() => item.view && setWorkspaceView(item.view)}
                  title={
                    !item.view ? "Planned after the mock-live slice" : undefined
                  }
                >
                  <Icon name={item.icon} />
                  <span>{item.label}</span>
                  {!item.view ? <small>Soon</small> : null}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <div className="sidebar-foot">
          <div className="system-state">
            <span className="pulse-dot" /> {voiceLead ? "Voice pilot" : "Mock dialler connected"}
          </div>
          <div className="profile-chip">
            <span>AR</span>
            <div>
              <strong>Alex Rivera</strong>
              <small>Sales rep · synthetic</small>
            </div>
          </div>
        </div>
      </aside>

      <LeadListView
        hidden={workspaceView !== "leads"}
        voiceBusy={voiceBusy}
        onOpenVoice={openVoiceDialer}
        onOpenLiveCall={() => {
          if (!voiceBusy) setVoiceLead(null);
          setWorkspaceView("live");
        }}
        onOpenProspectLists={() => {
          const url = new URL(location.href);
          url.searchParams.set("view", "research");
          url.searchParams.set("section", "lists");
          history.replaceState({}, "", url);
          setWorkspaceView("research");
        }}
      />
      {voiceLead && <VoiceDialer
        key={JSON.stringify(voiceLead)}
        lead={voiceLead}
        hidden={workspaceView !== "live"}
        onBusy={setVoiceBusy}
        onBack={() => setWorkspaceView("leads")}
        onConfigure={() => setWorkspaceView("twilio")}
      />}
      {workspaceView === "research" && <BusinessWorkspace />}
      {workspaceView === "twilio" && <TwilioSettings callActive={voiceBusy} onOpenVoice={openVoiceDialer} />}
      {workspaceView === "live" && !voiceLead && (
        <main className="workspace live-call-workspace">
          <header className="live-command-bar">
            <div className="live-call-identity">
              <p className="editorial-kicker">Live call / 042</p>
              <div>
                <span className="company-avatar">NL</span>
                <div>
                  <h1>Northstar discovery</h1>
                  <p>Maya Kim · VP Revenue Operations · Northstar Labs</p>
                </div>
              </div>
            </div>

            <div className="live-call-readout">
              <span
                className={"live-call-state is-" + callState}
                role="status"
                aria-live="polite"
              >
                <i /> {statusLabel}
              </span>
              <strong>
                {formatTime(callTimeMs)} <small>/ 1:01</small>
              </strong>
            </div>

            <div className="live-call-controls">
              <button className="button button--quiet" onClick={resetCall}>
                <Icon name="reset" /> Restart
              </button>
              <button
                className="button button--primary"
                onClick={toggleCall}
                disabled={Boolean(audioError)}
              >
                <Icon name={playing ? "pause" : "play"} />{" "}
                {callFinished
                  ? "Replay"
                  : playing
                    ? "Pause"
                    : audioTime > 0
                      ? "Resume"
                      : "Start call"}
              </button>
            </div>

            <div className="live-command-progress" aria-hidden="true">
              <i style={{ width: progress + "%" }} />
            </div>
            <audio
              className="live-call-engine"
              ref={audioRef}
              preload="metadata"
              aria-label="Synthetic Northstar mock call audio"
              src="/demo/northstar-discovery-mock-call.mp3"
              onCanPlay={() => setAudioError(null)}
              onLoadedMetadata={(event) =>
                setAudioDuration(
                  Number.isFinite(event.currentTarget.duration)
                    ? event.currentTarget.duration
                    : MOCK_AUDIO_FALLBACK_SECONDS,
                )
              }
              onPlay={() => {
                setPlaying(true);
                setEnded(false);
              }}
              onPause={() => setPlaying(false)}
              onTimeUpdate={(event) =>
                setAudioTime(event.currentTarget.currentTime)
              }
              onSeeked={(event) =>
                setAudioTime(event.currentTarget.currentTime)
              }
              onEnded={(event) => {
                setAudioTime(event.currentTarget.duration);
                setPlaying(false);
                setEnded(true);
              }}
              onError={() =>
                setAudioError(
                  "Mock audio unavailable; the call view remains safe and idle.",
                )
              }
            />
            {audioError ? (
              <p className="live-call-error" role="alert">
                {audioError}
              </p>
            ) : null}
          </header>

          <section
            className="live-context-ribbon"
            aria-label="Critical call context"
          >
            <span>
              <small>Segment</small>
              <strong>Mid-market</strong>
            </span>
            <span>
              <small>Capture</small>
              <strong className={"capture-state is-" + captureState}>
                <i /> {captureLabel}
              </strong>
            </span>
            <span>
              <small>Playbook</small>
              <strong>Northstar v{demoPlaybook.version}</strong>
            </span>
            <span>
              <small>Source</small>
              <strong>Synthetic demo</strong>
            </span>
          </section>

          <div className="live-call-layout">
            <EditorialLoom
              playbook={demoPlaybook}
              commits={replay.commits}
              currentNodeId={currentId}
              suggestions={replay.suggestions}
              latestProposal={liveProposal}
              callState={callState}
            />

            <section
              className="panel transcript-panel live-transcript-panel"
              aria-labelledby="transcript-heading"
            >
              <header className="editorial-transcript-header">
                <div>
                  <p className="editorial-kicker">
                    Conversation / synchronized
                  </p>
                  <h2 id="transcript-heading">Live transcript</h2>
                </div>
                <div>
                  <span className={"editorial-status-dot is-" + callState} />
                  <strong>{playing ? "Listening" : statusLabel}</strong>
                  <small>{displayTranscript.length} segments</small>
                </div>
              </header>

              <p className="sr-only" role="status" aria-live="polite">
                {latestFinalSegment
                  ? (latestFinalSegment.speaker === "agent"
                      ? "Rep: "
                      : "Prospect: ") + latestFinalSegment.text
                  : ""}
              </p>

              <div
                className="transcript-feed"
                ref={transcriptRef}
                role="region"
                aria-label="Live call transcript"
                tabIndex={0}
                onScroll={(event) => {
                  const feed = event.currentTarget;
                  transcriptFollowingRef.current =
                    feed.scrollHeight - feed.scrollTop - feed.clientHeight < 72;
                }}
              >
                {displayTranscript.length === 0 ? (
                  <div className="empty-state">
                    <Icon name="calls" />
                    <h3>
                      {callState === "ready"
                        ? "Ready for the mock call"
                        : "Waiting for speech"}
                    </h3>
                    <p>
                      Start the synthetic audio. The transcript and loom will
                      follow the same evidence stream.
                    </p>
                  </div>
                ) : (
                  displayTranscript.map((segment) => (
                    <article
                      className={
                        "segment segment--" +
                        segment.speaker +
                        (segment.final ? "" : " is-interim") +
                        (evidenceIds.has(segment.segment_id)
                          ? " is-evidence"
                          : "") +
                        (segment.eventId === latestDisplaySegment?.eventId
                          ? " is-latest"
                          : "")
                      }
                      key={segment.eventId}
                    >
                      <div className="speaker-avatar">
                        {segment.speaker === "agent" ? "AR" : "MK"}
                      </div>
                      <div className="segment-body">
                        <div className="segment-meta">
                          <strong>
                            {segment.speaker === "agent"
                              ? "Alex · Rep"
                              : "Maya · Prospect"}
                          </strong>
                          <span>{formatTime(segment.start_ms)}</span>
                          <span
                            className={
                              "finality " + (segment.final ? "" : "is-live")
                            }
                          >
                            {segment.final ? "Final" : "Interim"}
                          </span>
                          {evidenceIds.has(segment.segment_id) ? (
                            <span className="evidence-tag">
                              <Icon name="evidence" /> Evidence
                            </span>
                          ) : null}
                        </div>
                        <p>{segment.text}</p>
                      </div>
                    </article>
                  ))
                )}
              </div>

              <footer className="editorial-transcript-footer">
                <span>
                  {replay.gaps.length
                    ? replay.gaps.length + " capture gap"
                    : "No capture gaps"}
                </span>
                <strong>Synced to loom</strong>
              </footer>
            </section>
          </div>
        </main>
      )}
    </div>
  );
}
