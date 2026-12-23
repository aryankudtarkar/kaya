import {
  roleActions,
  related,
  contactState,
  apply,
  audit,
  values,
  diff,
  designRole,
  policy,
} from "./operations.mjs";
import { grace, ist } from "./rules.mjs";
import { parse } from "csv-parse/sync";
import { users } from "./data.mjs";
import {
  actions,
  classify,
  visible,
  contact,
  requireRule as check,
  today,
  promiseStatus,
} from "./rules.mjs";
import { keys, intake } from "./intake.mjs";
export { intake };
export function snapshot(db, user) {
  check(!db.revoked?.[user.lender]?.includes(user.id), "Membership inactive");
  const privileged = ["manager", "executive"].includes(user.role);
  const groups = new Map();
  for (const c of db.cases)
    if (c.lender === user.lender && c.borrower) {
      if (!groups.has(c.borrower)) groups.set(c.borrower, []);
      groups.get(c.borrower).push(c);
    }
  const cases = db.cases
    .filter((c) => visible(user, c))
    .map((c) => ({
      id: c.id,
      city: c.city,
      amount: c.amount,
      dpd: c.dpd,
      version: c.version,
      owner: c.owner,
      hold: c.hold,
      open: c.open,
      agreement: c.agreement,
      awaiting: c.awaiting,
      coverage: c.coverage,
      coverageThrough: c.coverageThrough,
      payments: c.payments,
      ...classify(c),
      ...(!privileged ? { contributions: undefined } : {}),
      ...contactState(c, groups.get(c.borrower) || [c]),
      borrower: c.borrower,
      product: c.product,
      opened: c.opened,
      arrears: c.arrears,
      principal: c.principal,
      interest: c.interest,
      fees: c.fees,
      issue: c.issue,
      task: c.task,
      outcome: c.outcome,
      escalated: c.escalated,
      acknowledged: db.acks?.[user.id]?.[c.id] === c.version + "-" + today(),
      events: c.events,
      promises: c.promises.map((p) => ({
        ...p,
        status: promiseStatus(p, today(), db.holidays?.[c.lender]),
        grace: grace(p, db.holidays?.[c.lender]),
      })),
    }));
  const ids = new Set(cases.map((c) => c.id));
  return {
    user: { ...user, alias: db.access?.[user.lender]?.[user.id]?.label },
    policy,
    users: users
      .filter(
        (u) =>
          !db.revoked?.[user.lender]?.includes(u.id) &&
          u.lender === user.lender &&
          (["manager", "executive"].includes(user.role) || u.id === user.id),
      )
      .map((u) => ({
        ...u,
        alias: db.access?.[u.lender]?.[u.id]?.label,
        allow: user.role === "executive" ? roleActions(db, u) : undefined,
      })),
    cases,
    allowed: roleActions(db, user),
    logs: db.logs.filter(
      (l) =>
        l.lender === user.lender && (ids.has(l.id) || (!l.id && privileged)),
    ),
    plans: db.plans.filter(
      (p) =>
        p.by === user.id &&
        p.lender === user.lender &&
        p.items.every((a) => ids.has(a.id)),
    ),
  };
}
const fields = {
  allocate: ["owner"],
  visit: ["result", "date"],
  hold: ["reason"],
  release: [],
  call: ["result"],
  follow: ["date", "at"],
  resolve: [],
  investigate: [],
  link: [],
  promise: ["amount", "date"],
  note: [],
};
function validate(c, a, user, db, group) {
  check(
    Object.hasOwn(fields, a.type) &&
      Object.keys(a).every((key) =>
        ["id", "type", "version", "note", ...fields[a.type]].includes(key),
      ),
    "Unexpected action field",
  );
  check(c && visible(user, c) && roleActions(db, user).includes(a.type));
  for (const key of ["note", "result", "reason", "date", "at"])
    check(
      a[key] === undefined ||
        (typeof a[key] === "string" && a[key].length <= 500),
      "Invalid action text",
    );
  check(c.open !== false, "Case closed");
  check(c.version === a.version, "Case changed. Refresh and preview again.");
  if (a.type === "allocate") {
    check(!group.some((d) => d.hold), "Cannot allocate a held case");
    const target = users.find((u) => u.id === a.owner);
    check(
      target?.lender === user.lender &&
        !db.revoked?.[user.lender]?.includes(target.id) &&
        ["field", "caller"].includes(target.role) &&
        c.owner !== a.owner,
      "Select a different agent",
    );
    const route = classify(c).route;
    check(
      (route === "Field" && target.role === "field") ||
        (route === "Call" && target.role === "caller") ||
        a.note?.trim(),
      "Give a reason for the routing override",
    );
  }
  if (a.type === "investigate")
    check(c.hold && a.note?.trim(), "Add an investigation note");
  if (a.type === "follow")
    check(
      validDate(a.date) &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(a.at) &&
        a.date + "T" + a.at > ist().slice(0, 16) &&
        a.at >= "08:00" &&
        a.at < "19:00" &&
        !group.some((d) => d.hold),
      "Choose a future time within contact hours on a case without holds",
    );
  if (a.type === "resolve")
    check(c.task?.status === "Scheduled", "No pending task");
  if (a.type === "release")
    check(c.hold && a.note?.trim(), "A resolution note is required");
  if (a.type === "hold")
    check(
      !c.hold && ["Dispute", "Hardship"].includes(a.reason),
      "Check hold status",
    );
  if (a.type === "promise") {
    check(!group.some((d) => d.hold), "Cannot add a promise during a hold");
    const reserved = c.promises
      .filter(
        (p) =>
          !["Kept", "Broken"].includes(
            promiseStatus(p, today(), db.holidays?.[c.lender]),
          ),
      )
      .reduce((sum, p) => sum + p.amount - p.paid, 0);
    check(
      a.amount <= c.amount - reserved,
      "Active promises would exceed the outstanding balance",
    );
    check(
      Number.isInteger(a.amount) &&
        a.amount > 0 &&
        a.amount <= c.amount &&
        validDate(a.date) &&
        a.date >= today(),
      "Check amount and due date",
    );
  }
  if (a.type === "visit")
    check(
      validDate(a.date) && a.date <= today() && a.result?.trim(),
      "Provide visit date and outcome",
    );
  if (a.type === "note" || a.type === "call")
    check(a.note?.trim(), "Enter notes");
  if (["call", "link"].includes(a.type))
    contact(
      {
        hold: group.find((d) => d.hold)?.hold,
        events: group.flatMap((d) => d.events),
      },
      a.type,
    );
}
const validDate = (d) =>
  /^\d{4}-\d\d-\d\d$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  new Date(d).toISOString().startsWith(d);
