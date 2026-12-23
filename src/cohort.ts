import type { Loan } from "./domain";
import { broken, scheduled, readScope, omission } from "./domain.ts";

// Consume constraints before either report planning or allocation. Unsupported
// constraints must never turn into a broader, apparently verified selection.
export function cohort(
  rows: Loan[],
  question: string,
  today: string,
  visible = rows,
) {
  let text = question.replace(/more than ninety days past due/g, "over 90 dpd");
  const conditions: string[] = [];
  let error = "";
  function apply(label: string, test: (c: Loan) => boolean) {
    conditions.push(label);
    rows = rows.filter(test);
    return " ";
  }

  const products = new Map<string, string>();
  for (const c of visible)
    if (c.product) products.set(c.product.toLowerCase(), c.product);
  const escape = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  let product = false;
  for (const [key, label] of products) {
    const re = new RegExp("\\b" + escape(key) + "s?\\b", "i");
    const hit = re.exec(text);
    if (!hit) continue;
    if (
      product ||
      /\b(no|not|except|without|exclude|excluding)\s*$/.test(
        text.slice(0, hit.index),
      )
    )
      error = "Choose one loan product to include.";
    product = true;
    text = text.replace(re, () => apply(label, (c) => c.product === label));
  }
  const qualifier = text.match(/\b([a-z-]+) loans?\b/)?.[1];
  if (
    (qualifier &&
      !/^(all|my|those|these|which|many|show|list|open|active|pending|assigned|unassigned|overdue|eligible|the|a|per|each|every|of|for|by|this|that|any|other|and|or|closed|field|call|digital|npa|compare|count|from|on|in)$/.test(
        qualifier,
      ) &&
      !visible.some((c) => c.city?.toLowerCase() === qualifier)) ||
    /\b(?:mortgages?|product (?:is|named|equals))\b/.test(text)
  )
    error = /\b(assign|allocate|distribute)\b/.test(question)
      ? "I couldn’t verify every allocation condition. Choose a visible product."
      : "I couldn’t verify that loan product. Choose a visible product.";
  let follow = "";
  text = text
    .replace(/\btoday[’\x27]s follow[ -]?ups?\b/g, "follow-ups today")
    .replace(/follow[ -]?ups? scheduled (?:for )?today/g, "follow-ups today");
  text = text.replace(
    /\b(?:(no|without|excluding|exclude|except) (?:any )?)?(?:(overdue|scheduled|upcoming) )?follow[ -]?ups?(?: (due through today|through today|due today|today|overdue))?\b/g,
    (phrase, negative, when, period, offset, source) => {
      if (!when && !period && !negative) {
        if (/\b(?:today|tomorrow|yesterday|not|never|without)\b/.test(question))
          error =
            "Please specify the follow-up window, for example follow-ups today.";
        return phrase;
      }
      if (
        follow ||
        /\b(not|never|don.t|no|without|excluding)\b/.test(
          source
            .slice(0, offset)
            .replace(/(?:no|without|excluding) (?:any )?broken promises?/g, "")
            .replace(omission, "")
            .split(/\band\b/)
            .pop(),
        ) ||
        /tomorrow|yesterday|next week|last week/.test(question)
      ) {
        error = "Choose one follow-up window and whether to include it.";
        return " ";
      }
      const overdue = when === "overdue" || period === "overdue",
        through = period?.includes("through");
      if (when === "upcoming" && period)
        error = "Choose either today or upcoming follow-ups.";
      follow =
        (negative ? "No " : "") +
        (overdue
          ? "overdue follow-ups"
          : through
            ? "follow-ups due through today"
            : when === "upcoming"
              ? "upcoming follow-ups"
              : period
                ? "follow-ups today"
                : "scheduled follow-ups");
      return apply(follow, (c) => {
        if (c.hold || c.contactHold || c.open === false) return false;
        const date = scheduled(c) ? c.task!.date : null;
        const match =
          !!date &&
          (overdue
            ? date < today
            : through
              ? date <= today
              : when === "upcoming"
                ? date > today
                : !period || date === today);
        return negative ? !match : match;
      });
    },
  );
  text = text.replace(
    /\b(?:(exactly|at least|at most|more than|less than|over|under) )?(\d+) broken promises?\b/g,
    (phrase, op, n, offset, source) => {
      if (
        /[.\d,<>-]$|\b(?:no|not|without|except|excluding|between|than or equal to)\s*$/.test(
          source.slice(0, offset),
        ) ||
        !Number.isSafeInteger(+n)
      )
        error = "Specify one whole-number broken promise count.";
      return apply(phrase, (c) => {
        const count = c.promises.filter((p) => p.status === "Broken").length;
        return op === "at least"
          ? count >= +n
          : op === "at most"
            ? count <= +n
            : op === "over" || op === "more than"
              ? count > +n
              : op === "under" || op === "less than"
                ? count < +n
                : count === +n;
      });
    },
  );
  if (
    /\b(?:exactly|between|one|two|three|four|five|six|seven|eight|nine|ten|zero|not)\b[^,]*\bbroken promises?\b/.test(
      text,
    )
  )
    error = "Specify a broken promise count in digits.";
  const cities = [...new Set(visible.map((c) => c.city).filter(Boolean))];
  const names = cities.map(escape).join("|");
  const include = new Set<string>(),
    exclude = new Set<string>();
  if (names)
    text = text.replace(
      new RegExp(
        "(?:(outside|except|exclude|excluding|without|छोड़|वगळ)\\s+(?:(?:all|cases|in|from)\\s+)*)?\\b(?:" +
          names +
          ")\\b(?:\\s*(?:,\\s*(?:and\\s+)?|and\\s+|or\\s+)(?:" +
          names +
          ")\\b)*",
        "gi",
      ),
      (phrase, omit) => {
        for (const c of cities)
          if (new RegExp("\\b" + escape(c) + "\\b", "i").test(phrase))
            (omit ? exclude : include).add(c);
        return " ";
      },
    );
  if (include.size && exclude.size)
    error = "Choose cities to include or a list to exclude, one at a time.";
  if (include.size) apply([...include].join(", "), (c) => include.has(c.city));
  if (exclude.size)
    apply("Except " + [...exclude].join(", "), (c) => !exclude.has(c.city));
  text = text
    .replace(
      /\b(no|without|excluding|exclude|except) (?:any )?broken promises?\b/g,
      () => apply("No broken promises", (c) => !broken(c)),
    )
    .replace(
      /\b(?:with |having )?(?:(no|without) )?(?:an |any )?active promises?\b/g,
      (_, negative) =>
        apply(
          negative ? "No active promise" : "Active promise",
          (c) =>
            c.promises.some((p) => !["Kept", "Broken"].includes(p.status)) !==
            !!negative,
        ),
    )
    .replace(/\b(?:not on hold|not held|without (?:a )?holds?)\b/g, () =>
      apply("Not held", (c) => !c.hold && !c.contactHold),
    )
    .replace(/\bmissing (?:risk )?scores?\b/g, () =>
      apply("Missing score", (c) => c.score == null),
    )
    .replace(
      /\b(?:with |having )?(?:no|without) payments? (?:in |for )?(?:the )?(last month|(?:last )?\d+ days)\b/g,
      (_, period) => {
        const end = new Date(today),
          start = new Date(today);
        if (period === "last month") {
          end.setUTCDate(0);
          start.setTime(+end);
          start.setUTCDate(1);
        } else {
          const n = Number(period.match(/\d+/)[0]);
          if (n < 1 || n > 366) {
            error = "Choose a window of 1 to 366 days.";
            return " ";
          }
          start.setUTCDate(start.getUTCDate() - n + 1);
        }
        const from = start.toISOString().slice(0, 10),
          to = end.toISOString().slice(0, 10);
        for (
          let m = from.slice(0, 7);
          m <= to.slice(0, 7);
          m = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 1))
            .toISOString()
            .slice(0, 7)
        ) {
          if (
            rows.some(
              (c) =>
                !(
                  c.coverage?.includes(m) ||
                  (c.coverageThrough?.startsWith(m) && c.coverageThrough >= to)
                ) || c.payments.some((p) => p.date.startsWith(m) && !p.receipt),
            )
          )
            error = "Payment history is incomplete for this period.";
        }
        return apply(
          "No payments " + from + " to " + to,
          (c) =>
            !c.payments.some(
              (p) => p.date >= from && p.date <= to && p.amount > 0,
            ),
        );
      },
    )
    .replace(
      /\b(?:(outstanding(?: balance)?|dpd|arrears)\s*)?(over|above|more than|under|below|less than|at least|at most|>=|<=|>|<)\s*₹?\s*([\d,]+(?:\.\d+)?)\s*(crores?|lakhs?|dpd|days past due)?/g,
      (phrase, field, op, raw, unit, offset, source) => {
        // Leave staff caps to allocationRules, including numeric limits.
        if (
          !field &&
          !unit &&
          /^(more than|at most)$/.test(op) &&
          /\b(?:give|cap|limit) [a-z]+(?: [a-z]+)? (?:no )?$/.test(
            source.slice(0, offset),
          )
        )
          return phrase;
        const key = field?.startsWith("outstanding")
          ? "amount"
          : field === "arrears"
            ? "arrears"
            : "dpd";
        if (
          (!field && !["dpd", "days past due"].includes(unit)) ||
          (key === "dpd" && /₹|crore|lakh/.test(phrase)) ||
          rows.some((c) => c[key] == null)
        )
          error =
            "Choose a supported measure with complete values for this comparison.";
        const value =
          Number(raw.replaceAll(",", "")) *
          (unit?.startsWith("crore")
            ? 1e7
            : unit?.startsWith("lakh")
              ? 1e5
              : 1);
        return apply(phrase.trim(), (c) => {
          const v = c[key]!;
          return /^(under|below|less than|<)$/.test(op)
            ? v < value
            : /^(at most|<=)$/.test(op)
              ? v <= value
              : /^(at least|>=)$/.test(op)
                ? v >= value
                : v > value;
        });
      },
    );
  return {
    rows,
    follow,
    product,
    text: text.trim().replace(/\s+/g, " "),
    conditions,
    error,
    include,
    exclude,
  };
}

// A measure (e.g. broken promises by city) is not a filter on today's cases.
export function resolveScope(
  selection: ReturnType<typeof cohort>,
  action: boolean,
  comparison: boolean,
) {
  const { rows, text } = selection;
  if (action) {
    const exclusions = text.match(omission);
    const selected = exclusions ? readScope(rows, exclusions.join(" ")) : rows;
    return /\bnpa\b/.test(text) &&
      !/near npa|exclude npa|without npa|except npa|excluding npa/.test(text)
      ? selected.filter((c) => c.bucket === "NPA")
      : selected;
  }
  const filters = comparison
    ? text.replace(
        /broken promises?|broken.promise rate|(?:remove|exclude|excluding|include) npas?/g,
        "",
      )
    : text;
  return readScope(rows, filters);
}
