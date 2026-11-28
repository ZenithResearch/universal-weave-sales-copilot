import type { CanonicalPersonRecord, SalesListDocument } from "@sales-copilot/contracts";

export interface SalesListImportIssue {
  row: number;
  severity: "warning" | "error";
  message: string;
}

export interface SalesListImportResult {
  document: SalesListDocument;
  issues: SalesListImportIssue[];
}

const leadStatuses = new Set(["new", "working", "qualified", "disqualified", "converted", "archived"]);
const contactPolicies = new Set(["unknown", "allowed", "restricted", "prohibited"]);

function parseRows(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;

  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (quoted) {
      if (character === '"' && input[index + 1] === '"') {
        value += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        value += character;
      }
    } else if (character === '"') {
      quoted = true;
    } else if (character === ",") {
      row.push(value.trim());
      value = "";
    } else if (character === "\n") {
      row.push(value.trim());
      rows.push(row);
      row = [];
      value = "";
    } else if (character !== "\r") {
      value += character;
    }
  }

  if (value.length || row.length) {
    row.push(value.trim());
    rows.push(row);
  }

  return rows.filter((cells) => cells.some(Boolean));
}

function normalizeHeader(value: string): string {
  return value.trim().toLowerCase().replaceAll(/[^a-z0-9]+/g, "_").replaceAll(/^_|_$/g, "");
}

function slug(value: string): string {
  const result = value.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-").replaceAll(/^-|-$/g, "");
  return result || "unknown";
}

function hash(value: string): string {
  let result = 2166136261;
  for (const character of value) {
    result ^= character.charCodeAt(0);
    result = Math.imul(result, 16777619);
  }
  return (result >>> 0).toString(36);
}

function nullable(value: string | undefined): string | null {
  return value?.trim() || null;
}

export function importSalesListCsv(
  csv: string,
  options: {
    organizationId: string;
    personOrganizationId?: string | null;
    listName: string;
    motion: string;
    offer: string;
    sourceSystem: string;
    importedAt?: string;
  }
): SalesListImportResult {
  const rows = parseRows(csv);
  const header = rows[0]?.map(normalizeHeader) ?? [];
  const issues: SalesListImportIssue[] = [];
  const people: CanonicalPersonRecord[] = [];
  const leads: SalesListDocument["leads"] = [];
  const identityRows = new Map<string, number>();
  const importedAt = options.importedAt ?? new Date().toISOString();

  if (!header.length) {
    issues.push({ row: 1, severity: "error", message: "The CSV has no header row." });
  }

  rows.slice(1).forEach((cells, rowIndex) => {
    const rowNumber = rowIndex + 2;
    const record = Object.fromEntries(header.map((key, index) => [key, cells[index]?.trim() ?? ""]));
    const givenName = record.first_name || record.given_name;
    const familyName = record.last_name || record.family_name;
    const displayName = record.full_name || record.name || [givenName, familyName].filter(Boolean).join(" ");
    const company = record.company || record.account_name || record.organization;

    if (!displayName) {
      issues.push({ row: rowNumber, severity: "error", message: "A full name or first/last name is required." });
      return;
    }

    const identityKey = (record.email || record.phone || `${displayName}|${company}`).toLowerCase();
    const earlierRow = identityRows.get(identityKey);
    if (earlierRow) {
      issues.push({
        row: rowNumber,
        severity: "warning",
        message: `Possible duplicate of row ${earlierRow}; preserved as a separate Person for review.`
      });
    } else {
      identityRows.set(identityKey, rowNumber);
    }

    const stableSuffix = hash(`${identityKey}|${rowNumber}`);
    const personId = record.person_id || `person-${slug(displayName)}-${stableSuffix}`;
    const leadId = record.lead_id || `lead-${slug(displayName)}-${stableSuffix}`;
    const accountName = nullable(company);
    const contactPoints: CanonicalPersonRecord["contact_points"] = [];
    const externalRefs: CanonicalPersonRecord["external_refs"] = [{
      system: options.sourceSystem,
      id: record.external_id || `row-${rowNumber}`
    }];

    const evidenceUrls = [record.evidence_url, record.source_url]
      .flatMap((value) => (value ?? "").split(/\s*[|;]\s*/))
      .filter((value) => /^https?:\/\//i.test(value));
    evidenceUrls.forEach((value) => externalRefs.push({
      system: `${options.sourceSystem}:decisionmaker_evidence`,
      id: value
    }));
    const companyWebsite = record.company_website;
    if (companyWebsite && /^https?:\/\//i.test(companyWebsite)) {
      externalRefs.push({
        system: `${options.sourceSystem}:company_website`,
        id: companyWebsite
      });
    }
    const personOrganizationId = options.personOrganizationId === undefined
      ? options.organizationId
      : options.personOrganizationId;

    if (record.email) {
      contactPoints.push({
        type: "email",
        value: record.email,
        source: options.sourceSystem,
        consent_classification: "unknown"
      });
    }
    if (record.phone) {
      contactPoints.push({
        type: "phone",
        value: record.phone,
        source: options.sourceSystem,
        consent_classification: "unknown"
      });
    }
    const linkedinUrl = record.linkedin_url || record.linkedin;
    if (linkedinUrl) {
      contactPoints.push({
        type: "linkedin_url",
        value: linkedinUrl,
        source: options.sourceSystem,
        consent_classification: "unknown"
      });
    }

    const rawStatus = record.status ?? "";
    const rawContactPolicy = record.contact_policy ?? "";
    const status = leadStatuses.has(rawStatus) ? rawStatus as SalesListDocument["leads"][number]["status"] : "new";
    const contactPolicy = contactPolicies.has(rawContactPolicy)
      ? rawContactPolicy as SalesListDocument["leads"][number]["contact_policy"]
      : "unknown";

    people.push({
      schema_version: "0.1.0",
      ontology_ref: {
        id: "https://zenith-research.ca/ontology",
        version: "0.2.0",
        bundle_digest: "9c9647e9e62f2d6de15fae983b581fee492f3fed49cd129196a71364522e8d5d",
        class: "Person"
      },
      person_id: personId,
      organization_id: personOrganizationId,
      display_name: displayName,
      given_name: nullable(givenName),
      family_name: nullable(familyName),
      external_refs: externalRefs,
      contact_points: contactPoints,
      affiliations: accountName ? [{
        organization_id: nullable(record.account_id),
        organization_name: accountName,
        role_title: nullable(record.title || record.role),
        source: options.sourceSystem
      }] : [],
      created_at: importedAt,
      updated_at: importedAt
    });

    leads.push({
      membership_id: record.membership_id || `membership-${stableSuffix}`,
      person_id: personId,
      lead_id: leadId,
      status,
      source: options.sourceSystem,
      account_id: nullable(record.account_id) ?? (accountName ? `account-${slug(accountName)}` : null),
      account_name: accountName,
      segment: nullable(record.segment),
      assigned_rep_person_id: nullable(record.owner_person_id),
      priority: record.priority === "high" ? "high" : "normal",
      last_contacted_at: nullable(record.last_contacted_at),
      contact_policy: contactPolicy,
      tags: (record.tags || "").split("|").map((tag) => tag.trim()).filter(Boolean)
    });
  });

  return {
    document: {
      schema_version: "0.1.0",
      sales_list_id: `sales-list-${slug(options.listName)}-${hash(`${options.organizationId}|${options.listName}`)}`,
      organization_id: options.organizationId,
      name: options.listName,
      motion: options.motion,
      offer: options.offer,
      source_system: options.sourceSystem,
      imported_at: importedAt,
      people,
      leads
    },
    issues
  };
}
