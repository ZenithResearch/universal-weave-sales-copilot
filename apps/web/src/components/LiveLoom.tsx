import { useEffect, useMemo, useRef } from "react";
import type { PlaybookEdge, PlaybookNode, PortablePlaybookVersion } from "@sales-copilot/contracts";
import type { GuidanceMove, ReplayCommit, ReplayProposal } from "@sales-copilot/inference-worker";
import { Icon } from "./Icon";

const NODE_WIDTH = 176;
const NODE_HEIGHT = 68;
const COLUMN_GAP = 40;
const ROW_GAP = 28;
const CANVAS_PADDING = 18;

interface LoomPosition {
  node: PlaybookNode;
  x: number;
  y: number;
}

interface LiveLoomProps {
  playbook: PortablePlaybookVersion;
  commits: readonly ReplayCommit[];
  currentNodeId: string | null;
  suggestions: readonly GuidanceMove[];
  latestProposal: ReplayProposal | null;
  eventCount: number;
  callState: "ready" | "live" | "paused" | "complete";
}

function edgeMap(edges: readonly PlaybookEdge[]): Map<string, PlaybookEdge[]> {
  const result = new Map<string, PlaybookEdge[]>();
  for (const edge of edges) {
    const outgoing = result.get(edge.source) ?? [];
    outgoing.push(edge);
    result.set(edge.source, outgoing);
  }
  for (const outgoing of result.values()) {
    outgoing.sort((left, right) => left.priority - right.priority);
  }
  return result;
}

function layoutPlaybook(playbook: PortablePlaybookVersion): LoomPosition[] {
  const outgoing = edgeMap(playbook.edges);
  const incomingCount = new Map(playbook.nodes.map((node) => [node.id, 0]));
  for (const edge of playbook.edges) {
    incomingCount.set(edge.target, (incomingCount.get(edge.target) ?? 0) + 1);
  }

  const depthById = new Map<string, number>();
  for (const root of playbook.roots) depthById.set(root, 0);
  for (let pass = 0; pass < playbook.nodes.length; pass += 1) {
    for (const edge of playbook.edges) {
      const sourceDepth = depthById.get(edge.source);
      if (sourceDepth === undefined) continue;
      depthById.set(edge.target, Math.max(depthById.get(edge.target) ?? 0, sourceDepth + 1));
    }
  }

  let fallbackDepth = Math.max(0, ...depthById.values());
  for (const node of playbook.nodes) {
    if (!depthById.has(node.id)) {
      fallbackDepth += 1;
      depthById.set(node.id, fallbackDepth);
    }
  }

  const laneById = new Map(playbook.nodes.map((node) => [node.id, 0]));
  let nextLane = 1;
  const markBranch = (startId: string, lane: number) => {
    const queue = [startId];
    const visited = new Set<string>();
    while (queue.length) {
      const nodeId = queue.shift();
      if (!nodeId || visited.has(nodeId)) continue;
      visited.add(nodeId);
      if (nodeId !== startId && (incomingCount.get(nodeId) ?? 0) > 1) continue;
      laneById.set(nodeId, Math.max(laneById.get(nodeId) ?? 0, lane));
      const next = outgoing.get(nodeId) ?? [];
      if (next.length === 1) queue.push(next[0]!.target);
    }
  };

  for (const [, edges] of outgoing) {
    if (edges.length < 2) continue;
    for (const branch of edges.slice(1)) {
      markBranch(branch.target, nextLane);
      nextLane += 1;
    }
  }

  const occupied = new Map<number, Set<number>>();
  return playbook.nodes.map((node) => {
    const depth = depthById.get(node.id) ?? 0;
    let lane = laneById.get(node.id) ?? 0;
    const lanes = occupied.get(depth) ?? new Set<number>();
    while (lanes.has(lane)) lane += 1;
    lanes.add(lane);
    occupied.set(depth, lanes);
    return {
      node,
      x: CANVAS_PADDING + lane * COLUMN_GAP,
      y: CANVAS_PADDING + depth * (NODE_HEIGHT + ROW_GAP)
    };
  });
}

