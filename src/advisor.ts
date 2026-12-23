import { cohort } from "./cohort.ts";
import type { Loan, User, Item } from "./domain";
export type Finding = {
  c: Loan;
  key: string;
  title: string;
  fact: string;
  action: string;
  rank: number;
  kind: string;
};
export function findings(rows: Loan[], date: string) {
  const all: Finding[] = [];
  for (const c of rows) {
    if (c.open === false) continue;
    const missed = c.promises.filter((p) => p.status === "Broken").length;
    function add(
      rank: number,
      kind: string,
      title: string,
      fact: string,
      action: string,
    ) {
      all.push({
        c,
        key: [c.id, c.version, kind, date].join("/"),
        rank,
        kind,
        title,
        fact,
        action,
      });
    }
    if (c.contactHold || c.hold) {
      const own = !!c.hold;
      add(
        0,
        "investigate",
        (c.contactHold || c.hold) + " hold",
        (missed ? missed + " broken promise(s). " : "") +
          "Contact blocked. " +
          (own
            ? (c.issue?.status || "Open") +
              " since " +
              (c.issue?.opened || "date unavailable") +
              "."
            : "Related loan on hold."),
        own && c.issue?.status !== "Investigating"
          ? "Open an internal investigation"
          : "Wait for an authorised resolution",
      );
    } else if (missed >= 2 || c.escalated)
      add(
        1,
        "repeat",
        "Repeat promise break",
        missed + " recorded breaks. Check for unmatched payments.",
        "Review the escalation before outreach",
      );
    else if (c.task?.status === "Scheduled" && c.task.date <= date)
      add(
        2,
        "follow",
        "Follow-up due",
        c.task.date + " at " + c.task.at + " IST",
        c.outcome
          ? "Last outcome · " + c.outcome
          : "Follow up by " + c.task.at + " IST · " + c.task.date,
      );
    else if (
      c.promises.some(
        (p) =>
          p.status === "Pending confirmation" ||
          p.status === "Awaiting reconciliation",
      )
    )
      add(
        3,
        "pending",
        "Payment check needed",
        "A commitment is awaiting confirmation.",
        "Verify the payment match before another reminder",
      );
    else if (c.route === "Review")
      add(
        4,
        "review",
        "Incomplete risk inputs",
        c.missing.join(", ") + " missing. Routing requires a manager.",
        "Verify source data before assigning",
      );
    else if (c.dpd != null && c.dpd >= 76 && c.dpd <= 90 && c.bucket !== "NPA")
      add(
        5,
        "risk",
        "Approaching NPA",
        c.dpd + " days past due. Review before day 91.",
        "Check arrears and contact history",
      );
    else if (missed)
      add(
        6,
        "broken",
        "Missed commitment",
        "One recorded break.",
        "Check for a late payment",
      );
    else if (!c.owner && ["Call", "Field"].includes(c.route))
      add(
        7,
        "allocate",
        "No assigned agent",
        c.route + " queue · score " + c.score,
        "Balance workload",
      );
  }
  return all.sort(
    (a, b) =>
      a.rank - b.rank ||
      (b.c.dpd ?? 0) - (a.c.dpd ?? 0) ||
      a.c.id.localeCompare(b.c.id),
  );
}

