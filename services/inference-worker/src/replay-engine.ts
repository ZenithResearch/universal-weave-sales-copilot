import type {
  NormalizedCallEvent,
  PerCallLeadSnapshot,
  PlaybookEdge,
  PlaybookNode,
  PlaybookRule,
  PortablePlaybookVersion,
  StateCommitPayload,
  TranscriptPayload
} from "@sales-copilot/contracts";

export interface ReplayTranscriptSegment extends TranscriptPayload {
  eventId: string;
  final: boolean;
  occurredAt: string;
}

export interface ReplayProposal {
  proposalId: string;
  nodeId: string;
  confidence: number;
  provisional: boolean;
  evidenceSegmentIds: string[];
  matchedPhrases: string[];
  offPath: boolean;
}

export interface ReplayCommit {
  occurrenceId: string;
  nodeId: string;
  previousOccurrenceId: string | null;
  source: StateCommitPayload["commit_source"];
  evidenceSegmentIds: string[];
  eventId: string;
}

export interface GuidanceMove {
  node: PlaybookNode;
  edge: PlaybookEdge | null;
  reason: string;
}

export interface ReplayResult {
  transcript: ReplayTranscriptSegment[];
  proposals: ReplayProposal[];
  commits: ReplayCommit[];
  currentNode: PlaybookNode | null;
  suggestions: GuidanceMove[];
  mandatoryOpen: PlaybookNode[];
  gaps: Array<{ startMs: number; endMs: number; cause: string }>;
  duplicateEvents: number;
  captureAllowed: boolean;
  humanLocked: boolean;
}

type RuleContext = Record<string, unknown>;

function valueAtPath(context: RuleContext, path: string): unknown {
  return path.split(".").reduce<unknown>((value, key) => {
    if (value && typeof value === "object" && key in value) {
      return (value as Record<string, unknown>)[key];
    }
    return undefined;
  }, context);
}

function compare(operator: Extract<PlaybookRule, { field: string }>["operator"], actual: unknown, expected: unknown): boolean {
  switch (operator) {
    case "exists":
      return actual !== undefined && actual !== null && actual !== "";
    case "eq":
      return actual === expected;
    case "neq":
      return actual !== expected;
    case "in":
      return Array.isArray(expected) && (Array.isArray(actual)
        ? actual.some((value) => expected.includes(value as never))
        : expected.includes(actual as never));
    case "gt":
      return typeof actual === "number" && typeof expected === "number" && actual > expected;
    case "gte":
      return typeof actual === "number" && typeof expected === "number" && actual >= expected;
    case "lt":
      return typeof actual === "number" && typeof expected === "number" && actual < expected;
    case "lte":
      return typeof actual === "number" && typeof expected === "number" && actual <= expected;
  }
}

export function evaluateRule(rule: PlaybookRule | null | undefined, context: RuleContext): boolean {
  if (!rule) return true;
  if ("all" in rule) return rule.all.every((child) => evaluateRule(child, context));
  if ("any" in rule) return rule.any.some((child) => evaluateRule(child, context));
  if ("not" in rule) return !evaluateRule(rule.not, context);
  return compare(rule.operator, valueAtPath(context, rule.field), rule.value);
}

function leadContext(lead: PerCallLeadSnapshot): RuleContext {
  return {
    lead: Object.fromEntries(Object.entries(lead.fields).map(([key, field]) => [key, field.value]))
  };
}

function nodeById(playbook: PortablePlaybookVersion, nodeId: string | null): PlaybookNode | null {
  if (!nodeId) return null;
  return playbook.nodes.find((node) => node.id === nodeId) ?? null;
}

function outgoing(playbook: PortablePlaybookVersion, nodeId: string): PlaybookEdge[] {
  return playbook.edges
    .filter((edge) => edge.source === nodeId)
    .sort((left, right) => left.priority - right.priority);
}

function nodeEligible(node: PlaybookNode, context: RuleContext): boolean {
  return !node.archived && evaluateRule(node.eligibility_rule, context);
}

export function getEligibleMoves(
  playbook: PortablePlaybookVersion,
  lead: PerCallLeadSnapshot,
  currentNodeId: string | null
): GuidanceMove[] {
  const context = leadContext(lead);

  if (!currentNodeId) {
    return playbook.roots
      .map((id) => nodeById(playbook, id))
      .filter((node): node is PlaybookNode => Boolean(node && nodeEligible(node, context)))
      .slice(0, 3)
      .map((node) => ({ node, edge: null, reason: "Opening path for this playbook" }));
  }

  return outgoing(playbook, currentNodeId)
    .filter((edge) => evaluateRule(edge.eligibility_rule, context))
    .map((edge) => ({ edge, node: nodeById(playbook, edge.target) }))
    .filter((move): move is { edge: PlaybookEdge; node: PlaybookNode } =>
      Boolean(move.node && nodeEligible(move.node, context)))
    .slice(0, 3)
    .map(({ edge, node }) => ({
      node,
      edge,
      reason: edge.label ?? "Eligible from the current conversation state"
    }));
}

