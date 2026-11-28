import { useMemo } from "react";
import type { PlaybookNode, PortablePlaybookVersion } from "@sales-copilot/contracts";
import type { GuidanceMove, ReplayCommit, ReplayProposal } from "@sales-copilot/inference-worker";

interface EditorialLoomProps {
  playbook: PortablePlaybookVersion;
  commits: readonly ReplayCommit[];
  currentNodeId: string | null;
  suggestions: readonly GuidanceMove[];
  latestProposal: ReplayProposal | null;
  callState: "ready" | "live" | "paused" | "complete";
}

interface PathEntry {
  commit: ReplayCommit;
  node: PlaybookNode;
  position: number;
}

function titleCase(value: string): string {
  return value.replaceAll("_", " ").replace(/\b\w/g, (character) => character.toUpperCase());
}

function spokenGuidance(node: PlaybookNode | null): string {
  if (!node) return "Listen for a confirmed signal before changing course.";
  return node.language_variants?.[0] ?? node.guidance;
}

function stateLabel(callState: EditorialLoomProps["callState"], provisional: boolean): string {
  if (callState === "complete") return "Path complete";
  if (callState === "paused") return "Tracking paused";
  if (callState === "ready") return "Ready to listen";
  return provisional ? "Tentative signal" : "Tracking confirmed speech";
}

function sourceLabel(commit: ReplayCommit | null, callState: EditorialLoomProps["callState"]): string {
  if (!commit) return callState === "ready" ? "Pre-call" : "Listening";
  if (commit.source.startsWith("human")) return "Rep confirmed";
  return "Confirmed speech";
}