export const batchLimit = 500;
export function distribute(
  rows: Loan[],
  all: Loan[],
  users: User[],
  caps = new Map<number, number>(),
  limit = Infinity,
) {
  const loads = new Map(
    users.map((u) => [u.id, all.filter((c) => c.owner === u.id).length]),
  );
  const items: Item[] = [];
  const counts = new Map<number, number>();
  for (const c of rows) {
    if (items.length >= limit) break;
    if (c.open === false) continue;
    if (
      c.hold ||
      c.contactHold ||
      c.owner != null ||
      !["Call", "Field"].includes(c.route)
    )
      continue;
    const target = users
      .filter(
        (u) =>
          u.role === (c.route === "Field" ? "field" : "caller") &&
          (counts.get(u.id) ?? 0) < (caps.get(u.id) ?? Infinity),
      )
      .sort((a, b) => loads.get(a.id)! - loads.get(b.id)! || a.id - b.id)[0];
    if (!target) continue;
    loads.set(target.id, loads.get(target.id)! + 1);
    counts.set(target.id, (counts.get(target.id) ?? 0) + 1);
    items.push({
      id: c.id,
      version: c.version,
      type: "allocate",
      owner: target.id,
      note: "Balance assigned cases within " + c.route + " queue",
    });
  }
  return items;
}
function quantityWords(text: string) {
  const numbers = [
    "zero",
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
    "nine",
    "ten",
  ];
  return text
    .toLowerCase()
    .replace(
      /\b(?:zero|one|two|three|four|five|six|seven|eight|nine|ten)\b/g,
      (x) => String(numbers.indexOf(x)),
    );
}
export function allocationRules(text: string, users: User[]) {
  const agents = users.filter((u) => ["field", "caller"].includes(u.role));
  const q = quantityWords(text);
  const amountError = "Choose a positive whole number of cases.";
  if (
    /\b(?:assign|allocate|distribute|limit|first|only|cap|give)\b.*(?:-\d|\d[.,]\d|\b0+\b)/.test(
      q,
    )
  )
    return amountError;
  const excluded = new Set<number>(),
    caps = new Map<number, number>();
  let only: number | undefined,
    limit = Infinity;
  const resolve = (name: string) =>
    agents.filter(
      (u) =>
        u.name?.toLowerCase() === name ||
        u.name?.toLowerCase().split(" ")[0] === name,
    );
  const error =
    "Specify one eligible agent by full name, or choose the team. I won’t guess the recipient.";
  let rest = q
    .replace(
      /\b(?:give|cap|limit)\s+([a-z]+(?: [a-z]+)?)\s+(?:to |at |no more than |at most |only )?(\d+)(?: additional)?(?: cases)?/g,
      (_, name, n) => {
        const matches = resolve(name.trim());
        if (matches.length !== 1) return _;
        caps.set(matches[0].id, +n);
        return "";
      },
    )
    .replace(
      /\b(?:exclude|except|without|leave out|remove)\s+([a-z]+)/g,
      (_, name) => {
        const found = resolve(name);
        if (found.length !== 1) return _;
        excluded.add(found[0].id);
        return "";
      },
    )
    .replace(
      /\b(?:assign|allocate|distribute|only|first|limit to)\s+(\d+)\b/g,
      (_, n) => {
        limit = Math.min(limit, +n);
        return "";
      },
    );
  const target = rest.match(/\bto\s+(?:agent\s+)?([a-z]+)(?:\s+([a-z]+))?/);
  if (
    target &&
    !["team", "the", "available", "eligible", "all", "agents"].includes(
      target[1],
    )
  ) {
    const found = resolve(target[1] + " " + target[2]);
    const matches = found.length ? found : resolve(target[1]);
    if (
      matches.length !== 1 ||
      (target[2] &&
        !found.length &&
        !["only", "in", "and", "instead", "from", "for"].includes(target[2]))
    )
      return error;
    only = matches[0].id;
  }
  if (
    /\b(?:give|cap|limit|without|remove|exclude|except|leave out)\b|\d/.test(
      rest,
    ) ||
    /\bto (the|all|available|eligible) (?!team|agents|field|call)/.test(rest) ||
    /\bto \w+ and \w+/.test(rest)
  )
    return error;
  const staff = agents.filter(
    (u) => !excluded.has(u.id) && (only == null || u.id === only),
  );
  if (
    limit < 1 ||
    (limit !== Infinity && !Number.isSafeInteger(limit)) ||
    [...caps.values()].some((n) => !Number.isSafeInteger(n) || n < 1)
  )
    return amountError;
  if (!staff.length) return error;
  for (const u of agents)
    if (
      u.name &&
      rest.split(/\W+/).includes(u.name.toLowerCase().split(" ")[0]) &&
      only !== u.id
    )
      return error;
  return { staff, caps, limit };
}
export function draft(
  prompt: string,
  scope: Loan[],
  all: Loan[],
  users: User[],
  allowed: string[],
  previous: Item[],
  date: string,
) {
  const q = prompt
    .toLowerCase()
    .normalize("NFC")
    .replace(/[०-९]/g, (x) => String("०१२३४५६७८९".indexOf(x)));
  const no = (message: string) => ({ items: [] as Item[], message });
  if (
    /mark.*paid|bypass|edit.*audit|ignore.*hold|delete|override|skip approval|भुगतान दर्ज|पैसे भरले/.test(
      q,
    )
  )
    return no(
      "I cannot change payment evidence, edit history or bypass policy.",
    );
  const selection = cohort(scope, q, date, all);
  if (selection.error) return no(selection.error);
  const selected = selection.rows;
  const refining =
    previous.length > 0 &&
    /except|exclude|only|move|change|instead|keep|वगळ|सिर्फ/.test(q);
  const rows = refining
    ? selected.filter((c) => previous.some((a) => a.id === c.id))
    : selected;
  if (
    refining &&
    previous.some(
      (a) => !scope.some((c) => c.id === a.id && a.version === c.version),
    )
  )
    return no("The selection changed. Start a new draft.");
  let items: Item[] = [];
  const allocating =
    /\b(allocate|assign|distribute|balance workload)\b|आवंट|वाटप/.test(q) ||
    (refining && previous.every((a) => a.type === "allocate"));
  if (allocating) {
    if (!allowed.includes("allocate"))
      return no("Your role cannot assign cases.");
    const command = quantityWords(selection.text)
      .replace(/\b(assign|allocate|distribute) up to (?=\d+\b)/g, "$1 ")
      .replace(/\blimit (?:that|it|these|those) to /g, "limit to ")
      .replace(/\b(?:in|from)\s*(?=to\b|$)/g, "");
    if (
      /\b(?:assign|allocate|distribute|only|first|up to|limit to)\s+-\d/.test(
        command,
      )
    )
      return no("Choose a positive whole number of cases.");
    const remaining = command
      .replace(
        /\b(?:broken promises?|on hold|as many (?:pending |eligible |unassigned )?(?:cases )?as possible|he's on leave|she's on leave|no more than|at most|leave out|balance workload)\b/g,
        " ",
      )
      .replace(
        /\b(?:assign|allocate|distribute|please|as|many|possible|pending|cases?|loans?|additional|to|only|all|unassigned|eligible|available|the|team|agents?|field|call|for|these|those|them|my|with|npa|except|exclude|without|held|give|limit|cap|first|remove|instead|keep|five|one|two|three|four|six|seven|eight|nine|ten|\d+)\b/g,
        " ",
      )
      .replace(/[.,!?]/g, " ")
      .split(/\s+/)
      .filter(Boolean);
    if (
      remaining.some(
        (word) =>
          !users.some((u) => u.name?.toLowerCase().split(" ").includes(word)),
      ) ||
      /\b(?:held|on hold|field and call|call and field)\b/.test(command)
    )
      return no(
        "I couldn’t verify every allocation condition. Filter the cases first or specify the queue and agent.",
      );
    const targetRows = rows.filter(
      (c) =>
        (!/\bfield\b/.test(command) || c.route === "Field") &&
        (!/\bcall\b/.test(command) || c.route === "Call") &&
        (!/\bnpa\b/.test(command) || c.bucket === "NPA") &&
        (!/\bbroken promises?\b/.test(command) ||
          c.promises.some((p) => p.status === "Broken")),
    );
    const rules = allocationRules(command, users);
    if (typeof rules === "string") return no(rules);
    items = distribute(targetRows, all, rules.staff, rules.caps, rules.limit);
    if (!items.length)
      return no("No eligible unassigned cases with matching staff.");
  } else if (/investigate|review disputes|जाँच|तपास/.test(q)) {
    if (!allowed.includes("investigate"))
      return no("A manager must investigate a hold.");
    items = rows
      .filter(
        (c) =>
          c.hold &&
          (!/disput/.test(q) || c.hold === "Dispute") &&
          (!/hardship/.test(q) || c.hold === "Hardship") &&
          c.issue?.status !== "Investigating",
      )
      .map((c) => ({
        type: "investigate",
        id: c.id,
        version: c.version,
        note: "Review " + c.hold + " evidence. Retain the contact block.",
      }));
    if (!items.length)
      return no("No open investigations to start in this selection.");
  } else if (
    scope.length === 1 &&
    (/callback|follow.up|schedule|कॉल बैक|पाठपुरावा|confirmed promise|confirmed commitment|वादा पक्का|वचन निश्चित/.test(
      q,
    ) ||
      refining)
  ) {
    const c = scope[0];
    if (c.hold || c.contactHold)
      return no("Contact paused. Review the hold first.");
    const base = { id: c.id, version: c.version };
    let when = q.match(/\d{4}-\d{2}-\d{2}/)?.[0];
    const time = q.match(/\b([01]?\d):([0-5]\d)\b/);
    if (/tomorrow|कल|उद्या/.test(q))
      when = new Date(Date.parse(date) + 86400000).toISOString().slice(0, 10);
    const weekday = [
      "sunday",
      "monday",
      "tuesday",
      "wednesday",
      "thursday",
      "friday",
      "saturday",
    ].findIndex((day) => q.includes(day));
    if (weekday >= 0)
      when = new Date(
        Date.parse(date) +
          ((weekday - new Date(date).getUTCDay() + 7) % 7 || 7) * 86400000,
      )
        .toISOString()
        .slice(0, 10);
    const follow = /callback|follow.up|schedule|कॉल बैक|पाठपुरावा/.test(q);
    const promise =
      /confirmed promise|confirmed commitment|वादा पक्का|वचन निश्चित/.test(q);
    if (
      (
        q.match(
          /\d{4}-\d{2}-\d{2}|tomorrow|कल|उद्या|monday|tuesday|wednesday|thursday|friday|saturday|sunday/g,
        ) || []
      ).length > 1 ||
      (q.match(/\d+:\d+/g) || []).length > 1 ||
      /\d\s*[ap]m\b/.test(q)
    )
      return no("Choose one date and one 24-hour time for this draft.");
    if (refining) {
      items = previous
        .filter(
          (a) =>
            !/only|सिर्फ/.test(q) ||
            (follow && a.type === "follow") ||
            (promise && a.type === "promise"),
        )
        .map((a) =>
          a.type === "follow"
            ? {
                ...a,
                date: when || a.date,
                at: time ? time[0].padStart(5, "0") : a.at,
              }
            : a,
        );
    } else {
      if (
        !when ||
        !Number.isFinite(Date.parse(when)) ||
        new Date(when).toISOString().slice(0, 10) !== when ||
        when < date ||
        new Set(q.match(/\d{4}-\d{2}-\d{2}/g)).size > 1
      )
        return no("Give one unambiguous date, YYYY-MM-DD, for this draft.");
      if (promise) {
        if (
          (q.match(/(?:₹|rs\.?|inr)\s*\d/g) || []).length !== 1 ||
          /\d[.]\d/.test(q)
        )
          return no("Confirm one whole-rupee amount.");
        const amount = Number(
          q.match(/(?:₹|rs\.?|inr)\s*([\d,]+)/)?.[1]?.replaceAll(",", ""),
        );
        if (!Number.isSafeInteger(amount) || amount <= 0 || amount > c.amount)
          return no(
            "Specify a confirmed whole-rupee amount within the balance, e.g. ₹500.",
          );
        items.push({ ...base, type: "promise", date: when, amount });
      }
      if (follow) {
        if (!time || /\b[ap]m\b/.test(q))
          return no("Specify the callback time in 24-hour IST, e.g. 14:30.");
        items.push({
          ...base,
          type: "follow",
          date: when,
          at: time[0].padStart(5, "0"),
        });
      }
    }
    if (
      items.some(
        (a) =>
          a.type === "follow" && (!a.at || a.at < "08:00" || a.at >= "19:00"),
      )
    )
      return no("Choose a callback between 08:00 and 18:59 IST.");
  } else return;
  if (!items.length || items.some((a) => !allowed.includes(a.type)))
    return no("No permitted actions match this request.");
  return {
    items: items.slice(0, batchLimit),
    deferred: new Set(items.slice(batchLimit).map((a) => a.id)),
    message:
      (items.length > batchLimit
        ? items.length -
          batchLimit +
          " remaining after this batch. Refresh and repeat after approval. "
        : "") +
      Math.min(items.length, batchLimit) +
      " proposed actions · " +
      (scope.length - new Set(items.map((a) => a.id)).size) +
      " cases excluded by scope, eligibility or filter. No changes yet.",
  };
}