function pathForEdge(source: LoomPosition, target: LoomPosition): string {
  const startX = source.x + NODE_WIDTH / 2;
  const startY = source.y + NODE_HEIGHT;
  const endX = target.x + NODE_WIDTH / 2;
  const endY = target.y;
  const skipsDepth = endY - startY > NODE_HEIGHT + ROW_GAP + 8;
  if (skipsDepth && Math.abs(startX - endX) < 1) {
    const bypassX = Math.max(8, startX - NODE_WIDTH / 2 - 10);
    return `M ${startX} ${startY} C ${startX} ${startY + 18}, ${bypassX} ${startY + 18}, ${bypassX} ${startY + 40} L ${bypassX} ${endY - 28} C ${bypassX} ${endY - 10}, ${endX} ${endY - 10}, ${endX} ${endY}`;
  }
  const control = Math.max(24, (endY - startY) * 0.42);
  return `M ${startX} ${startY} C ${startX} ${startY + control}, ${endX} ${endY - control}, ${endX} ${endY}`;
}

function titleCase(value: string): string {
  return value.replaceAll("_", " ").replace(/\b\w/g, (character) => character.toUpperCase());
}

export function LiveLoom({
  playbook,
  commits,
  currentNodeId,
  suggestions,
  latestProposal,
  eventCount,
  callState
}: LiveLoomProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const positions = useMemo(() => layoutPlaybook(playbook), [playbook]);
  const positionById = useMemo(() => new Map(positions.map((position) => [position.node.id, position])), [positions]);
  const committedIds = useMemo(() => new Set(commits.map((commit) => commit.nodeId)), [commits]);
  const traversedEdges = useMemo(() => {
    const result = new Set<string>();
    for (let index = 1; index < commits.length; index += 1) {
      const previous = commits[index - 1];
      const current = commits[index];
      if (previous && current) result.add(`${previous.nodeId}->${current.nodeId}`);
    }
    return result;
  }, [commits]);
  const suggestionRank = useMemo(
    () => new Map(suggestions.map((move, index) => [move.node.id, index + 1])),
    [suggestions]
  );
  const provisionalNodeId = latestProposal?.provisional ? latestProposal.nodeId : null;
  const currentCommit = commits.at(-1) ?? null;
  const maxX = Math.max(...positions.map((position) => position.x), 0);
  const maxY = Math.max(...positions.map((position) => position.y), 0);
  const canvasWidth = maxX + NODE_WIDTH + CANVAS_PADDING;
  const canvasHeight = maxY + NODE_HEIGHT + CANVAS_PADDING;
  const healthLabel = callState === "complete"
    ? "Path complete"
    : callState === "paused"
      ? "Tracking paused"
      : callState === "ready"
        ? "Waiting for audio"
        : provisionalNodeId
          ? "Interim hint active"
          : "Following final evidence";

  useEffect(() => {
    const scroll = scrollRef.current;
    const focusId = currentNodeId ?? suggestions[0]?.node.id ?? provisionalNodeId;
    const focus = focusId ? positionById.get(focusId) : null;
    if (!scroll || !focus) return;
    const target = Math.max(0, focus.y - (scroll.clientHeight - NODE_HEIGHT) / 2);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scroll.scrollTo({
      top: target,
      behavior: reducedMotion ? "auto" : "smooth"
    });
  }, [currentNodeId, positionById, provisionalNodeId, suggestions]);

  return (
    <section className="live-loom live-loom--readonly" aria-labelledby="loom-heading">
      <header className="loom-header">
        <div className="loom-title">
          <span className="loom-title-icon"><Icon name="weave" /></span>
          <div>
            <p className="eyebrow">Read-only conversation path</p>
            <h2 id="loom-heading">Live loom</h2>
          </div>
        </div>
        <div className="loom-health" aria-live="polite">
          <span className={`loom-live-dot is-${callState}`} aria-hidden="true" />
          <strong>{healthLabel}</strong>
          <small>Event {eventCount} · v{playbook.version} pinned</small>
        </div>
      </header>

      <div className="loom-toolbar">
        <p>The loom follows the transcript automatically. It does not accept input.</p>
        <div className="loom-legend" aria-label="Call loom legend">
          <span><i className="legend-swatch is-complete" /> Passed</span>
          <span><i className="legend-swatch is-current" /> Current</span>
          <span><i className="legend-swatch is-provisional" /> Live hint</span>
          <span><i className="legend-swatch is-suggested" /> Up next</span>
        </div>
      </div>

      <div className="loom-scroll" ref={scrollRef} tabIndex={0} aria-label="Scrollable read-only vertical playbook tree">
        <div className="loom-canvas" style={{ width: canvasWidth, height: canvasHeight }} role="group" aria-label="Playbook nodes and live path">
          <svg className="loom-edges" width={canvasWidth} height={canvasHeight} aria-hidden="true">
            <defs>
              <marker id="loom-arrow-idle" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                <path d="M0,0 L7,3.5 L0,7 z" className="loom-arrow loom-arrow--idle" />
              </marker>
              <marker id="loom-arrow-traversed" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                <path d="M0,0 L7,3.5 L0,7 z" className="loom-arrow loom-arrow--traversed" />
              </marker>
              <marker id="loom-arrow-suggested" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
                <path d="M0,0 L7,3.5 L0,7 z" className="loom-arrow loom-arrow--suggested" />
              </marker>
            </defs>
            {playbook.edges.map((edge) => {
              const source = positionById.get(edge.source);
              const target = positionById.get(edge.target);
              if (!source || !target) return null;
              const key = `${edge.source}->${edge.target}`;
              const traversed = traversedEdges.has(key);
              const suggested = edge.source === currentNodeId && suggestionRank.has(edge.target);
              const provisional = edge.target === provisionalNodeId;
              const state = traversed ? "traversed" : provisional ? "provisional" : suggested ? "suggested" : "idle";
              const marker = traversed ? "loom-arrow-traversed" : suggested || provisional ? "loom-arrow-suggested" : "loom-arrow-idle";
              return <path key={key} d={pathForEdge(source, target)} className={`loom-edge is-${state}`} markerEnd={`url(#${marker})`} />;
            })}
          </svg>

          {positions.map(({ node, x, y }) => {
            const rank = suggestionRank.get(node.id);
            const isCurrent = node.id === currentNodeId;
            const isComplete = committedIds.has(node.id) && !isCurrent;
            const isProvisional = node.id === provisionalNodeId && !isCurrent;
            const state = isCurrent ? "current" : isProvisional ? "provisional" : rank ? "suggested" : isComplete ? "complete" : "idle";
            const currentWasHumanSet = isCurrent && Boolean(currentCommit?.source.startsWith("human"));
            const badge = isCurrent
              ? currentWasHumanSet ? "Confirmed" : "Current"
              : isProvisional
                ? "Live hint"
                : rank
                  ? `Up next ${rank}`
                  : isComplete
                    ? "Passed"
                    : titleCase(node.kind);
            const content = (
              <>
                <span className="loom-node-topline">
                  <span className="loom-node-badge">{badge}</span>
                  {node.mandatory?.required ? <span className="loom-required">Required</span> : null}
                </span>
                <strong>{node.label}</strong>
                <small>{rank ? "Suggested by playbook" : titleCase(node.kind)}</small>
              </>
            );
            const style = { left: x, top: y, width: NODE_WIDTH, minHeight: NODE_HEIGHT };
            return <article className={`loom-node is-${state}`} style={style} key={node.id} aria-label={`${node.label}: ${badge}`}>{content}</article>;
          })}
        </div>
      </div>

      <footer className="loom-footer">
        <span><i className="loom-footer-mark is-committed" /> {commits.length} committed occurrence{commits.length === 1 ? "" : "s"}</span>
        <span><i className="loom-footer-mark is-hint" /> {provisionalNodeId ? "1 reversible hint" : "No provisional hint"}</span>
        <span><i className="loom-footer-mark is-next" /> {suggestions.length} suggested next move{suggestions.length === 1 ? "" : "s"}</span>
        <strong>Read-only mock view. Only final evidence and fixture events advance the path.</strong>
      </footer>
    </section>
  );
}
