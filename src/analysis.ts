import { amounts, calculate, type Spec } from "./calculator.ts";
import { displayDate, rupee, type Loan, type User } from "./domain.ts";

export const measures = [
  "collections",
  "outstanding",
  "arrears",
  "broken promises",
  "promises kept",
  "promises",
  "calls",
  "visits",
  "cases",
  "DPD",
  "score",
  "fulfilment rate",
  "break rate",
  "collections per case",
  "outstanding vs recovered",
] as const;
export const dimensions = [
  "city",
  "agent",
  "channel",
  "bucket",
  "product",
  "weekday",
  "DPD band",
  "range",
  "day",
  "week",
  "month",
  "portal",
] as const;
type Metric = (typeof measures)[number];
type Dimension = (typeof dimensions)[number];
export type Analysis = {
  metric: Metric;
  group: Dimension;
  op: "sum" | "average" | "median" | "count";
  from: string;
  to: string;
  plot: "Bars" | "Lines" | "Heatmap" | "Scatter" | "Histogram" | "Table";
  routes?: string[];
  buckets?: string[];
  excludeNpa?: boolean;
  previous?: boolean;
  lowest?: boolean;
  allTeamMetrics?: boolean;
};
export type Report = {
  title: string;
  unit: string;
  formula: string;
  period: string;
  keys: string[];
  values: (number | null)[][];
  columns: string[];
  answer: string;
  plot: Analysis["plot"];
  comparison?: boolean;
  difference?: number | null;
};
export const fmt = (n: number | null, u: string) =>
  n == null
    ? "Unavailable"
    : u === "₹"
      ? rupee(n)
      : n.toLocaleString("en-IN") + u;