function normalizeText(value: string): string {
  return value.toLocaleLowerCase().replace(/[^\p{L}\p{N}\s']/gu, " ").replace(/\s+/g, " ").trim();
}

function scoreNode(node: PlaybookNode, segment: TranscriptPayload): Omit<ReplayProposal, "proposalId" | "provisional" | "evidenceSegmentIds" | "offPath"> | null {
  const cues = node.detection_cues;
  if (!cues) return null;
  if (cues.speaker && cues.speaker !== "any" && cues.speaker !== segment.speaker) return null;

  const text = normalizeText(segment.text);
  const anyMatches = (cues.any_phrases ?? []).filter((phrase) => text.includes(normalizeText(phrase)));
  const allMatches = (cues.all_phrases ?? []).filter((phrase) => text.includes(normalizeText(phrase)));
  const blocked = (cues.none_phrases ?? []).some((phrase) => text.includes(normalizeText(phrase)));
  const allSatisfied = allMatches.length === (cues.all_phrases ?? []).length;
  const requiredMatches = cues.minimum_matches ?? 1;
  const totalMatches = anyMatches.length + allMatches.length;
  const hasPositiveCue = (cues.any_phrases?.length ?? 0) > 0 || (cues.all_phrases?.length ?? 0) > 0;

  if (blocked || !allSatisfied || !hasPositiveCue || totalMatches < requiredMatches) return null;

  const speakerBoost = cues.speaker && cues.speaker !== "any" ? 0.05 : 0;
  const confidence = Math.min(0.97, 0.58 + totalMatches * 0.09 + speakerBoost);
  return { nodeId: node.id, confidence, matchedPhrases: [...anyMatches, ...allMatches] };
}

function propose(
  playbook: PortablePlaybookVersion,
  lead: PerCallLeadSnapshot,
  currentNodeId: string | null,
  segment: ReplayTranscriptSegment
): ReplayProposal[] {
  const context = leadContext(lead);
  const directIds = new Set(
    currentNodeId ? outgoing(playbook, currentNodeId).map((edge) => edge.target) : playbook.roots
  );
  const direct = playbook.nodes.filter((node) => directIds.has(node.id) && nodeEligible(node, context));
  const directScores = direct.flatMap((node) => {
    const score = scoreNode(node, segment);
    return score ? [{ ...score, offPath: false }] : [];
  });

  const scores = directScores.length > 0
    ? directScores
    : playbook.nodes
        .filter((node) => !directIds.has(node.id) && nodeEligible(node, context))
        .flatMap((node) => {
          const score = scoreNode(node, segment);
          return score ? [{ ...score, confidence: Math.max(0.5, score.confidence - 0.14), offPath: true }] : [];
        });

  return scores
    .sort((left, right) => right.confidence - left.confidence)
    .slice(0, 3)
    .map((score, index) => ({
      ...score,
      proposalId: `proposal:${segment.eventId}:${index}`,
      provisional: !segment.final,
      evidenceSegmentIds: [segment.segment_id]
    }));
}

function payloadAsTranscript(event: NormalizedCallEvent): TranscriptPayload | null {
  const payload = event.payload as Partial<TranscriptPayload>;
  return typeof payload.segment_id === "string" && typeof payload.text === "string"
    ? payload as TranscriptPayload
    : null;
}

function isHighRisk(node: PlaybookNode): boolean {
  return node.kind === "close" || node.kind === "disclosure";
}

export function replayCall(
  playbook: PortablePlaybookVersion,
  lead: PerCallLeadSnapshot,
  events: readonly NormalizedCallEvent[]
): ReplayResult {
  const transcript: ReplayTranscriptSegment[] = [];
  const proposals: ReplayProposal[] = [];
  const commits: ReplayCommit[] = [];
  const gaps: ReplayResult["gaps"] = [];
  const seen = new Set<string>();
  const providerKeys = new Set<string>();
  let duplicateEvents = 0;
  let captureAllowed = true;
  let humanLocked = false;

  for (const event of events) {
    if (seen.has(event.event_id) || (event.provider_idempotency_key && providerKeys.has(event.provider_idempotency_key))) {
      duplicateEvents += 1;
      continue;
    }
    seen.add(event.event_id);
    if (event.provider_idempotency_key) providerKeys.add(event.provider_idempotency_key);

    if (event.type === "consent.withdrawn") {
      captureAllowed = false;
      continue;
    }

    if (event.type === "state.committed" || event.type === "state.corrected") {
      const payload = event.payload as unknown as StateCommitPayload;
      if (typeof payload.node_id === "string" && nodeById(playbook, payload.node_id)) {
        const previous = commits.at(-1) ?? null;
        commits.push({
          occurrenceId: payload.occurrence_id,
          nodeId: payload.node_id,
          previousOccurrenceId: payload.previous_occurrence_id ?? previous?.occurrenceId ?? null,
          source: payload.commit_source,
          evidenceSegmentIds: payload.evidence_segment_ids,
          eventId: event.event_id
        });
        humanLocked = payload.commit_source === "human_correction";
      }
      continue;
    }

    if (event.type === "transcript.gap") {
      const payload = event.payload as { start_ms?: unknown; end_ms?: unknown; cause?: unknown };
      if (typeof payload.start_ms === "number" && typeof payload.end_ms === "number") {
        gaps.push({ startMs: payload.start_ms, endMs: payload.end_ms, cause: String(payload.cause ?? "unknown") });
      }
      continue;
    }

    if (!captureAllowed || (event.type !== "transcript.interim" && event.type !== "transcript.final")) continue;
    const payload = payloadAsTranscript(event);
    if (!payload) continue;

    const segment: ReplayTranscriptSegment = {
      ...payload,
      eventId: event.event_id,
      final: event.type === "transcript.final",
      occurredAt: event.occurred_at
    };
    transcript.push(segment);

    const currentNodeId = commits.at(-1)?.nodeId ?? null;
    const nextProposals = propose(playbook, lead, currentNodeId, segment);
    proposals.push(...nextProposals);

    const best = nextProposals[0];
    const bestNode = best ? nodeById(playbook, best.nodeId) : null;
    const ambiguous = Boolean(nextProposals[1] && best && best.confidence - nextProposals[1].confidence < 0.08);
    if (segment.final && best && bestNode && best.confidence >= 0.72 && !ambiguous && !isHighRisk(bestNode) && !humanLocked) {
      const previous = commits.at(-1) ?? null;
      if (previous?.nodeId !== best.nodeId) {
        commits.push({
          occurrenceId: `occurrence:${event.event_id}`,
          nodeId: best.nodeId,
          previousOccurrenceId: previous?.occurrenceId ?? null,
          source: "final_transcript",
          evidenceSegmentIds: best.evidenceSegmentIds,
          eventId: `commit:${event.event_id}`
        });
      }
    }
  }

  const currentNode = nodeById(playbook, commits.at(-1)?.nodeId ?? null);
  const completed = new Set(commits.map((commit) => commit.nodeId));
  const mandatoryOpen = playbook.nodes.filter((node) => node.mandatory?.required && !completed.has(node.id));

  return {
    transcript,
    proposals,
    commits,
    currentNode,
    suggestions: getEligibleMoves(playbook, lead, currentNode?.id ?? null),
    mandatoryOpen,
    gaps,
    duplicateEvents,
    captureAllowed,
    humanLocked
  };
}

export function reasonAboutCall(
  question: string,
  playbook: PortablePlaybookVersion,
  lead: PerCallLeadSnapshot,
  replay: ReplayResult
): { answer: string; sourceNodeIds: string[]; inference: string } {
  const words = new Set(normalizeText(question).split(" ").filter((word) => word.length > 3));
  const candidates = [replay.currentNode, ...replay.suggestions.map((move) => move.node)]
    .filter((node): node is PlaybookNode => Boolean(node));
  const ranked = candidates
    .map((node) => ({
      node,
      score: normalizeText(`${node.label} ${node.guidance}`).split(" ").filter((word) => words.has(word)).length
    }))
    .sort((left, right) => right.score - left.score);
  const selected = ranked[0]?.node ?? replay.currentNode ?? replay.suggestions[0]?.node ?? null;
  const company = lead.fields.company_name?.value;
  const context = typeof company === "string" ? ` for ${company}` : "";

  if (!selected) {
    return {
      answer: "I do not have an approved playbook move to ground an answer yet. Navigate to a state or wait for stronger transcript evidence.",
      sourceNodeIds: [],
      inference: "No eligible source node was available."
    };
  }

  return {
    answer: selected.guidance,
    sourceNodeIds: [selected.id],
    inference: `This is the best approved move${context} given the pinned lead snapshot and current state; it is guidance, not a new product claim.`
  };
}
