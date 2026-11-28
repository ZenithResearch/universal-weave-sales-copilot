import type { Account } from "./model.ts";
import type { ProspectMember } from "./prospect-lists.ts";

// Optional application research fields; not canonical ontology or buyer intent.
export const fitDimensions = ["Process", "Access", "Scope", "Value"] as const;
export function consultingFit(a: Account | undefined): number | null {
  if (!a) return null;
  const values = fitDimensions.map((d) => a.fields[`consultingFit${d}`]);
  if (
    !values.every(
      (v) => typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 5,
    )
  )
    return null;
  return (values as number[]).reduce((sum, value) => sum + value, 0);
}
export function orderProspects(
  members: ProspectMember[],
  accounts: Map<string, Account>,
  mode: "recommended" | "name" | "fit",
) {
  const index = new Map(members.map((m, i) => [m.accountId, i]));
  return [...members].sort((a, b) => {
    if (mode === "name")
      return (accounts.get(a.accountId)?.name ?? "").localeCompare(
        accounts.get(b.accountId)?.name ?? "",
      );
    if (mode === "fit")
      return (
        (consultingFit(accounts.get(b.accountId)) ?? -1) -
          (consultingFit(accounts.get(a.accountId)) ?? -1) ||
        index.get(a.accountId)! - index.get(b.accountId)!
      );
    const excluded =
      Number(a.status === "excluded") - Number(b.status === "excluded");
    return excluded || index.get(a.accountId)! - index.get(b.accountId)!;
  });
}