const iso = (d: Date) => d.toISOString().slice(0, 10);
export function quarterDates(today: string, previous: boolean) {
  const d = new Date(today);
  d.setUTCMonth(Math.floor(d.getUTCMonth() / 3) * 3, 1);
  if (previous) d.setUTCMonth(d.getUTCMonth() - 3);
  const from = iso(d);
  d.setUTCMonth(d.getUTCMonth() + 3, 0);
  return { from, to: iso(d) < today ? iso(d) : today };
}
export function analyse(
  q: string,
  range: string[],
  today: string,
  prior?: Analysis,
  hint?: { metric?: string; group?: string; intent?: string },
  chart?: Spec,
  team = false,
): Analysis | string | undefined {
  const follow =
    !!(prior || chart) &&
    (team ||
      /\b(now|instead|same|them|those|that|this|break down|group|plot|chart|daily|weekly|monthly|remove|exclude|include|by|as a|make it|export)\b/.test(
        q,
      ));
  const routes = ["Field", "Call", "Digital"].filter((k) =>
    new RegExp("\\b" + k.toLowerCase() + "(?:s|ers)?\\b").test(q),
  );
  const buckets = ["SMA-0", "SMA-1", "SMA-2", "NPA"].filter(
    (k) =>
      q.includes(k.toLowerCase()) &&
      !/(remove|except|exclude|without) npa/.test(q),
  );
  const requested = hint?.intent === "calculate";
  const plannedMetric = requested
    ? measures.find((x) => x === hint.metric)
    : undefined;
  const plannedGroup = requested
    ? dimensions.find((x) => x === hint.group)
    : undefined;
  const group: Dimension | undefined = team
    ? "agent"
    : (plannedGroup ??
      (/weekday|day of (the )?week/.test(q)
        ? "weekday"
        : /agent|staff|collector|कर्मचारी/.test(q)
          ? "agent"
          : /channel|route|telecaller|field vs|call vs/.test(q) ||
              routes.length > 1
            ? "channel"
            : /bucket|\bsma\b/.test(q)
              ? "bucket"
              : /product|loan type/.test(q)
                ? "product"
                : /dpd (and|vs|band)|by dpd/.test(q)
                  ? "DPD band"
                  : /\bcit(y|ies)\b|शहर/.test(q)
                    ? "city"
                    : /by (day|date)|daily/.test(q)
                      ? "day"
                      : /weekly|by week/.test(q)
                        ? "week"
                        : /monthly|by month/.test(q)
                          ? "month"
                          : undefined));
  const metric: Metric | undefined =
    plannedMetric ??
    (/outstanding.*(?:vs|against|and|versus).*recov/.test(q)
      ? "outstanding vs recovered"
      : /outstanding|balances?|बकाया|थकबाकी/.test(q)
        ? "outstanding"
        : /arrears|overdue amount/.test(q)
          ? "arrears"
          : /broken.promise rate|break rate/.test(q)
            ? "break rate"
            : /fulfil+ment|kept rate|keep their promises/.test(q)
              ? "fulfilment rate"
              : /broken promises?|missed commitments?|तुटले|टूटे/.test(q)
                ? "broken promises"
                : /kept promises?|promises kept/.test(q)
                  ? "promises kept"
                  : /promises/.test(q)
                    ? "promises"
                    : /\bcalls\b|कॉल किती/.test(q) && routes.length < 2
                      ? "calls"
                      : /\bvisits\b/.test(q)
                        ? "visits"
                        : /per (assigned )?case/.test(q)
                          ? "collections per case"
                          : /collect|recover|वसूली|वसुली/.test(q)
                            ? "collections"
                            : /dpd/.test(q)
                              ? "DPD"
                              : /score/.test(q)
                                ? "score"
                                : /\bcases\b|\bcase count\b/.test(q)
                                  ? "cases"
                                  : undefined);
  const comparing = /compare|versus|\bvs\b|तुलना/.test(q);
  const explicit =
    requested ||
    team ||
    /largest|smallest|how often/.test(q) ||
    /chart|heat\s?map|plot|rank|most|least|how many|distribution|histogram|scatter|table|breakdown|total|average|median|number of|\bcount\b|highest|lowest|per agent|agent-wise|किती|कितने/.test(
      q,
    );
  if (/\bcibil\b/i.test(q))
    return "CIBIL values aren’t available here. The case risk score is a different measure.";
  if (/recovery rate|collection efficiency/.test(q))
    return "A recovery rate needs a verified opening balance. I can show net collections or their share of current outstanding instead.";
  if (/successful (calls|collections|visits)|branch|region|zone/.test(q))
    return "I don’t have a verified definition or source for that breakdown. I can group by city, current agent, channel, bucket or product where supplied.";
  if (
    /previous city|cases are open|which visits need attention|how many cases are open/.test(
      q,
    )
  )
    return;
  if (chart && follow && /stacked|bar chart|line chart/.test(q) && !group)
    return;
  const custom =
    requested ||
    !!(group && !["day", "week", "month"].includes(group)) ||
    (!!metric && metric !== "collections") ||
    (!!prior && follow) ||
    /heat\s?map|histogram|scatter|as a table|quarter|median/.test(q);
  if (!custom && (!hint?.metric || !!chart || !!metric)) return;
  if (!(
    comparing ||
    explicit ||
    range.length ||
    follow ||
    (group && /by |per /.test(q)) ||
    /quarter/.test(q)
  ))
    return;
  if (
    !follow &&
    !comparing &&
    !group &&
    !range.length &&
    (/^(how many|number of) (open )?cases|cases are open/.test(q) ||
      (/total|average|mean/.test(q) &&
        /arrears|outstanding/.test(q) &&
        !/chart|plot|distribution/.test(q)))
  )
    return;
  if (
    !follow &&
    !group &&
    metric === "cases" &&
    !range.length &&
    !comparing &&
    !/chart|rank/.test(q)
  )
    return;
  if (!follow && /who should|prioriti|attention|show (the )?cases|why/.test(q))
    return;
  const m =
    metric ??
    (/quarter/.test(q) && comparing ? "collections" : undefined) ??
    (follow ? (prior?.metric ?? "collections") : undefined) ??
    measures.find((x) => x === hint?.metric);
  if (!m && comparing && !group && !/quarter/.test(q)) return;
  if (!m && team) return;
  if (!m)
    return "What should I measure? Try net collections, outstanding, case count or broken promises.";
  if (range.length === 1 || range.length > 2)
    return "Which start and end dates should I use?";
  let from = range[0] || (follow ? (prior || chart)?.from : "") || "",
    to = range[1] || (follow ? (prior || chart)?.to : "") || "";
  const quarter = /this quarter|last quarter|previous quarter/.test(q);
  if (quarter) {
    ({ from, to } = quarterDates(today, !q.includes("this quarter")));
  }
  const current = ["outstanding", "arrears", "cases", "DPD", "score"].includes(
    m,
  );
  if (current && team && !range.length && !quarter) from = to = "";
  if (current && from)
    return (
      "I only have current " +
      m +
      " for these cases. Historical snapshots are unavailable. Would you like the current breakdown?"
    );
  if (!current && !from) {
    to = today;
    from = iso(new Date(Date.parse(today) - 29 * 86400000));
  }
  if (
    from &&
    (!Number.isFinite(Date.parse(from) + Date.parse(to)) ||
      iso(new Date(from)) !== from ||
      iso(new Date(to)) !== to ||
      from > to ||
      to > today ||
      Date.parse(to) - Date.parse(from) > 730 * 86400000)
  )
    return "Choose valid completed dates up to two years apart.";
  const hist = /distribution|histogram/.test(q);
  const by = hist
    ? "range"
    : (group ??
      (follow ? prior?.group : undefined) ??
      dimensions.find((x) => x === hint?.group) ??
      (comparing || (chart && follow) ? "city" : "portal"));
  if (current && ["weekday", "day", "week", "month"].includes(by))
    return "That metric is a current snapshot. Choose city, agent, product or channel.";
  if (hist && !["DPD", "score", "outstanding", "arrears"].includes(m))
    return "I can show a distribution for DPD, score, outstanding or arrears.";
  if (/scatter/.test(q) && m !== "outstanding vs recovered")
    return "For a scatter plot, try outstanding against recovered amounts by city.";
  const op = /median/.test(q)
    ? "median"
    : /average|mean/.test(q)
      ? "average"
      : /\bcount\b|how many/.test(q)
        ? "count"
        : follow && prior && prior.metric === m
          ? prior.op
          : ["DPD", "score"].includes(m)
            ? "average"
            : "sum";
  return {
    metric: m,
    lowest: /\b(least|lowest|smallest|worst)\b/.test(q) || undefined,
    group: by,
    op,
    from,
    to,
    plot: hist
      ? "Histogram"
      : /table/.test(q)
        ? "Table"
        : m === "outstanding vs recovered"
          ? "Scatter"
          : /heat\s?map/.test(q)
            ? "Heatmap"
            : /line/.test(q) || ["week", "day", "month"].includes(by)
              ? "Lines"
              : "Bars",
    routes:
      by === "channel" && routes.length
        ? routes
        : follow
          ? prior?.routes
          : undefined,
    buckets: buckets.length ? buckets : follow ? prior?.buckets : undefined,
    excludeNpa: /include npa/.test(q)
      ? false
      : /(remove|exclude|without|except) npa/.test(q) ||
        (follow && !!(prior || chart)?.excludeNpa),
    previous: /this quarter.*(last|previous) quarter/.test(q),
  };
}
export function eligibleForReport(c: Loan, a: Analysis) {
  return (
    !(a.excludeNpa && c.bucket === "NPA") &&
    (!a.routes || a.routes.includes(c.route)) &&
    (!a.buckets || a.buckets.includes(c.bucket))
  );
}
function label(c: Loan, a: Analysis, users: User[]) {
  switch (a.group) {
    case "city":
      return c.city;
    case "agent":
      return c.owner == null
        ? "Unassigned"
        : (users.find((u) => u.id === c.owner)?.name ?? "Restricted");
    case "channel":
      return c.route;
    case "bucket":
      return c.bucket;
    case "product":
      return c.product || "Unknown";
    case "DPD band":
      return c.dpd == null
        ? "Unknown"
        : c.dpd > 90
          ? "91+ DPD"
          : c.dpd > 60
            ? "61–90 DPD"
            : c.dpd > 30
              ? "31–60 DPD"
              : "0–30 DPD";
    case "range": {
      const v =
        a.metric === "DPD"
          ? c.dpd
          : a.metric === "score"
            ? c.score
            : a.metric === "arrears"
              ? c.arrears
              : c.amount;
      if (v == null) return "Unknown";
      const size = ["score", "DPD"].includes(a.metric) ? 10 : 25000;
      const n = Math.floor(v / size) * size;
      return n + " – <" + (n + size);
    }
    default:
      return "Selected cases";
  }
}
const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const dayms = 86400000;
function periodKey(d: string, a: Analysis) {
  if (a.group === "weekday") return weekday[new Date(d).getUTCDay()];
  if (a.group === "month") return d.slice(0, 7);
  if (a.group === "week" || a.plot === "Heatmap")
    return iso(
      new Date(
        Date.parse(a.from) +
          Math.floor((Date.parse(d) - Date.parse(a.from)) / (7 * dayms)) *
            7 *
            dayms,
      ),
    );
  return d;
}
export function report(
  rows: Loan[],
  a: Analysis,
  users: User[],
  remote = false,
): Report {
  const m = a.metric,
    monetary = [
      "outstanding",
      "arrears",
      "collections",
      "collections per case",
      "outstanding vs recovered",
    ].includes(m),
    rate = m.endsWith("rate");
  if (remote && (m === "calls" || m === "visits"))
    throw Error(
      "Complete contact history is unavailable. I cannot infer a total from the loaded audit page.",
    );
  if (a.group === "product" && rows.some((c) => !c.product))
    throw Error("This selection is missing product data.");
  if (!rows.length) throw Error("No matching cases in this selection.");
  const timed = ["weekday", "week", "day", "month"].includes(a.group),
    heat = a.plot === "Heatmap" && !timed && !!a.from;
  const matrix = new Map<string, Map<string, number[]>>();
  const source = new Map<string, Loan[]>();
  const dates = new Set<string>();
  if (timed || heat)
    for (let t = Date.parse(a.from); t <= Date.parse(a.to); t += dayms)
      dates.add(periodKey(iso(new Date(t)), a));
  const columns = heat ? [...dates] : ["Value"];
  const add = (k: string, col: string, v?: number) => {
    let row = matrix.get(k);
    if (!row) {
      row = new Map();
      matrix.set(k, row);
    }
    if (!row.has(col)) row.set(col, []);
    if (v !== undefined) row.get(col)!.push(v);
  };
  for (const c of rows) {
    const k = label(c, a, users);
    if (!source.has(k)) source.set(k, []);
    source.get(k)!.push(c);
  }
  if (timed) for (const k of dates) add(k, "Value");
  const missing = new Set<string>();
  for (const [name, loans] of source) {
    if (!timed) for (const col of columns) add(name, col);
    function push(value: number | null | undefined, date = "") {
      if (date && (date < a.from || date > a.to)) return;
      const key = timed ? periodKey(date, a) : name;
      if (value == null || !Number.isFinite(value)) {
        missing.add(key);
        return;
      }
      add(key, heat ? periodKey(date, a) : "Value", value);
    }
    if (m.includes("collection") || m === "outstanding vs recovered") {
      const data = calculate(loans, {
        cities: [],
        from: a.from,
        to: a.to,
        grain: "Daily",
        rate: false,
        cumulative: false,
        excludeNpa: false,
      }).groups[0];
      if (data.missing.length)
        throw Error(
          "Receipt coverage is incomplete for " +
            data.missing.join(", ") +
            ". Choose a covered period.",
        );
      for (const p of data.receipts) push(p.amount, p.date);
    } else
      for (const c of loans) {
        if (m === "calls" || m === "visits") {
          for (const e of c.events)
            if (e.type === m.slice(0, -1))
              push(1, e.date || iso(new Date(e.time + 19800000)));
        } else if (m.includes("promise") || rate) {
          for (const p of c.promises) {
            const broken = p.status === "Broken",
              kept = p.status === "Kept";
            if (rate && !broken && !kept) continue;
            if (
              (m === "broken promises" && !broken) ||
              (m === "promises kept" && !kept)
            )
              continue;
            push(rate ? Number(m === "break rate" ? broken : kept) : 1, p.due);
          }
        } else
          push(
            a.group === "range" || m === "cases"
              ? 1
              : m === "DPD"
                ? c.dpd
                : m === "score"
                  ? c.score
                  : m === "arrears"
                    ? c.arrears
                    : c.amount,
          );
      }
  }
  const count = a.group === "range" || a.op === "count";
  const unit = count ? "" : rate ? "%" : monetary ? "₹" : "";
  const entries = Array.from(matrix, ([k, row]) => {
    const values = columns.map((col) => {
      const list = row.get(col) ?? [];
      if (missing.has(k)) return null;
      if (count) return list.length;
      const n = list.length;
      if ((rate || a.op !== "sum") && !n) return null;
      const sum = list.reduce((s, v) => s + Math.round(v * 100), 0);
      if (!Number.isSafeInteger(sum))
        throw Error("Amount exceeds the calculator limit.");
      if (rate) return Math.round((sum * 100) / n) / 100;
      if (a.op === "median") {
        list.sort((x, y) => x - y);
        return (
          Math.round((list[Math.floor((n - 1) / 2)] + list[n >> 1]) * 50) / 100
        );
      }
      return (
        Math.round(
          sum /
            (m === "collections per case"
              ? (source.get(k) ?? rows).length
              : a.op === "average"
                ? n
                : 1),
        ) / 100
      );
    });
    if (m === "outstanding vs recovered")
      values.unshift(
        source.get(k)!.reduce((s, c) => s + Math.round(c.amount * 100), 0) /
          100,
      );
    return { k, values };
  });
  if (m === "outstanding vs recovered")
    columns.splice(0, 1, "Current outstanding", "Net collections");
  if (a.previous) {
    const start = new Date(a.from);
    start.setUTCMonth(start.getUTCMonth() - 3);
    const other = report(
      rows,
      {
        ...a,
        previous: false,
        from: iso(start),
        to: iso(new Date(Date.parse(a.from) - dayms)),
      },
      users,
      remote,
    );
    if (timed || columns.length !== 1)
      throw Error(
        "Choose a single measure grouped by city or team for quarter comparison.",
      );
    columns.splice(0, 1, "Current quarter to date", "Previous full quarter");
    entries.forEach((e) =>
      e.values.push(other.values[other.keys.indexOf(e.k)]?.[0] ?? null),
    );
  }
  if (!timed)
    entries.sort((x, y) =>
      a.group === "range"
        ? parseInt(x.k) - parseInt(y.k)
        : a.lowest
          ? (x.values[0] ?? Infinity) - (y.values[0] ?? Infinity)
          : (y.values[0] ?? -Infinity) - (x.values[0] ?? -Infinity),
    );
  const title =
    (a.group === "range"
      ? "Distribution of "
      : a.op !== "sum"
        ? a.op + " "
        : "") +
    m +
    (a.group === "portal" ? "" : " by " + a.group);
  const period = a.from
    ? displayDate(a.from) + " – " + displayDate(a.to)
    : "Current snapshot";
  const formula =
    (m.includes("promise") || rate
      ? "Current status by promise due date. "
      : "") +
    (rate
      ? "Share of resolved promises (kept or broken)."
      : m === "collections per case"
        ? "Net receipts divided by selected case count."
        : m.includes("collection") || m.includes("recover")
          ? "Signed receipts by posting date, deduplicated by ID."
          : m === "calls" || m === "visits"
            ? "Recorded events only."
            : "Current case fields.") +
    (a.group === "agent" ? " Grouped by current owner." : "");
  const chosen = entries.filter((e) => e.values[0] != null);
  const top = chosen[0];
  const answer = !top
    ? "No complete values are available."
    : columns.length > 1 || timed || a.group === "range"
      ? "Here’s " + title + " across " + entries.length + " groups."
      : entries.length === 1
        ? title[0].toUpperCase() +
          title.slice(1) +
          " is " +
          fmt(top.values[0], unit) +
          "."
        : (chosen.length > 1 && chosen[1].values[0] === top.values[0]
            ? (a.lowest
                ? "The lowest value is shared by "
                : "The highest value is shared by ") +
              chosen.filter((e) => e.values[0] === top.values[0]).length +
              " groups at " +
              fmt(top.values[0], unit) +
              "."
            : top.k +
              (a.lowest ? " has the lowest value at " : " leads with ") +
              fmt(top.values[0], unit) +
              ".") +
          (chosen.length < entries.length
            ? " Some values are unavailable."
            : "");
  return {
    title,
    unit,
    formula,
    period,
    keys: entries.map((e) => e.k),
    values: entries.map((e) => e.values),
    columns,
    answer,
    plot: a.plot,
  };
}
export function describe(r: ReturnType<typeof calculate>, s: Spec): Report {
  const unit = s.rate ? "%" : "₹",
    a = r.groups;
  const title = s.rate
    ? "Net receipts as a share of current outstanding"
    : "Net collections";
  const period = displayDate(s.from) + " – " + displayDate(s.to);
  const subject = s.rate
    ? "Net receipts as a share of current outstanding"
    : "Net collections";
  const answer =
    (r.difference == null
      ? ""
      : r.difference === 0
        ? "Both totals are equal. "
        : a[r.difference > 0 ? 0 : 1].city +
          " led by " +
          (s.rate
            ? Math.abs(r.difference) + " percentage points"
            : rupee(Math.abs(r.difference))) +
          ". ") +
    subject +
    (a.length === 1
      ? " for " + a[0].city + " came to " + fmt(a[0].total, unit)
      : " were " +
        a.map((g) => fmt(g.total, unit) + " in " + g.city).join(" and ")) +
    "." +
    (a.some((g) => g.missing.length)
      ? " Some periods have incomplete receipt coverage."
      : "");
  return {
    title,
    unit,
    period,
    formula:
      "Verified receipts minus reversals, by posting date. Missing coverage is unknown." +
      (s.rate ? " Denominator is current outstanding." : ""),
    answer,
    keys: r.ticks,
    columns: a.map((g) => g.city),
    values: r.ticks.map((_, i) => a.map((g) => g.values[i])),
    plot: "Lines",
    comparison: true,
    difference: r.difference,
  };
}