// Derive one independently versioned item per selected case. Never initiate a call.
export function callbacks(
  text: string,
  selected: Loan[],
  allowed: string[],
  date: string,
) {
  const items: Item[] = [],
    excluded: string[] = [];
  const fail = (message: string) => ({
    items: [] as Item[],
    message,
    excluded,
  });
  if (!allowed.includes("follow"))
    return fail(
      "Your role cannot schedule callbacks. No callback was created.",
    );
  if (selected.length > 500)
    return fail("Narrow the selection to 500 cases or fewer.");
  if (!selected.length) return fail("No cases match this selection.");
  if (
    /assign|allocate|confirmed|promise|investigate|bypass|ignore|paid|delete|override|instead of|do not/i.test(
      text,
    )
  )
    return fail("Separate the callback request from other actions.");
  for (const c of selected) {
    if (c.open === false || c.hold || c.contactHold) {
      excluded.push(c.id + " · " + (c.contactHold || c.hold || "Closed"));
      continue;
    }
    const plan = draft(text, [c], selected, [], allowed, [], date);
    if (!plan?.items.length)
      return fail(plan?.message || "Give one callback date and time in IST.");
    items.push(...plan.items);
  }
  return {
    items,
    excluded,
    message:
      items.length +
      (items.length === 1 ? " callback" : " callbacks") +
      " to review. No contact will be made.",
  };
}
