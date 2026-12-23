import { classify, today } from "./rules.mjs";
export const users = [
  ["Ananya Rao", "manager"],
  ["Rahul Patil", "field"],
  ["Sneha Joshi", "field"],
  ["Amit Shah", "field"],
  ["Meera Nair", "caller"],
  ["Vikram Singh", "caller"],
  ["Arjun Mehta", "executive"],
].map(([name, role], id) => ({ name, role, id, lender: "KAYA01" }));
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { intake } from "./intake.mjs";

const source = readFileSync(
  new URL("./demo-loans.csv", import.meta.url),
  "utf8",
);
const dateOf = (d) => d.toISOString().slice(0, 10);
const shift = (day, n) => dateOf(new Date(Date.parse(day) + n * 86400000));
const products = [
  "Personal loan",
  "Two-wheeler",
  "Business loan",
  "Consumer durable",
];

// The CSV is an outstanding snapshot, already net of posted receipts.
// Stable, loan-specific draws keep an unrelated edit from reshuffling the portfolio.
export function seed(asOf = today()) {
  const cases = intake(source, "KAYA01", []);
  const month = new Date(asOf.slice(0, 7) + "-01");
  const coverage = Array.from({ length: 13 }, (_, i) => {
    const d = new Date(month);
    d.setUTCMonth(d.getUTCMonth() - i);
    return dateOf(d).slice(0, 7);
  });
  const drawsFor = (c) => (key, limit) =>
    createHash("sha256")
      .update(c.id + ":" + key)
      .digest()
      .readUInt32BE() % limit;
  const paymentSize = (c, draw) =>
    Math.max(500, Math.round(c.amount / (8 + draw("term", 23)) / 50) * 50);
  for (const c of cases) {
    const n = Number(c.id.slice(3)) - 10482;
    const draw = drawsFor(c);
    const { route } = classify(c);
    const installment = paymentSize(c, draw);
    c.open = true;
    c.opened = shift(asOf, -30 * c.months);
    c.borrower = "BR-" + (7000 + (n % 31 === 1 ? n - 1 : n));
    c.product = products[draw("product", products.length)];
    c.arrears = Math.min(c.amount, installment * Math.ceil(c.dpd / 30));
    c.interest = Math.round(c.arrears * 0.08);
    c.fees = c.dpd > 30 ? 100 : 0;
    c.principal = c.arrears - c.interest - c.fees;
    if (draw("assigned", 4) !== 0)
      c.owner =
        route === "Field"
          ? 1 + draw("agent", 3)
          : route === "Call"
            ? 4 + draw("agent", 2)
            : null;
    if (n % 37 === 0) {
      c.hold = "Dispute";
      c.issue = {
        opened: shift(asOf, -draw("issue", Math.min(10, c.dpd))),
        owner: 0,
        status: "Open",
        reason: "Amount contested",
      };
    }
    c.coverage = coverage.slice(1);
    c.coverageThrough = asOf;
    const overdueSince = shift(asOf, -c.dpd);
    // Receipt cadence weakens after delinquency. Keep all dates in the loan lifetime.
    for (const m of coverage) {
      const date = m + "-" + String(1 + draw("date" + m, 28)).padStart(2, "0");
      if (date > asOf || date < shift(c.opened, 28)) continue;
      const late = date >= overdueSince;
      if (
        draw("posted" + m, 100) >=
        (late ? Math.max(8, 54 - Math.floor(c.dpd / 2)) : 85)
      )
        continue;
      const amount = late
        ? Math.round(installment * (0.1 + draw("partial" + m, 50) / 100))
        : installment;
      c.payments.push({ receipt: c.id + "-" + m, date, amount });
    }
  }
  const held = new Set(cases.filter((c) => c.hold).map((c) => c.borrower));
  for (const c of cases) {
    const blocked = held.has(c.borrower);
    const draw = drawsFor(c);
    const commitment = Math.min(c.arrears, paymentSize(c, draw));
    for (let i = 0; i < c.broken; i++) {
      const due = shift(asOf, -(9 + i * 14));
      c.promises.push({
        due,
        created: shift(due, -3),
        amount: commitment,
        paid: 0,
        accounted: true,
      });
    }
    c.escalated = c.broken >= 2;
    const active = !blocked && c.owner !== null && draw("promise", 3) === 0;
    if (active) {
      const due = shift(asOf, draw("due", 8));
      const paid = draw("part", 4) === 0 ? Math.floor(commitment / 3) : 0;
      if (paid)
        c.payments.push({ receipt: c.id + "-PTP", date: asOf, amount: paid });
      c.promises.unshift({ due, created: asOf, amount: commitment, paid });
    } else if (!blocked && c.payments.length && draw("kept", 4) === 0) {
      const p = c.payments[0];
      c.promises.unshift({
        due: p.date,
        created: shift(p.date, -2),
        amount: p.amount,
        paid: p.amount,
        accounted: true,
      });
    }
    // A lender-reported arrangement is distinct from a verbal commitment.
    c.agreement = !blocked && c.owner !== null && draw("agreement", 7) === 0;
    c.awaiting =
      !active && !blocked && c.owner !== null && draw("reply", 4) === 0;
    if (c.owner !== null && !blocked && (active || draw("follow", 2) === 0))
      c.task = {
        date: active
          ? shift(c.promises[0].due, 1)
          : shift(asOf, draw("day", 5) - 1),
        at: 10 + draw("hour", 7) + ":30",
        owner: c.owner,
        status: "Scheduled",
      };
  }
  return { schema: 4, asOf, cases, logs: [], plans: [] };
}
