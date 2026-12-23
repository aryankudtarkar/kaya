import type { Loan } from "./domain";
import { series } from "./answers.ts";
export type Spec = {
  cities: string[];
  style?: "Bars" | "Stacked" | "Lines";
  from: string;
  to: string;
  grain: "Daily" | "Weekly" | "Monthly";
  cumulative: boolean;
  excludeNpa: boolean;
  rate: boolean;
};
const ms = 86400000;
function iso(d: number) {
  return new Date(d).toISOString().slice(0, 10);
}
export function dates(text: string, today: string) {
  const names = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
  const result: string[] = [];
  const year = text.match(/\b20\d\d\b/)?.[0] || today.slice(0, 4);
  for (const [match] of text.matchAll(
    /\b(?:20\d\d-\d{1,2}-\d{1,2}|\d{1,2}[\/.\-]\d{1,2}[\/.\-]20\d\d|(?:\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2})(?:,?\s+20\d\d)?)\b/gi,
  )) {
    const parts = match.match(/\d+/g)!;
    let [d, m, y] = parts;
    if (d.length === 4) [y, m, d] = parts;
    else if (/[a-z]/i.test(match)) {
      y = parts[1] || year;
      m = String(
        names.indexOf(
          match
            .match(/jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec/i)![0]
            .toLowerCase(),
        ) + 1,
      );
    }
    result.push([y, m.padStart(2, "0"), d.padStart(2, "0")].join("-"));
  }
  if (!result.length) {
    if (
      /\b(?:last|this) week\b/.test(text) &&
      /collect|recov|payments?/.test(text)
    ) {
      const monday =
        Date.parse(today) - ((new Date(today).getUTCDay() + 6) % 7) * ms;
      return /last week/.test(text)
        ? [iso(monday - 7 * ms), iso(monday - ms)]
        : [iso(monday), today];
    }
    const quarter = text.match(
      /\bq([1-4])\s*(fy\s*)?(20\d\d)(?:[-/](\d{2,4}))?\b/i,
    );
    if (quarter) {
      const [, q, fy, y, end] = quarter;
      if (end && (!fy || !String(+y + 1).endsWith(end))) return ["ambiguous"];
      const start = Date.UTC(+y, (+q - 1) * 3 + (fy ? 3 : 0), 1);
      const stop = new Date(start);
      stop.setUTCMonth(stop.getUTCMonth() + 3, 0);
      return [iso(start), iso(stop.valueOf())];
    }
    const named = [
      ...text.matchAll(
        /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+(20\d\d))?\b/gi,
      ),
    ];
    if (named.length) {
      if (named.length > 2 || /\bmay (i|we|you)\b/i.test(text))
        return ["ambiguous"];
      const first = named[0],
        last = named.at(-1)!;
      const month = (m: string) => names.indexOf(m.slice(0, 3).toLowerCase());
      const a = month(first[1]),
        b = month(last[1]);
      if (a > b && (!first[2] || !last[2])) return ["ambiguous"];
      return [
        iso(Date.UTC(+(first[2] || year), a, 1)),
        iso(Date.UTC(+(last[2] || year), b + 1, 0)),
      ];
    }
    if (
      /\b(?:quarter|q\d|fy\s*\d+|last year|this year|last week|this week)\b/i.test(
        text,
      )
    )
      return ["ambiguous"];
  }
  const rolling = text.match(/\b(?:past|last) (\d{1,3}) days?\b/i);
  if (!result.length && rolling && Number(rolling[1]) > 0)
    return [iso(Date.parse(today) - (Number(rolling[1]) - 1) * ms), today];
  if (
    !result.length &&
    /\b(?:yesterday|today)\b/i.test(text) &&
    /collect|recov|perform|compare|payments? (?:made|received)/i.test(text)
  ) {
    const date = iso(Date.parse(today) - (/yesterday/.test(text) ? ms : 0));
    return [date, date];
  }
  if (!result.length && /last month|this month/.test(text)) {
    const first = Date.parse(today.slice(0, 7) + "-01");
    return text.includes("last month")
      ? [iso(first - ms).slice(0, 7) + "-01", iso(first - ms)]
      : [iso(first), today];
  }
  return result;
}
export function calculate(rows: Loan[], s: Spec) {
  const start = Date.parse(s.from),
    end = Date.parse(s.to);
  if (
    !Number.isFinite(start + end) ||
    iso(start) !== s.from ||
    iso(end) !== s.to ||
    end < start ||
    end - start > 730 * ms
  )
    throw Error("Choose valid dates in order, up to two years apart.");
  const ticks: string[] = [];
  const bucket = (date: string) =>
    s.grain === "Daily"
      ? date
      : s.grain === "Monthly"
        ? date.slice(0, 7)
        : iso(
            start + Math.floor((Date.parse(date) - start) / (7 * ms)) * 7 * ms,
          );
  const months = new Set<string>();
  for (let d = start; d <= end; d += ms) {
    let date = iso(d),
      k = bucket(date);
    months.add(date.slice(0, 7));
    if (ticks.at(-1) !== k) ticks.push(k);
  }
  const range = Array.from(months);
  const next = new Date(end);
  next.setUTCMonth(next.getUTCMonth() + 1, 1);
  const unique = [
    ...new Map(
      rows
        .filter((c) => !s.excludeNpa || c.bucket !== "NPA")
        .map((c) => [c.id, c]),
    ).values(),
  ];
  const groups = (s.cities.length ? s.cities : ["Current scope"]).map(
    (city) => {
      const cases = unique.filter((c) => !s.cities.length || c.city === city);
      const history = series(cases, iso(next.valueOf()), range.length, s.to);
      const missing = history
        .filter((m) => m.amount === null)
        .map((m) => m.month);
      const receipts = history
        .flatMap((m) => m.receipts)
        .filter((p) => p.date >= s.from && p.date <= s.to);
      const sums = new Map<string, number>();
      for (const p of receipts) {
        const k = bucket(p.date);
        sums.set(k, (sums.get(k) || 0) + Math.round(p.amount * 100));
      }
      const incomplete = new Set<string>();
      for (let d = start; d <= end; d += ms)
        if (missing.includes(iso(d).slice(0, 7)))
          incomplete.add(bucket(iso(d)));
      const balance = cases.reduce((a, c) => a + Math.round(c.amount * 100), 0);
      function value(n: number) {
        if (!Number.isSafeInteger(n))
          throw Error("The amount exceeds the calculator limit.");
        return s.rate
          ? balance
            ? Math.round((n * 10000) / balance) / 100
            : null
          : n / 100;
      }
      let total = 0,
        gap = false;
      const values = ticks.map((k) => {
        const part = sums.get(k) || 0;
        total += part;
        gap = gap || incomplete.has(k);
        return (s.cumulative ? gap : incomplete.has(k))
          ? null
          : value(s.cumulative ? total : part);
      });
      return {
        city,
        values,
        total: gap ? null : value(total),
        missing,
        balance: balance / 100,
        receipts,
        cases,
      };
    },
  );
  const [a, b] = groups;
  const difference =
    a?.total != null && b?.total != null
      ? Math.round((a.total - b.total) * 100) / 100
      : null;
  return { groups, ticks, difference };
}
export function arithmetic(q: string) {
  const m = q
    .trim()
    .replace(/\s*percent of\b/gi, "% of")
    .replace(/\bplus\b/gi, "+")
    .replace(/\bminus\b/gi, "-")
    .replace(/\b(?:times|multiplied by)\b/gi, "*")
    .replace(/\bdivided by\b/gi, "/")
    .replace(/₹\s*(?=\d)/g, "")
    .replace(/\b(?:\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})\b(?!,)/g, (n) =>
      n.replaceAll(",", ""),
    )
    .match(
      /^(?:(?:what is|calculate|what's)\s+)?(-?\d+(?:\.\d{1,6})?)\s*(% of|[+*/÷×-])\s*(-?\d+(?:\.\d{1,6})?)\??$/i,
    );
  if (!m) return;
  const a = Number(m[1]),
    b = Number(m[3]);
  const answer = (
    {
      "+": a + b,
      "-": a - b,
      "*": a * b,
      "×": a * b,
      "/": a / b,
      "÷": a / b,
      "% of": (a * b) / 100,
    } as Record<string, number>
  )[m[2]];
  return Number.isFinite(answer) &&
    [a, b, answer].every((n) => Math.abs(n) < 1e12)
    ? m.slice(1).join(" ") + " = " + Number(answer.toFixed(6))
    : "I can’t calculate that safely. Check the divisor and amounts.";
}

export function amounts(values: number[], average: boolean) {
  const sum = values.reduce((a, v) => a + Math.round(v * 100), 0);
  if (!Number.isSafeInteger(sum) || !values.length)
    throw new Error("Amount unavailable");
  return {
    label: average ? "Average" : "Total",
    formula: average ? "Sum in paise ÷ case count" : "Sum in paise",
    result: Math.round(sum / (average ? values.length : 1)) / 100,
  };
}

export function completedMonths(
  today: string,
  months: number,
): [string, string] {
  if (!Number.isInteger(months) || months < 1 || months > 24)
    throw Error("Choose one to 24 months.");
  const first = new Date(today.slice(0, 7) + "-01T00:00:00Z");
  const end = iso(first.getTime() - ms);
  first.setUTCMonth(first.getUTCMonth() - months);
  return [iso(first.getTime()), end];
}
