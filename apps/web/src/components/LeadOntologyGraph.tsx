import { useMemo, useState } from "react";
import type { CanonicalPersonRecord, SalesListDocument } from "@sales-copilot/contracts";

type LeadRecord = SalesListDocument["leads"][number];
type GraphNodeKind = "list" | "segment" | "account" | "lead" | "person";

export interface LeadGraphRow {
  lead: LeadRecord;
  person: CanonicalPersonRecord;
}

interface GroupNode {
  id: string;
  label: string;
  y: number;
  selected: boolean;
}

interface PositionedRow extends LeadGraphRow {
  y: number;
  segmentId: string;
  accountId: string;
}

const MAX_GRAPH_LEADS = 14;
const GRAPH_WIDTH = 1080;
const NODE_HEIGHT = 42;
const ROW_GAP = 52;
const TOP_GUTTER = 78;

const columns = {
  list: { x: 22, width: 132 },
  segment: { x: 214, width: 138 },
  account: { x: 412, width: 164 },
  lead: { x: 650, width: 176 },
  person: { x: 884, width: 176 }
} as const;

function nodeKey(kind: GraphNodeKind, id: string): string {
  return `${kind}:${id}`;
}

function graphId(prefix: string, value: string): string {
  return `${prefix}-${value.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-").replaceAll(/^-|-$/g, "") || "unknown"}`;
}

function shorten(value: string, length: number): string {
  return value.length > length ? `${value.slice(0, length - 1)}…` : value;
}

function titleCase(value: string | null | undefined): string {
  return value ? value.replaceAll("_", " ").replace(/\b\w/g, (character) => character.toUpperCase()) : "Unspecified";
}

function curve(fromX: number, fromY: number, toX: number, toY: number): string {
  const handle = Math.max(34, (toX - fromX) * 0.46);
  return `M ${fromX} ${fromY} C ${fromX + handle} ${fromY}, ${toX - handle} ${toY}, ${toX} ${toY}`;
}

function groupNodes(
  rows: PositionedRow[],
  kind: "segment" | "account",
  selectedLeadId: string
): GroupNode[] {
  const groups = new Map<string, { label: string; ys: number[]; selected: boolean }>();
  rows.forEach((row) => {
    const id = kind === "segment" ? row.segmentId : row.accountId;
    const label = kind === "segment"
      ? titleCase(row.lead.segment)
      : row.lead.account_name ?? "Independent";
    const current = groups.get(id) ?? { label, ys: [], selected: false };
    current.ys.push(row.y);
    current.selected ||= row.lead.lead_id === selectedLeadId;
    groups.set(id, current);
  });

  return Array.from(groups, ([id, group]) => ({
    id,
    label: group.label,
    y: group.ys.reduce((sum, y) => sum + y, 0) / group.ys.length,
    selected: group.selected
  }));
}

function GraphNode({
  x,
  y,
  width,
  kind,
  label,
  detail,
  selected = false,
  onSelect
}: {
  x: number;
  y: number;
  width: number;
  kind: "list" | "segment" | "account" | "lead" | "person";
  label: string;
  detail: string;
  selected?: boolean;
  onSelect?: () => void;
}) {
  const content = (
    <>
      <rect width={width} height={NODE_HEIGHT} rx="8" />
      <circle cx="16" cy={NODE_HEIGHT / 2} r="5" />
      <text className="lead-graph-node-label" x="29" y="18">{shorten(label, kind === "list" ? 17 : 21)}</text>
      <text className="lead-graph-node-detail" x="29" y="31">{shorten(detail, 24)}</text>
    </>
  );

  if (!onSelect) {
    return <g className={`lead-graph-node is-${kind} ${selected ? "is-selected" : ""}`} transform={`translate(${x} ${y - NODE_HEIGHT / 2})`}>{content}</g>;
  }

  return (
    <g
      className={`lead-graph-node is-${kind} is-actionable ${selected ? "is-selected" : ""}`}
      transform={`translate(${x} ${y - NODE_HEIGHT / 2})`}
      role="button"
      tabIndex={0}
      aria-label={`Select ${kind} ${label}`}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect();
        }
      }}
    >
      {content}
    </g>
  );
}

