import type { Loan } from "./domain";
export type View = {
  screen: string;
  action: string;
  tool: string;
  filters: Record<string, string | number | boolean>;
  ids: string[];
  versions: number[];
  at: number;
};
export function record(
  trail: View[],
  screen: string,
  action: string,
  filters: View["filters"],
  rows: Loan[],
) {
  rows = Array.from(new Map(rows.map((c) => [c.id, c])).values());
  const tool =
    screen === "Case"
      ? "case_history"
      : screen === "Audit explorer" || screen === "My activity"
        ? "audit_history"
        : screen === "Promises"
          ? "promises"
          : screen === "Allocation"
            ? "workload"
            : screen === "Portfolio" || screen === "Overview"
              ? "performance"
              : "search_cases";
  const entry = {
    screen,
    action,
    tool,
    filters,
    ids: rows.map((c) => c.id),
    versions: rows.map((c) => c.version),
    at: Date.now(),
  };
  const last = trail.at(-1);
  if (
    last &&
    JSON.stringify({ ...last, at: 0 }) === JSON.stringify({ ...entry, at: 0 })
  )
    return trail;
  if (last) entry.at = Math.max(entry.at, last.at + 1);
  return [...trail, entry].slice(-25);
}
// No identifiers, search terms or loan content leave the view registry.
export function manifest(trail: View[]) {
  return trail.map(({ screen, action, tool }, i) => ({
    screen,
    action,
    tool,
    ref: i + 1,
  }));
}
export function recall(trail: View[], ref: number, visible: Loan[]) {
  const row = trail[ref - 1];
  if (!row) return;
  const allowed = new Map(visible.map((c) => [c.id, c]));
  const matches = row.ids.map((id) => allowed.get(id));
  if (matches.some((c) => !c)) return;
  return {
    rows: matches as Loan[],
    view: row,
    changed: matches.some((c, i) => c!.version !== row.versions[i]),
  };
}
