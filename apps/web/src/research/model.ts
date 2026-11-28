export const stages = [
  "Researched",
  "Contact ready",
  "Contacted",
  "Interested",
  "Discovery booked",
  "Qualified",
  "Proposal sent",
  "Contract signed",
  "Onboarding",
  "Live",
  "Outcome reviewed",
  "Nurture",
  "Lost",
  "Excluded",
] as const;
export type Stage = (typeof stages)[number];
export type Company = {
  id: string;
  company: string;
  area: string;
  segment: string;
  type: string;
  chamber: string;
  person: string;
  personStatus: string;
  contact: string;
  contactSource: string;
  evidence: string;
  source: string;
  refreshed: string;
  evidenceStatus: string;
  platform: string;
  platformStatus: string;
  platformEvidence: string;
  platformSource: string;
  api: string;
  primary: string;
  secondary: string;
  geography: string;
  trigger: string;
  action: string;
  xStatus: string;
  xSource: string;
  revenue: number;
  urgency: number;
  tech: number;
  reach: number;
  evidenceScore: number;
  fit: number;
  active: boolean;
  relationship: string;
  value: number;
  valueMeaning: string;
  annualRevenue: number | null;
  buyerUrgency: string;
  currency: string;
  stage: Stage;
  owner: string;
  nextDate: string | null;
  permission: string;
  expectedCustomerValue: number | null;
  estimatedHours: number | null;
};
export type Cell = {
  address: string;
  value: string | number | boolean | null;
  formula: string | null;
};
export type SourceWorkbook = {
  name: string;
  sha256: string;
  sheets: { name: string; cells: Cell[] }[];
};
export type ResearchEvent = {
  id: number;
  company_id: string;
  kind: string;
  occurred_at: string;
  payload: Record<string, unknown>;
};
export type WorkspaceDocument = {
  schema_version: "0.1.0";
  campaign_id: string;
  name: string;
  as_of: string;
  companies: Company[];
  controls: { label: string; value: number; meaning: string }[];
  scenarios: { label: string; values: [number, number, number] }[];
  costs: {
    label: string;
    quantity: number | null;
    rate: number | null;
    unit: string;
  }[];
  source_workbooks: SourceWorkbook[];
  plan: string;
  outreach: { id: string; title: string; content: string }[];
  corrections: {
    company_id: string;
    changes: Partial<Company>;
    reason: string;
  }[];
  original_companies?: Company[];
  events?: ResearchEvent[];
};
export type Workspace = WorkspaceDocument & {
  events: ResearchEvent[];
};
export const scoreKeys = [
  "revenue",
  "urgency",
  "tech",
  "reach",
  "evidenceScore",
  "fit",
] as const;
export function scores(c: Company, weights = [25, 20, 20, 15, 10, 10]) {
  return {
    commercial:
      c.active && c.stage !== "Excluded"
        ? scoreKeys.reduce((sum, k, i) => sum + c[k] * (weights[i] ?? 0), 0) / 5
        : 0,
    pilot:
      c.active && c.stage !== "Excluded" && c.primary === "Zendo"
        ? (c.fit * 50 + c.tech * 30 + c.reach * 20) / 5
        : 0,
  };
}
export const usd = (n: number) =>
  new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(n);
export function forecast(w: WorkspaceDocument, selected: number) {
  const control = (name: string) =>
    w.controls.find((c) => c.label === name)?.value ?? 0;
  const v = w.scenarios.map((s) => s.values[selected] ?? 0);
  const at = (i: number) => v[i] ?? 0;
  const maps = at(0) * at(1),
    onboarding = Math.min(
      control("Complimentary onboarding seats"),
      maps * at(2),
    );
  const workshopSales = onboarding * at(3) * at(4),
    directSales = at(5) * at(6) * at(7) * at(8) * at(9);
  const foundations = workshopSales + directSales,
    buyers = at(10) * at(11) * at(12) * at(13) * at(14),
    activations = buyers * at(15);
  const creatorGMV = activations * at(16),
    juiced = creatorGMV * control("Juiced fee");
  const pilots = Math.min(at(20), at(17) * at(18) * at(19));
  const delivery =
    foundations * control("Foundation delivery hours") +
    activations * control("Juiced delivery hours per activation") +
    pilots * control("Zendo delivery hours per pilot");
  const acquisition =
    control("Workshop preparation and follow-up hours") +
    onboarding * control("Complimentary onboarding hours each") +
    (at(5) + at(10) + at(17)) *
      control("Direct prospecting hours per business");
  const total = foundations * control("Foundation price") + juiced;
  const cost = w.costs.every((c) => c.quantity !== null && c.rate !== null)
    ? w.costs.reduce((sum, c) => sum + (c.quantity ?? 0) * (c.rate ?? 0), 0)
    : null;
  return {
    attendees: at(0),
    maps,
    onboarding,
    workshopSales,
    directSales,
    foundations,
    buyers,
    activations,
    creatorGMV,
    juiced,
    pilots,
    completedPilots: pilots * at(21),
    foundationValue: foundations * control("Foundation price"),
    total,
    delivery,
    acquisition,
    hours: delivery + acquisition,
    perHour: delivery + acquisition ? total / (delivery + acquisition) : 0,
    cost,
    afterSoftware: cost === null ? null : total - cost,
    overCapacity: Math.max(
      0,
      delivery - control("Available delivery hours in 90 days"),
    ),
  };
}