function autoPlan(cases, user, input, db) {
  const forbidden = new Set(
    cases.filter((c) => c.hold && c.borrower).map((c) => c.borrower),
  );
  const ids = input.ids ? new Set(input.ids) : null;
  check(actions[user.role]?.includes("allocate"));
  const targets = users.filter(
    (u) =>
      !db.revoked?.[user.lender]?.includes(u.id) &&
      u.lender === user.lender &&
      ["field", "caller"].includes(u.role),
  );
  const loads = Object.fromEntries(
    targets.map((u) => [u.id, cases.filter((c) => c.owner === u.id).length]),
  );
  const items = [];
  for (const c of cases
    .filter(
      (c) =>
        c.open !== false &&
        c.owner === null &&
        !c.hold &&
        (!input.city || c.city === input.city) &&
        (!ids || ids.has(c.id)) &&
        !forbidden.has(c.borrower),
    )
    .sort((a, b) => classify(b).score - classify(a).score)) {
    const route = classify(c).route;
    if (
      !["Field", "Call"].includes(route) ||
      (input.route && route !== input.route)
    )
      continue;
    const owner = targets
      .filter((u) => u.role === (route === "Field" ? "field" : "caller"))
      .sort((a, b) => loads[a.id] - loads[b.id])[0].id;
    loads[owner]++;
    items.push({ type: "allocate", owner, id: c.id, version: c.version });
  }
  return items;
}
export function run(db, user, input) {
  const { op } = input;
  check(Object.hasOwn(actions, user.role));
  const suspended = db.revoked?.[user.lender] ?? [];
  check(!suspended.includes(user.id), "Membership inactive");
  if (op === "roles") {
    check(!suspended.includes(input.target));
    return designRole(db, user, input);
  }
  if (["correct", "revoke", "invite", "restore"].includes(op)) {
    const reason = typeof input.reason === "string" ? input.reason.trim() : "";
    check(reason.length >= 3 && reason.length <= 250, "Give a reason");
    const batch = input.requestId || crypto.randomUUID();
    if (op === "correct") {
      check(roleActions(db, user).includes("import"));
      const c = db.cases.find(
        (x) => x.lender === user.lender && x.id === input.id,
      );
      const city = typeof input.city === "string" ? input.city.trim() : "";
      check(
        c &&
          c.version === input.version &&
          city !== c.city &&
          /^[A-Za-z][A-Za-z ]{1,39}$/.test(city),
        "Invalid or stale city correction",
      );
      const before = c.city;
      c.city = city;
      c.version++;
      audit(db, user, { type: op, id: c.id }, "Applied", batch, {
        text: "City corrected",
        reason,
        changes: [{ field: "City", before, after: city }],
      });
      return "City corrected";
    }
    check(user.role === "executive" && roleActions(db, user).includes("roles"));
    const member = users.find(
      (u) =>
        u.lender === user.lender &&
        u.id === input.target &&
        u.role !== "executive" &&
        !suspended.includes(u.id),
    );
    if (op === "invite")
      check(
        typeof input.reference === "string" &&
          /^[a-zA-Z0-9_-]{3,64}$/.test(input.reference) &&
          ["manager", "caller", "field"].includes(input.base),
        "Invalid invitation",
      );
    else check(member);
    if (op === "revoke") {
      db.revoked ??= {};
      db.revoked[user.lender] = [...suspended, member.id];
    } else
      (db.accessRequests ??= []).push({
        lender: user.lender,
        author: user.id,
        batch,
        op,
        reference: op === "invite" ? input.reference : member.id,
        role: member?.role ?? input.base,
      });
    const text =
      op === "revoke"
        ? "Revoked membership " + member.name
        : op === "invite"
          ? "Invitation requested"
          : "Restoration requested for " + member.name;
    audit(db, user, { type: "roles", id: null }, "Applied", batch, {
      text,
      reason,
      source: "Administration",
    });
    return text;
  }
  if (op === "ack") {
    const c = db.cases.find((c) => visible(user, c) && c.id === input.id);
    check(c && roleActions(db, user).includes("ack"));
    db.acks ??= {};
    db.acks[user.id] ??= {};
    db.acks[user.id][c.id] = c.version + "-" + today();
    audit(db, user, { type: "ack", id: c.id }, "Applied", crypto.randomUUID());
    return "Acknowledged for today";
  }
  if (op === "inspect") {
    check(roleActions(db, user).includes("import"));
    const [head, ...records] = parse(input.csv, {
      trim: true,
      bom: true,
      skip_empty_lines: true,
    });
    check(head.join() === keys.join() && records.length <= 10000);
    const ids = new Set(
      db.cases.filter((c) => c.lender === user.lender).map((c) => c.id),
    );
    const summary = { Call: 0, Digital: 0, Field: 0, Review: 0, Missing: 0 },
      errors = [];
    records.forEach((r, i) => {
      if (ids.has(r[0])) {
        errors.push("Row " + (i + 2) + " · Duplicate loan");
        return;
      }
      try {
        const [c] = intake(
          keys.join() +
            "\n" +
            r.map((v) => '"' + v.replaceAll('"', '""') + '"').join(),
          user.lender,
          [],
        );
        ids.add(c.id);
        const score = classify(c);
        summary[score.route]++;
        if (score.missing.length) summary.Missing++;
      } catch {
        errors.push("Row " + (i + 2) + " · Invalid loan data");
      }
    });
    return JSON.stringify({ summary, errors });
  }
  if (op === "import") {
    check(
      typeof input.csv === "string" && input.csv.length <= 1500000,
      "CSV is too large or missing",
    );
    check(roleActions(db, user).includes("import"));
    const rows = intake(input.csv, user.lender, db.cases);
    check(rows.length <= 10000, "Maximum 10,000 loans per import");
    db.cases.unshift(...rows);
    const batch = crypto.randomUUID();
    for (const c of rows)
      audit(db, user, { id: c.id, type: "import" }, "Applied", batch, {
        source: "CSV",
        text: "Imported case",
        city: c.city,
      });
    return rows.length + " cases imported";
  }
  const cases = db.cases.filter((c) => visible(user, c));
  const lookup = new Map(cases.map((c) => [c.id, c]));
  function simulate(items) {
    const copies = new Map(),
      originals = new Map(),
      transitions = [];
    const links = new Map();
    for (const c of db.cases)
      if (c.lender === user.lender && c.borrower) {
        if (!links.has(c.borrower)) links.set(c.borrower, []);
        links.get(c.borrower).push(c);
      }
    for (const a of items) {
      const original = lookup.get(a.id);
      check(
        original && a.version === original.version,
        "Case changed. Refresh and preview again.",
      );
      const c = copies.get(a.id) || structuredClone(original);
      copies.set(a.id, c);
      originals.set(a.id, original);
      const group = (links.get(c.borrower) || [original]).map(
        (d) => copies.get(d.id) || d,
      );
      validate(c, { ...a, version: c.version }, user, db, group);
      const before = values(c);
      apply(c, a, user);
      transitions.push({
        changes: diff(before, values(c)),
        city: c.city,
        reason: a.note || a.reason || a.result || "",
        date: a.date,
        amount: a.amount,
        at: a.at,
        result: a.result,
      });
    }
    return { copies, originals, transitions };
  }
  if (op === "preview") {
    const items = input.auto ? autoPlan(cases, user, input, db) : input.items;
    check(
      Array.isArray(items) &&
        items.length &&
        items.length <= 10000 &&
        new Set(items.map((a) => JSON.stringify([a.id, a.type]))).size ===
          items.length,
      "Select eligible cases, once per action type",
    );
    const { transitions } = simulate(items);
    const source = input.auto
      ? "Kaya rules"
      : input.replaces
        ? "Revised plan"
        : input.origin === "ask"
          ? "Ask Kaya"
          : "Workspace";
    if (input.replaces) {
      const original = db.plans.find(
        (p) =>
          p.id === input.replaces &&
          p.by === user.id &&
          p.lender === user.lender &&
          p.status === "Pending",
      );
      check(
        original && original.items.every((a) => lookup.has(a.id)),
        "Cannot revise this proposal",
      );
      original.status = "Superseded";
      for (const a of original.items)
        audit(db, user, a, "Superseded", original.id, {
          text: "Superseded " + a.type,
          source,
        });
    }
    const id = crypto.randomUUID();
    db.plans.unshift({
      id,
      by: user.id,
      lender: user.lender,
      items,
      source,
      policy,
      replaces: input.replaces,
      transitions,
      status: "Pending",
      created: Date.now(),
    });
    items.forEach((a, i) =>
      audit(db, user, a, "Proposed", id, {
        ...transitions[i],
        source,
        replaces: input.replaces,
      }),
    );
    return id;
  }
  check(op === "approve" || op === "reject");
  const plan = db.plans.find(
    (p) =>
      p.id === input.id &&
      p.by === user.id &&
      p.lender === user.lender &&
      p.status === "Pending",
  );
  check(plan, "Proposal unavailable or already reviewed");
  check(plan.items.every((a) => lookup.has(a.id)));
  if (op === "reject") {
    check(
      input.reason === undefined ||
        (typeof input.reason === "string" && input.reason.length <= 500),
    );
    plan.status = "Rejected";
    plan.reason = input.reason;
    for (const a of plan.items)
      audit(db, user, a, "Rejected", plan.id, {
        source: plan.source,
        reason: input.reason || "",
        city: lookup.get(a.id).city,
      });
    return "Proposal rejected";
  }
  check(
    Date.now() - plan.created < 15 * 60000,
    "Preview expired. Reject it and create a fresh preview.",
  );
  check(
    !plan.policy || plan.policy === policy,
    "Policy changed. Preview again.",
  );
  const { copies, originals, transitions } = simulate(plan.items);
  for (const [id, c] of copies) {
    for (const e of c.events.slice(originals.get(id).events.length))
      e.plan = plan.id;
    Object.assign(originals.get(id), c);
  }
  plan.items.forEach((a, i) =>
    audit(db, user, a, "Applied", plan.id, {
      ...transitions[i],
      source: plan.source,
      sequence: i + 1,
    }),
  );
  plan.status = "Approved";
  for (const item of plan.items.filter((i) => i.type === "link")) {
    (db.outbox ??= []).push({
      id: crypto.randomUUID(),
      plan: plan.id,
      lender: user.lender,
      loan: item.id,
      actor: user.id,
      version: copies.get(item.id).version,
      status: "Queued",
      created: Date.now(),
    });
  }
  return (
    plan.items.length +
    (plan.items.length === 1 ? " action approved" : " actions approved")
  );
}