// Compare posted receipts for the same scope. A missing month is never a zero.
export function monthChange(
  rows: Loan[],
  from: string,
  to: string,
  byCity: boolean,
): Report {
  const cities = byCity ? [...new Set(rows.map((c) => c.city))] : [];
  if (!rows.length || cities.some((c) => !c))
    throw Error("I need cases with complete city data for this comparison.");
  const { ticks, groups } = calculate(rows, {
    cities,
    from,
    to,
    grain: "Monthly",
    rate: false,
    excludeNpa: false,
    cumulative: false,
  });
  if (ticks.length !== 2 || !from.endsWith("-01"))
    throw Error(
      "Choose two consecutive months for a month-to-month comparison.",
    );
  const incomplete = groups.some((g) => g.missing.length);
  if (incomplete)
    throw Error(
      "I can’t compare these months because receipt coverage is incomplete.",
    );
  const values = groups.map((g) => {
    const [before, after] = g.values;
    if (before == null || after == null)
      throw Error("Both monthly totals are required.");
    return [before, after, amounts([after, -before], false).result];
  });
  const drop = Math.min(...values.map((v) => v[2]));
  const leaders = groups
    .filter((_, i) => values[i][2] === drop)
    .map((g) => g.city);
  const [before, after, delta] = values[0];
  const partial = new Date(Date.parse(to) + 86400000).getUTCDate() !== 1;
  const end = partial ? displayDate(to) + " (month to date)" : ticks[1];
  const answer = byCity
    ? drop >= 0
      ? "No city recorded a decrease."
      : leaders.join(", ") +
        " recorded the largest drop in net collections, " +
        rupee(-drop) +
        "."
    : "Net collections " +
      (delta === 0
        ? "were unchanged"
        : (delta > 0 ? "rose" : "fell") + " by " + rupee(Math.abs(delta))) +
      " from " +
      rupee(before) +
      " in " +
      ticks[0] +
      " to " +
      rupee(after) +
      (partial ? " through " : " in ") +
      end +
      ".";
  return {
    title: "Monthly net collections",
    unit: "₹",
    period: displayDate(from) + " – " + displayDate(to) + " IST",
    keys: byCity ? cities : [ticks[0], end],
    values: byCity ? values : [[before], [after]],
    columns: byCity ? [ticks[0], end, "Change"] : ["Net collections"],
    plot: byCity ? "Table" : "Bars",
    formula:
      "Signed receipts by posting date, deduplicated by ID. Change is the later total minus the earlier total.",
    answer,
  };
}