export function EditorialLoom({
  playbook,
  commits,
  currentNodeId,
  suggestions,
  latestProposal,
  callState
}: EditorialLoomProps) {
  const nodeById = useMemo(
    () => new Map(playbook.nodes.map((node) => [node.id, node])),
    [playbook.nodes]
  );
  const currentNode = currentNodeId ? nodeById.get(currentNodeId) ?? null : null;
  const pathEntries = useMemo(() => commits
    .map((commit, index) => ({
      commit,
      node: nodeById.get(commit.nodeId),
      position: index + 1
    }))
    .filter((entry): entry is PathEntry => Boolean(entry.node)), [commits, nodeById]);
  const currentEntry = currentNode ? pathEntries.at(-1) ?? null : null;
  const completedEntries = currentEntry ? pathEntries.slice(0, -1) : pathEntries;
  const recentCompleted = completedEntries.slice(-3);
  const previousNode = completedEntries.at(-1)?.node ?? null;
  const provisionalNode = latestProposal?.provisional
    ? nodeById.get(latestProposal.nodeId) ?? null
    : null;
  const nextMoves = suggestions.slice(0, 2);
  const hiddenMoveCount = Math.max(0, suggestions.length - nextMoves.length);
  const primaryMove = nextMoves[0] ?? null;
  const status = stateLabel(callState, Boolean(provisionalNode));
  const complete = callState === "complete";
  const guidanceText = complete
    ? "The live path is complete. Review the transcript before deciding the next action."
    : spokenGuidance(primaryMove?.node ?? null);
  const guidanceReason = primaryMove?.reason ?? "Waiting for the conversation to establish the next approved move.";
  const transition = currentNode
    ? `${previousNode?.label ?? "Call start"} → ${currentNode.label}`
    : "Waiting for the first confirmed call step";
  const announcedPath = [
    currentNode ? "Current step: " + currentNode.label + "." : "No current step detected.",
    nextMoves.length ? "Likely next: " + nextMoves.map((move) => move.node.label).join(" or ") + "." : "No next move yet."
  ].join(" ");

  return (
    <section className="editorial-loom" aria-labelledby="loom-heading">
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">{announcedPath}</p>

      <header className="editorial-loom__masthead">
        <div>
          <p className="editorial-kicker">Guidance / v{playbook.version}</p>
          <h2 id="loom-heading">Call guidance</h2>
        </div>
        <div className="editorial-loom__status">
          <span className={"editorial-status-dot is-" + callState} aria-hidden="true" />
          <strong>{status}</strong>
          <small>{commits.length} {commits.length === 1 ? "step" : "steps"} tracked</small>
        </div>
      </header>

      <section className="editorial-now" data-call-state={callState} aria-labelledby="now-heading">
        <div className="editorial-now__index" aria-hidden="true">
          <span>STEP</span>
          <strong>{String(currentEntry?.position ?? 0).padStart(2, "0")}</strong>
          <small>current</small>
        </div>
        <div className="editorial-now__copy">
          <div className="editorial-now__meta">
            <p className="editorial-kicker" id="now-heading">Where you are</p>
            <span>{sourceLabel(currentEntry?.commit ?? null, callState)}</span>
          </div>
          <h3>{currentNode?.label ?? "No call step detected yet"}</h3>
          <p className="editorial-now__transition"><span aria-hidden="true">↳</span>{transition}</p>
          <div className="editorial-now__cue" data-state={complete ? "complete" : "suggestion"}>
            <div className="editorial-now__cue-label">
              <span>{complete ? "Call complete" : "Could say"}</span>
              {!complete ? <small>Optional</small> : null}
            </div>
            <p>{guidanceText}</p>
            {!complete ? <small className="editorial-now__why"><strong>Why</strong>{guidanceReason}</small> : null}
          </div>
        </div>
      </section>

      <div
        className="editorial-loom__body editorial-tree"
        role="region"
        aria-label="Read-only conversation path and likely next moves"
        tabIndex={0}
      >
        <section className="editorial-path" aria-labelledby="completed-path-heading">
          <div className="editorial-section-heading">
            <h3 id="completed-path-heading">Completed path</h3>
            <span>{completedEntries.length > recentCompleted.length
              ? `Last ${recentCompleted.length} of ${completedEntries.length}`
              : `${completedEntries.length} completed`}</span>
          </div>
          <ol className="editorial-path__list">
            {recentCompleted.length ? recentCompleted.map((entry) => (
              <li key={entry.commit.occurrenceId} data-state="passed">
                <span>{String(entry.position).padStart(2, "0")}</span>
                <div><small>Complete</small><strong>{entry.node.label}</strong></div>
                <em>{titleCase(entry.node.kind)}</em>
              </li>
            )) : (
              <li className="is-empty" data-state="empty">
                <span>00</span>
                <div><small>Waiting</small><strong>No completed steps yet</strong></div>
              </li>
            )}
            {currentEntry ? (
              <li data-state="current" aria-current="step">
                <span>{String(currentEntry.position).padStart(2, "0")}</span>
                <div><small>Current</small><strong>{currentEntry.node.label}</strong></div>
                <em>{titleCase(currentEntry.node.kind)}</em>
              </li>
            ) : null}
          </ol>
        </section>

        <section className="editorial-branches" aria-labelledby="next-routes-heading">
          <div className="editorial-section-heading">
            <h3 id="next-routes-heading">Likely next moves</h3>
            <span>{hiddenMoveCount ? `${nextMoves.length} shown · +${hiddenMoveCount} more` : `${nextMoves.length} available`}</span>
          </div>
          <div className="editorial-branches__grid">
            {nextMoves.length ? nextMoves.map((move, index) => {
              const provisional = provisionalNode?.id === move.node.id;
              const required = Boolean(move.node.mandatory?.required);
              const routeState = provisional ? "provisional" : required ? "required" : "eligible";
              const routeLabel = provisional
                ? latestProposal?.offPath ? "Possible detour" : "Tentative"
                : required ? "Required" : index === 0 ? "Recommended" : "Alternative";
              const routeReason = provisional && latestProposal?.matchedPhrases[0]
                ? `Live signal: “${latestProposal.matchedPhrases[0]}”`
                : move.reason;

              return (
                <article data-state={routeState} data-priority={index + 1} key={move.node.id}>
                  <div className="editorial-route-meta">
                    <span>{String(index + 1).padStart(2, "0")} / {index === 0 ? "PRIMARY" : "SECONDARY"}</span>
                    <small>{routeLabel}</small>
                  </div>
                  <h4>{move.node.label}</h4>
                  <p className="editorial-route__reason"><span>Why</span>{routeReason}</p>
                  <p className="editorial-route__guidance"><span>Optional phrase</span>{spokenGuidance(move.node)}</p>
                </article>
              );
            }) : (
              <article className="is-empty" data-state="empty">
                <div className="editorial-route-meta"><span>00 / WAITING</span><small>Listening</small></div>
                <h4>No next move yet</h4>
                <p className="editorial-route__reason"><span>Why</span>The transcript has not established another approved route.</p>
              </article>
            )}
          </div>
        </section>
      </div>

      <footer className="editorial-loom__footer">
        <span>READ ONLY</span>
        <p>Updates from the transcript. You stay in control.</p>
        <strong>{commits.length} CONFIRMED</strong>
      </footer>
    </section>
  );
}
