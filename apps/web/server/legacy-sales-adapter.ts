// This adapter is the only place where the original offer names and workbook layout
// become application configuration. The generic model, store, UI, and evaluator do
// not know about those offers or Victoria.
import {
  blankWorkspace,
  literal,
  op,
  ref,
  type Expression,
  type Json,
  type SalesWorkspace,
} from "../src/sales/model.ts";
import { stages, scoreKeys, type Workspace } from "../src/research/model.ts";
import { validateDocument } from "./research-store.ts";
import { validateSalesWorkspace } from "./sales-validation.ts";
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
export function migrateLegacy(input: unknown): SalesWorkspace {
  validateDocument(input);
  const legacy = input as Workspace;
  if (legacy.companies.some((c) => c.currency !== "USD"))
    throw new Error("Legacy currency requires explicit review");
  const w = blankWorkspace(
      "imported-" + legacy.campaign_id,
      legacy.name,
      "USD",
    ),
    campaignId = "campaign-" + legacy.campaign_id;
  w.business.description =
    "Imported research. Business identity and sales configuration can be edited in Setup.";
  w.campaigns = [
    {
      id: campaignId,
      name: legacy.name,
      description: "Original research campaign",
      active: true,
    },
  ];
  const control = (label: string) =>
    legacy.controls.find((c) => c.label === label)?.value ?? 0;
  w.offers = [...new Set(legacy.companies.map((c) => c.primary))].map(
    (name) => ({
      id: "offer-" + slug(name),
      name,
      description:
        "Imported offer; prices and effort remain planning assumptions.",
      pricing:
        name === "Zendo"
          ? "free"
          : name === "Foundation"
            ? "fixed"
            : name === "Juiced"
              ? "percentage"
              : "custom",
      price:
        name === "Zendo"
          ? 0
          : name === "Foundation"
            ? control("Foundation price")
            : null,
      feeRate: name === "Juiced" ? control("Juiced fee") : null,
      deliveryHours:
        name === "Zendo"
          ? control("Zendo delivery hours per pilot")
          : name === "Foundation"
            ? control("Foundation delivery hours")
            : name === "Juiced"
              ? control("Juiced delivery hours per activation")
              : null,
    }),
  );
  w.settings.stages = stages.map((name) => ({
    id: slug(name),
    name,
    kind:
      name === "Lost"
        ? "lost"
        : name === "Excluded"
          ? "excluded"
          : [
                "Contract signed",
                "Onboarding",
                "Live",
                "Outcome reviewed",
              ].includes(name)
            ? "won"
            : "open",
    probability: null,
  }));
  w.settings.scoreProfiles = [
    {
      id: "commercial",
      name: "Commercial priority",
      offerIds: [],
      weights: scoreKeys.map((field, i) => ({
        field,
        label: [
          "Revenue capacity",
          "Buyer urgency",
          "Technical readiness",
          "Buyer access",
          "Evidence strength",
          "Offer fit",
        ][i]!,
        max: 5,
        weight:
          legacy.controls.filter((c) => c.label.startsWith("Paid score"))[i]
            ?.value ?? 0,
      })),
    },
    {
      id: "pilot",
      name: "Free-pilot fit",
      offerIds: w.offers.filter((o) => o.name === "Zendo").map((o) => o.id),
      weights: [
        { field: "fit", label: "Offer fit", max: 5, weight: 50 },
        { field: "tech", label: "Technical readiness", max: 5, weight: 30 },
        { field: "reach", label: "Buyer access", max: 5, weight: 20 },
      ],
    },
  ];
  w.settings.customFields = [
    {
      id: "annualRevenue",
      label: "Annual revenue (USD; unconfirmed until discovered)",
      entity: "accounts",
      type: "number",
    },
  ];
  for (const c of legacy.companies) {
    w.accounts.push({
      id: c.id,
      name: c.company,
      // A research source (often a directory) is not an established website.
      website: "",
      industry: c.segment,
      location: c.area,
      relationshipId: c.relationship,
      archived: !c.active,
      fields: { ...c },
    });
    if (
      c.person.trim() &&
      !/to identify|operating team|\s(and|\/)\s|case.study founders/i.test(
        c.person,
      ) &&
      !/^(unknown|not |no |unverified|unidentified|unconfirmed|named |role |public route|to be)/i.test(
        c.person,
      )
    )
      w.contacts.push({
        id: "contact-" + c.id,
        accountId: c.id,
        personId: null,
        name: c.person,
        role: "",
        email:
          c.contact.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] ?? "",
        phone: "",
        source: c.contactSource,
        contactPolicy: "unknown",
        fields: { contactRoute: c.contact, authority: c.personStatus },
      });
    w.opportunities.push({
      id: c.id,
      accountId: c.id,
      campaignId,
      offerId: "offer-" + slug(c.primary),
      title: c.primary + " · " + c.company,
      stageId: slug(c.stage),
      amount: c.value,
      expectedCustomerValue: c.expectedCustomerValue,
      deliveryHours: c.estimatedHours,
      owner: c.owner,
      nextAction: c.action,
      nextDate: c.nextDate,
      urgency: c.buyerUrgency,
      outreachBasis: c.permission,
      scores: Object.fromEntries(scoreKeys.map((k) => [k, c[k]])),
      fields: {
        valueBasis: c.valueMeaning,
        secondary: c.secondary,
        trigger: c.trigger,
        api: c.api,
      },
    });
    const checked = /^\d{4}-\d{2}-\d{2}$/.test(c.refreshed)
      ? c.refreshed
      : null;
    w.evidence.push(
      {
        id: "business-" + c.id,
        accountId: c.id,
        contactId: null,
        opportunityId: null,
        title: "Business research",
        text: c.evidence,
        url: c.source,
        checkedAt: checked,
        status: "public",
      },
      {
        id: "platform-" + c.id,
        accountId: c.id,
        contactId: null,
        opportunityId: c.id,
        title: c.platform + " · " + c.platformStatus,
        text: c.platformEvidence + "\nAPI access: " + c.api,
        url: c.platformSource,
        checkedAt: checked,
        status: /histor/i.test(c.platformStatus)
          ? "historical"
          : /unknown|unconfirmed|not established/i.test(c.platformStatus)
            ? "unverified"
            : "public",
      },
    );
  }
  w.documents = [
    {
      id: "operating-plan",
      title: "Operating plan",
      kind: "plan",
      content: legacy.plan,
      payload: null,
    },
    ...legacy.outreach.map((d) => ({
      id: d.id,
      title: d.title,
      kind: "outreach" as const,
      content: d.content,
      payload: null,
    })),
    ...legacy.source_workbooks.map((book, i) => ({
      id: "workbook-" + i,
      title: book.name,
      kind: "source" as const,
      content: "Original workbook values and formulas; immutable provenance.",
      payload: book as unknown as Json,
    })),
    {
      id: "legacy-archive",
      title: "Original 0.1 workspace and event history",
      kind: "archive",
      content:
        "Complete migration input, including original records, corrections, cached formulas, and legacy assumptions.",
      payload: legacy as unknown as Json,
    },
  ];
  w.activities = (legacy.events ?? []).map((e) => ({
    id: "legacy-event-" + e.id,
    occurredAt: e.occurred_at,
    entityType: e.company_id ? "opportunities" : "workspace",
    entityId: e.company_id || w.business.id,
    kind: e.kind,
    note: "Preserved from the previous research workspace",
    changes: e.payload as Json,
  }));
  w.activities.push({
    id: "legacy-migration",
    occurredAt: new Date().toISOString(),
    entityType: "workspace",
    entityId: w.business.id,
    kind: "migration.completed",
    note: "Converted the previous research into configurable accounts, contacts, opportunities, evidence, offers, campaigns, and forecast definitions. Original data retained.",
    changes: null,
  });
  const variables = [
    ...legacy.scenarios.map((s, i) => ({
      id: "driver-" + i,
      label: s.label,
      kind: ([1, 2, 3, 4, 6, 7, 8, 9, 11, 12, 13, 14, 18, 19, 21].includes(i)
        ? "rate"
        : "number") as "rate" | "number",
    })),
    ...legacy.controls.map((c, i) => ({
      id: "control-" + i,
      label: c.label,
      kind: (/price/.test(c.label)
        ? "currency"
        : /hours/i.test(c.label)
          ? "hours"
          : c.label === "Juiced fee"
            ? "rate"
            : "number") as "currency" | "hours" | "rate" | "number",
    })),
    ...legacy.costs.flatMap((c, i) => [
      {
        id: "cost-quantity-" + i,
        label: c.label + " quantity (" + c.unit + ")",
        kind: "number" as const,
      },
      {
        id: "cost-rate-" + i,
        label: c.label + " unit rate",
        kind: "currency" as const,
      },
    ]),
  ];
  const v = (i: number) => ref("var:driver-" + i),
    c = (label: string) => {
      const links: Record<
        string,
        [string, "price" | "feeRate" | "deliveryHours"]
      > = {
        "Foundation price": ["Foundation", "price"],
        "Juiced fee": ["Juiced", "feeRate"],
        "Foundation delivery hours": ["Foundation", "deliveryHours"],
        "Juiced delivery hours per activation": ["Juiced", "deliveryHours"],
        "Zendo delivery hours per pilot": ["Zendo", "deliveryHours"],
      };
      const linked = links[label],
        offer = linked ? w.offers.find((o) => o.name === linked[0]) : null;
      return offer && linked
        ? ref(`offer:${offer.id}:${linked[1]}`)
        : ref(
            "var:control-" +
              legacy.controls.findIndex((c) => c.label === label),
          );
    },
    m = (id: string) => ref("metric:" + id),
    product = (...xs: Expression[]) => op("product", ...xs),
    sum = (...xs: Expression[]) => op("sum", ...xs);
  w.settings.forecast = {
    name: "Imported 90-day scenarios",
    defaultScenarioId: "base",
    chartMetricId: "total",
    variables,
    scenarios: ["Downside", "Base", "Strong"].map((name, i) => ({
      id: slug(name),
      name,
      values: Object.fromEntries([
        ...legacy.scenarios.map((s, j) => ["driver-" + j, s.values[i]!]),
        ...legacy.controls.map((s, j) => ["control-" + j, s.value]),
        ...legacy.costs.flatMap((s, j) => [
          ["cost-quantity-" + j, s.quantity],
          ["cost-rate-" + j, s.rate],
        ]),
      ]),
    })),
    metrics: [
      {
        id: "maps",
        label: "Business maps",
        kind: "number",
        expression: product(v(0), v(1)),
      },
      {
        id: "onboarding",
        label: "Onboarding calls",
        kind: "number",
        expression: op(
          "min",
          c("Complimentary onboarding seats"),
          product(m("maps"), v(2)),
        ),
      },
      {
        id: "implementations",
        label: "Foundation implementations",
        kind: "number",
        expression: sum(
          product(m("onboarding"), v(3), v(4)),
          product(v(5), v(6), v(7), v(8), v(9)),
        ),
      },
      {
        id: "activations",
        label: "Juiced activations",
        kind: "number",
        expression: product(v(10), v(11), v(12), v(13), v(14), v(15)),
      },
      {
        id: "creator-compensation",
        label: "Creator compensation (pass-through)",
        kind: "currency",
        expression: product(m("activations"), v(16)),
      },
      {
        id: "ugc-fees",
        label: "Juiced fees",
        kind: "currency",
        expression: product(m("creator-compensation"), c("Juiced fee")),
      },
      {
        id: "pilots",
        label: "Free live pilots",
        kind: "number",
        expression: op("min", v(20), product(v(17), v(18), v(19))),
      },
      {
        id: "completed-pilots",
        label: "Completed free pilots",
        kind: "number",
        expression: product(m("pilots"), v(21)),
      },
      {
        id: "implementation-value",
        label: "Foundation sales value",
        kind: "currency",
        expression: product(m("implementations"), c("Foundation price")),
      },
      {
        id: "total",
        label: "Modeled sales value",
        kind: "currency",
        expression: sum(m("implementation-value"), m("ugc-fees")),
      },
      {
        id: "delivery",
        label: "Delivery hours",
        kind: "hours",
        expression: sum(
          product(m("implementations"), c("Foundation delivery hours")),
          product(m("activations"), c("Juiced delivery hours per activation")),
          product(m("pilots"), c("Zendo delivery hours per pilot")),
        ),
      },
      {
        id: "acquisition",
        label: "Acquisition hours",
        kind: "hours",
        expression: sum(
          c("Workshop preparation and follow-up hours"),
          product(m("onboarding"), c("Complimentary onboarding hours each")),
          product(
            sum(v(5), v(10), v(17)),
            c("Direct prospecting hours per business"),
          ),
        ),
      },
      {
        id: "hours",
        label: "Total founder hours",
        kind: "hours",
        expression: sum(m("delivery"), m("acquisition")),
      },
      {
        id: "per-hour",
        label: "Sales value per founder hour",
        kind: "currency",
        expression: op("divide", m("total"), m("hours")),
      },
      {
        id: "measured-costs",
        label: "Measured software costs",
        kind: "currency",
        expression: sum(
          ...legacy.costs.map((_, i) =>
            product(ref("var:cost-quantity-" + i), ref("var:cost-rate-" + i)),
          ),
        ),
      },
      {
        id: "after-costs",
        label: "After measured software costs",
        kind: "currency",
        expression: op("subtract", m("total"), m("measured-costs")),
      },
      {
        id: "capacity-overage",
        label: "Delivery hours above capacity",
        kind: "hours",
        expression: op(
          "max",
          literal(0),
          op(
            "subtract",
            m("delivery"),
            c("Available delivery hours in 90 days"),
          ),
        ),
      },
    ],
  };
  // Do not expose two editable copies of prices, scoring weights, or unused
  // workbook controls. Their original values remain in the complete archive.
  const used = new Set<string>();
  function collect(e: Expression): void {
    if ("ref" in e && e.ref.startsWith("var:")) used.add(e.ref.slice(4));
    else if ("op" in e) e.args.forEach(collect);
  }
  w.settings.forecast.metrics.forEach((m) => collect(m.expression));
  w.settings.forecast.variables = w.settings.forecast.variables.filter((v) =>
    used.has(v.id),
  );
  w.settings.forecast.scenarios = w.settings.forecast.scenarios.map((s) => ({
    ...s,
    values: Object.fromEntries(
      Object.entries(s.values).filter(([key]) => used.has(key)),
    ),
  }));
  validateSalesWorkspace(w);
  return w;
}
