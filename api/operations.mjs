import {
  actions,
  contact,
  ist,
  today,
  requireRule as check,
  promiseStatus,
} from "./rules.mjs";
import { users } from "./data.mjs";
export const policy = "IN-01.2026-12";
export const names = {
  allocate: "Allocation",
  visit: "Visit",
  call: "Call",
  link: "Payment link",
  promise: "Promise",
  note: "Case note",
  hold: "Collection hold",
  release: "Hold resolution",
  follow: "Follow-up",
  resolve: "Task completion",
  investigate: "Investigation",
  import: "Import",
  escalate: "Escalation",
  ack: "Alert acknowledgement",
  roles: "Role change",
};
export const roleActions = (db, u) => {
  const base = Object.hasOwn(actions, u.role) ? actions[u.role] : [];
  const role = db.access?.[u.lender]?.[u.id];
  return role ? role.allow.filter((k) => base.includes(k)) : base;
};
export function dayPlus(date, n) {
  return new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10);
}
export function related(c, cases) {
  return c.borrower
    ? cases.filter((d) => d.lender === c.lender && d.borrower === c.borrower)
    : [c];
}
export function contactState(c, group) {
  const all = group.flatMap((x) => x.events);
  const hold = group.find((x) => x.hold)?.hold;
  const events = all.filter((e) => ist(e.time).startsWith(today()));
  const calls = events.filter((e) => e.type === "call").length;
  const nudges = events.filter((e) => e.type === "link").length;
  const week = all.filter(
    (e) => e.type === "link" && e.time > Date.now() - 604800000,
  ).length;
  const blocked = {};
  for (const type of ["call", "link"]) {
    try {
      contact({ events: all, hold }, type);
      blocked[type] = null;
    } catch (e) {
      blocked[type] = e.message;
    }
  }
  return {
    blocked,
    calls,
    nudges,
    week,
    contactHold: hold || null,
    lastContact: Math.max(
      0,
      ...all
        .filter((e) => ["link", "call", "visit"].includes(e.type))
        .map((e) => e.time),
    ),
  };
}
// Legacy demo databases retain their original records and audit trail.
export function migrateDemo(db) {
  if (db.schema === 4 && db.asOf) {
    for (const c of db.cases)
      if (!c.coverageThrough && c.coverage?.includes(db.asOf.slice(0, 7))) {
        c.coverage = c.coverage.filter((m) => m !== db.asOf.slice(0, 7));
        c.coverageThrough = db.asOf;
      }
  }
  if (db.schema >= 3) return;
  const start = today();
  for (const c of db.cases) {
    const n = Number(c.id.slice(3)) - 10482;
    if (
      c.id !== "KL-" + (10482 + n) ||
      n < 0 ||
      n >= 248 ||
      !Number.isInteger(n) ||
      c.lender !== "KAYA01" ||
      !c.payments.length
    )
      continue;
    // These are fixtures exclusively for the original synthetic portfolio.
    c.open = true;
    c.agreement = n % 7 === 0;
    c.awaiting = n % 5 === 0;
    c.coverage = [];
    const month = new Date(start.slice(0, 7) + "-01");
    c.payments.forEach((p, i) => (p.receipt = c.id + "-" + i));
    for (let i = 1; i <= 12; i++) {
      month.setUTCMonth(month.getUTCMonth() - 1);
      const m = month.toISOString().slice(0, 7);
      c.coverage.push(m);
      const date = m + "-" + String(1 + (n % 27)).padStart(2, "0");
      if (
        date >= dayPlus(start, -59) ||
        date < (c.opened || dayPlus(start, -c.months * 30)) ||
        (n + i) % 4 === 0
      )
        continue;
      c.payments.push({
        receipt: c.id + "-M" + i,
        date,
        amount:
          100 *
          (45 +
            ((n * 13 + i) % 60) +
            [0, 21, 6, 13, 4, 9, 2, 1, 4, 5, 7, 3, 6][i]),
      });
    }
    if (db.schema === 2) continue;
    c.borrower = "BR-" + (7000 + (n % 31 === 1 ? n - 1 : n));
    c.product = [
      "Personal loan",
      "Two-wheeler",
      "Business loan",
      "Consumer durable",
    ][n % 4];
    c.opened = dayPlus(start, -c.months * 30);
    c.arrears = Math.min(
      c.amount,
      Math.round(c.amount * (0.11 + (n % 5) * 0.065)),
    );
    c.interest = Math.floor(c.arrears * 0.08);
    c.fees = 100;
    c.principal = c.arrears - c.interest - c.fees;
    if (c.hold)
      c.issue = {
        opened: dayPlus(start, -((n % 9) + 1)),
        owner: 0,
        status: "Open",
        reason: "Amount contested",
      };
    if (c.owner !== null && n % 3 === 0 && !c.hold)
      c.task = {
        date: dayPlus(start, (n % 4) - 1),
        at: 10 + (n % 7) + ":30",
        owner: c.owner,
        status: "Scheduled",
      };
    for (const p of c.promises) p.historical = true;
  }
  db.schema = 3;
}
export function values(c) {
  return {
    Owner: c.owner,
    Hold: c.hold,
    Version: c.version,
    Promises: c.promises.length,
    "Next follow-up":
      c.task?.status === "Scheduled" ? c.task.date + " " + c.task.at : null,
    "Review status": c.issue?.status ?? null,
    "Last outcome": c.outcome ?? null,
    "Link requests": c.events.filter((e) => e.type === "link").length,
  };
}
export function diff(before, after) {
  return Object.keys(after)
    .filter((k) => after[k] !== before[k])
    .map((k) => ({
      field: k,
      before: before[k] ?? null,
      after: after[k] ?? null,
    }));
}
export function audit(db, user, a, status, plan, extra = {}) {
  const time = Date.now();
  db.logs.unshift({
    id: a.id,
    uid: crypto.randomUUID(),
    lender: user.lender,
    actor: user.name,
    actorId: user.id,
    role: user.role,
    time,
    type: a.type,
    status,
    plan,
    policy,
    source: "Workspace",
    text: status + " " + (names[a.type] || "Operation"),
    ...extra,
  });
}
export function recordFailure(db, user, input, error) {
  const candidate = db.plans.find(
    (p) => p.id === input.id && p.by === user.id && p.lender === user.lender,
  );
  const batch = candidate?.id || crypto.randomUUID();
  const actions = candidate?.items || [input.items?.[0]];
  for (const a of actions) {
    const c = db.cases.find(
      (c) =>
        c.id === a?.id &&
        c.lender === user.lender &&
        (["manager", "executive"].includes(user.role) || user.id === c.owner),
    );
    const safe =
      typeof error.message === "string" &&
      !error.code &&
      error.message.length <= 100 &&
      !/undefined|null|Cannot read/.test(error.message);
    audit(
      db,
      user,
      {
        id: c?.id ?? null,
        type: Object.hasOwn(names, a?.type) ? a.type : "request",
      },
      "Blocked",
      batch,
      {
        reason:
          actions.length > 1
            ? "Batch blocked. No changes applied."
            : safe
              ? error.message
              : "Request rejected",
        stage: input.op === "approve" ? "Execution" : "Validation",
      },
    );
  }
}
export function tick(db, now = Date.now()) {
  for (const p of db.plans) {
    if (p.status !== "Pending" || now - p.created < 900000) continue;
    p.status = "Expired";
    for (const a of p.items)
      audit(
        db,
        { lender: p.lender, role: "system", name: "Kaya scheduler" },
        a,
        "Expired",
        p.id,
        { source: "Scheduler" },
      );
  }
  for (const c of db.cases) {
    if (c.open === false) continue;
    for (const p of c.promises) {
      if (
        p.historical ||
        p.accounted ||
        promiseStatus(p, ist(now).slice(0, 10), db.holidays?.[c.lender]) !==
          "Broken"
      )
        continue;
      p.accounted = true;
      c.version++;
      if (c.broken != null) c.broken++;
      c.recordedBreaks = (c.recordedBreaks || 0) + 1;
      const second = (c.broken ?? c.recordedBreaks) >= 2;
      if (second) c.escalated = true;
      audit(
        db,
        { lender: c.lender, role: "system", name: "Kaya scheduler" },
        { id: c.id, type: second ? "escalate" : "promise" },
        "Applied",
        crypto.randomUUID(),
        {
          source: "Scheduler",
          text: second ? "Repeat break escalated" : "Promise broken",
          reason: "Grace period ended " + p.due + " commitment",
        },
      );
    }
  }
}
export function apply(c, a, user) {
  const date = today();
  switch (a.type) {
    case "allocate":
      c.owner = a.owner;
      if (c.task) c.task.owner = a.owner;
      break;
    case "hold":
      c.hold = a.reason;
      c.issue = {
        status: "Open",
        reason: a.note || a.reason,
        opened: date,
        owner:
          users.find((u) => u.lender === c.lender && u.role === "manager")
            ?.id ?? null,
      };
      break;
    case "investigate":
      c.issue = { ...c.issue, status: "Investigating", owner: user.id };
      break;
    case "release":
      c.hold = null;
      c.issue = {
        ...c.issue,
        status: "Resolved",
        resolved: date,
        resolution: a.note,
      };
      break;
    case "promise":
      c.promises.unshift({
        due: a.date,
        amount: a.amount,
        paid: 0,
        created: date,
        by: user.name,
      });
      break;
    case "call":
    case "visit":
      c.outcome = a.result || a.note;
      if (c.task?.status === "Scheduled") c.task.status = "Completed";
      break;
    case "follow":
      c.task = { date: a.date, at: a.at, owner: c.owner, status: "Scheduled" };
      break;
    case "resolve":
      c.task.status = "Completed";
      break;
  }
  c.version++;
  c.events.push({
    type: a.type,
    time: Date.now(),
    date: a.date,
    result: a.result,
    by: user.id,
  });
}
export function designRole(db, user, input) {
  check(user.role === "executive" && roleActions(db, user).includes("roles"));
  const target = users.find(
    (u) => u.lender === user.lender && u.id === input.target,
  );
  check(target && target.id !== user.id && target.role !== "executive");
  const { label, allow } = input;
  check(
    typeof label === "string" &&
      /^[a-zA-Z0-9 -]{2,40}$/.test(label) &&
      Array.isArray(allow) &&
      new Set(allow).size === allow.length,
  );
  const current = roleActions(db, target);
  if (input.prior)
    check(
      JSON.stringify(input.prior) === JSON.stringify(current),
      "Permissions changed. Refresh first.",
    );
  check(
    allow.every(
      (a) =>
        actions[target.role].includes(a) &&
        (current.includes(a) || roleActions(db, user).includes(a)),
    ),
    "You cannot grant privileges you lack",
  );
  const access = (db.access ??= {});
  const team = (access[user.lender] ??= {});
  team[target.id] = { label, allow };
  audit(db, user, { id: null, type: "roles" }, "Applied", crypto.randomUUID(), {
    text: "Permissions updated for " + target.name,
    changes: [
      {
        field: "Permissions",
        before: current.join(", "),
        after: allow.join(", "),
      },
    ],
  });
  return "Access updated";
}