export function LeadOntologyGraph({
  rows,
  listName,
  selectedLeadId,
  onSelectLead
}: {
  rows: LeadGraphRow[];
  listName: string;
  selectedLeadId: string;
  onSelectLead: (leadId: string) => void;
}) {
  const [selectedNodeKey, setSelectedNodeKey] = useState(() => nodeKey("lead", selectedLeadId));
  const graph = useMemo(() => {
    const ordered = [...rows].sort((left, right) => {
      const leftSelected = left.lead.lead_id === selectedLeadId ? -1 : 0;
      const rightSelected = right.lead.lead_id === selectedLeadId ? -1 : 0;
      if (leftSelected !== rightSelected) return leftSelected - rightSelected;
      return [
        left.lead.segment ?? "",
        left.lead.account_name ?? "",
        left.person.display_name
      ].join("|").localeCompare([
        right.lead.segment ?? "",
        right.lead.account_name ?? "",
        right.person.display_name
      ].join("|"));
    }).slice(0, MAX_GRAPH_LEADS);

    const positioned: PositionedRow[] = ordered.map((row, index) => ({
      ...row,
      y: TOP_GUTTER + index * ROW_GAP,
      segmentId: graphId("segment", row.lead.segment ?? "unspecified"),
      accountId: graphId("account", row.lead.account_id ?? row.lead.account_name ?? "independent")
    }));
    const segments = groupNodes(positioned, "segment", selectedLeadId);
    const accounts = groupNodes(positioned, "account", selectedLeadId);
    const height = Math.max(380, TOP_GUTTER * 2 + Math.max(0, positioned.length - 1) * ROW_GAP);
    const centerY = positioned.length
      ? positioned.reduce((sum, row) => sum + row.y, 0) / positioned.length
      : height / 2;

    return { positioned, segments, accounts, height, centerY };
  }, [rows, selectedLeadId]);

  const accountById = new Map(graph.accounts.map((account) => [account.id, account]));
  const segmentById = new Map(graph.segments.map((segment) => [segment.id, segment]));
  const edgeIsSelected = (...keys: string[]) => keys.includes(selectedNodeKey);

  if (!graph.positioned.length) {
    return <div className="lead-graph-empty">No ontology paths match the current filters.</div>;
  }

  return (
    <section className="lead-graph" aria-labelledby="lead-graph-heading">
      <header className="lead-graph-intro">
        <div>
          <p className="eyebrow">Relationship projection</p>
          <h3 id="lead-graph-heading">Lead ontology graph</h3>
          <p>Select any node to trace its incident edges. Intermediary context never implies a direct relationship between people.</p>
        </div>
        <div className="lead-graph-legend" aria-label="Graph legend">
          <span className="is-list"><i />List context</span>
          <span className="is-segment"><i />Segment</span>
          <span className="is-account"><i />Account</span>
          <span className="is-lead"><i />Lead role</span>
          <span className="is-person"><i />Person</span>
        </div>
      </header>

      <div className="lead-graph-scroll" tabIndex={0} aria-label="Scrollable lead relationship graph">
        <svg
          className="lead-graph-svg"
          viewBox={`0 0 ${GRAPH_WIDTH} ${graph.height}`}
          width={GRAPH_WIDTH}
          height={graph.height}
          role="img"
          aria-label={`Graph showing ${graph.positioned.length} leads connected through segment and account intermediary nodes`}
        >
          <g className="lead-graph-columns" aria-hidden="true">
            {Object.entries(columns).map(([name, column]) => (
              <text key={name} x={column.x} y="28">{name === "list" ? "Sales list" : titleCase(name)}</text>
            ))}
            <text x="167" y="49">groups</text>
            <text x="365" y="49">contains</text>
            <text x="590" y="49">scopes</text>
            <text x="841" y="49">is_a</text>
          </g>

          <g className="lead-graph-edges" aria-hidden="true">
            {graph.segments.map((segment) => (
              <path
                className={edgeIsSelected(nodeKey("list", "root"), nodeKey("segment", segment.id)) ? "is-selected" : ""}
                key={`list-${segment.id}`}
                d={curve(columns.list.x + columns.list.width, graph.centerY, columns.segment.x, segment.y)}
              />
            ))}
            {graph.accounts.map((account) => {
              const row = graph.positioned.find((candidate) => candidate.accountId === account.id);
              const segment = row ? segmentById.get(row.segmentId) : undefined;
              return segment ? (
                <path
                  className={edgeIsSelected(nodeKey("segment", segment.id), nodeKey("account", account.id)) ? "is-selected" : ""}
                  key={`segment-${segment.id}-account-${account.id}`}
                  d={curve(columns.segment.x + columns.segment.width, segment.y, columns.account.x, account.y)}
                />
              ) : null;
            })}
            {graph.positioned.flatMap((row) => {
              const account = accountById.get(row.accountId);
              if (!account) return [];
              return [
                <path
                  className={edgeIsSelected(nodeKey("account", row.accountId), nodeKey("lead", row.lead.lead_id)) ? "is-selected" : ""}
                  key={`account-${row.accountId}-lead-${row.lead.lead_id}`}
                  d={curve(columns.account.x + columns.account.width, account.y, columns.lead.x, row.y)}
                />,
                <path
                  className={edgeIsSelected(nodeKey("lead", row.lead.lead_id), nodeKey("person", row.person.person_id)) ? "is-selected" : ""}
                  key={`lead-${row.lead.lead_id}-person-${row.person.person_id}`}
                  d={curve(columns.lead.x + columns.lead.width, row.y, columns.person.x, row.y)}
                />
              ];
            })}
          </g>

          <GraphNode
            x={columns.list.x}
            y={graph.centerY}
            width={columns.list.width}
            kind="list"
            label={listName}
            detail={`${rows.length} visible leads`}
            selected={selectedNodeKey === nodeKey("list", "root")}
            onSelect={() => setSelectedNodeKey(nodeKey("list", "root"))}
          />

          {graph.segments.map((segment) => (
            <GraphNode
              key={segment.id}
              x={columns.segment.x}
              y={segment.y}
              width={columns.segment.width}
              kind="segment"
              label={segment.label}
              detail={`${graph.positioned.filter((row) => row.segmentId === segment.id).length} lead context`}
              selected={selectedNodeKey === nodeKey("segment", segment.id)}
              onSelect={() => setSelectedNodeKey(nodeKey("segment", segment.id))}
            />
          ))}

          {graph.accounts.map((account) => (
            <GraphNode
              key={account.id}
              x={columns.account.x}
              y={account.y}
              width={columns.account.width}
              kind="account"
              label={account.label}
              detail={`${graph.positioned.filter((row) => row.accountId === account.id).length} affiliated person`}
              selected={selectedNodeKey === nodeKey("account", account.id)}
              onSelect={() => setSelectedNodeKey(nodeKey("account", account.id))}
            />
          ))}

          {graph.positioned.map((row) => {
            const selected = selectedNodeKey === nodeKey("lead", row.lead.lead_id);
            return (
              <GraphNode
                key={row.lead.lead_id}
                x={columns.lead.x}
                y={row.y}
                width={columns.lead.width}
                kind="lead"
                label={titleCase(row.lead.status)}
                detail={row.lead.lead_id}
                selected={selected}
                onSelect={() => {
                  setSelectedNodeKey(nodeKey("lead", row.lead.lead_id));
                  onSelectLead(row.lead.lead_id);
                }}
              />
            );
          })}

          {graph.positioned.map((row) => {
            const selected = selectedNodeKey === nodeKey("person", row.person.person_id);
            return (
              <GraphNode
                key={row.person.person_id}
                x={columns.person.x}
                y={row.y}
                width={columns.person.width}
                kind="person"
                label={row.person.display_name}
                detail={row.person.affiliations[0]?.role_title ?? "Role not supplied"}
                selected={selected}
                onSelect={() => {
                  setSelectedNodeKey(nodeKey("person", row.person.person_id));
                  onSelectLead(row.lead.lead_id);
                }}
              />
            );
          })}
        </svg>
      </div>

      <footer className="lead-graph-foot">
        <span>Showing {graph.positioned.length} of {rows.length} filtered lead paths</span>
        {rows.length > MAX_GRAPH_LEADS ? <span>Refine search or status to inspect the remaining {rows.length - MAX_GRAPH_LEADS}</span> : null}
        <span>Projection only · source relationships preserved</span>
      </footer>
    </section>
  );
}
