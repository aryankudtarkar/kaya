import type { Loan } from "./domain";
export type Query =
  "priority" | "open" | "trend" | "why" | "list" | "compare" | "unknown";
export function query(text: string): Query {
  const q = text.toLowerCase();
  if (/why|explain|क्यों|क्यूँ|का\s*\?/.test(q)) return "why";
  if (
    /open|active cases|still outstanding|unresolved|खुले|खुली|उघड|सक्रिय|चालू|खुला|बाकी.*केस/.test(
      q,
    )
  )
    return "open";
  if (
    /trend|develop|over time|monthly|perform|recover(y|ies)|collected|collection(s)? (history|growth|going|doing|this|last|changed)|how.*collection|वसूली|वसुली|संकलन/.test(
      q,
    )
  )
    return "trend";
  if (
    /priorit|attention|urgent|first|personally|should i|follow.up myself|focus|needs? my help|who.*(call|visit|contact)|पहले|पहिला|आधी|प्राधान्य|ध्यान/.test(
      q,
    )
  )
    return "priority";
  if (/compare|comparison|तुलना/.test(q)) return "compare";
  if (
    /show|list|summary|broken|unassigned|npa|due|missing|held|holds|दिखा|दाखवा|तुटले/.test(
      q,
    )
  )
    return "list";
  return "unknown";
}
export function metrics(rows: Loan[]) {
  const unique = [...new Map(rows.map((c) => [c.id, c])).values()];
  const open = unique.some((c) => c.open == null)
    ? null
    : unique.filter((c) => c.open);
  const subset = (key: "agreement" | "awaiting") =>
    !open || open.some((c) => c[key] == null)
      ? null
      : open.filter((c) => c[key]);
  return {
    open,
    agreements: subset("agreement"),
    awaiting: subset("awaiting"),
  };
}
export function arrears(rows: Loan[]) {
  return rows.some((c) => c.arrears == null)
    ? null
    : rows.reduce((s, c) => s + Math.round(c.arrears! * 100), 0) / 100;
}
export function series(
  rows: Loan[],
  date: string,
  n: number,
  through?: string,
) {
  const anchor = new Date(date.slice(0, 7) + "-01");
  const months = Array.from({ length: n }, (_, i) => {
    const d = new Date(anchor);
    d.setUTCMonth(d.getUTCMonth() - n + i);
    return d.toISOString().slice(0, 7);
  });
  const seen = new Map<string, string>(),
    conflicts = new Set<string>();
  const entries = rows.flatMap((c) =>
    c.payments.flatMap((p) => {
      if (!p.receipt) return [];
      const signature = JSON.stringify([c.id, p.date, p.amount, p.reversal]);
      const prior = seen.get(p.receipt);
      if (prior) {
        if (prior !== signature) conflicts.add(p.receipt);
        return [];
      }
      seen.set(p.receipt, signature);
      return [{ id: c.id, ...p }];
    }),
  );
  return months.map((month) => {
    const receipts = entries.filter((p) => p.date.startsWith(month));
    const complete =
      rows.length > 0 &&
      !conflicts.size &&
      rows.every(
        (c) =>
          (c.coverage?.includes(month) ||
            (through &&
              c.coverageThrough?.startsWith(month) &&
              through <= c.coverageThrough)) &&
          !c.payments.some((p) => p.date.startsWith(month) && !p.receipt),
      );
    return {
      month,
      receipts,
      amount: complete
        ? receipts.reduce((s, p) => s + Math.round(p.amount * 100), 0) / 100
        : null,
    };
  });
}
