import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { seed, users } from "../api/data.mjs";
import { intake, snapshot } from "../api/engine.mjs";
import { classify, today } from "../api/rules.mjs";
import { caseScope, channels, readScope } from "../src/domain.ts";
import { calculate } from "../src/calculator.ts";
import { arrears, metrics, series } from "../src/answers.ts";

const csv = readFileSync(
  new URL("../api/demo-loans.csv", import.meta.url),
  "utf8",
);
const db = seed();
const rows = snapshot(db, users[0]).cases;
test("CSV, opening dates, balances, assignments and promise evidence reconcile", () => {
  const base = intake(csv, users[0].lender, []);
  assert.deepEqual(db, seed(db.asOf));
  const receipts = new Set();
  assert.equal(base.length, rows.length);
  for (const [i, c] of rows.entries()) {
    const loan = base[i];
    assert.equal(c.id, loan.id);
    assert.equal(c.route, classify(loan).route);
    assert.equal(c.amount, loan.amount);
    assert.ok(Date.parse(c.opened) + c.dpd * 86400000 <= Date.parse(db.asOf));
    assert.equal(c.arrears, c.principal + c.interest + c.fees);
    assert.ok(c.arrears > 0 && c.arrears <= c.amount);
    if (c.owner !== null)
      assert.equal(
        users[c.owner].role,
        c.route === "Field" ? "field" : "caller",
      );
    if (c.contactHold) assert.equal(c.task, undefined);
    for (const p of c.payments) {
      assert.ok(p.date >= c.opened && p.date <= db.asOf && p.amount > 0);
      assert.ok(p.receipt && !receipts.has(p.receipt));
      receipts.add(p.receipt);
    }
    assert.equal(
      c.promises.filter((p) => p.status === "Broken").length,
      loan.broken,
    );
    assert.equal(c.escalated, loan.broken >= 2);
    for (const p of c.promises) {
      assert.ok(
        p.created >= c.opened && p.due >= p.created && p.paid <= p.amount,
      );
      if (p.paid)
        assert.ok(
          c.payments.some(
            (r) =>
              r.amount === p.paid && r.date >= p.created && r.date <= p.due,
          ),
        );
      if (!["Kept", "Broken"].includes(p.status))
        assert.ok(p.amount - p.paid <= c.arrears);
    }
  }
});
test("channel, city and status intersections reconcile with the same case IDs and ledger", () => {
  const month = series(rows, today(), 1)[0].month;
  const to = new Date(month + "-01");
  to.setUTCMonth(to.getUTCMonth() + 1, 0);
  const predicates = {
    All: () => true,
    "On hold": (c) => !!c.contactHold,
    "Near NPA": (c) => c.dpd >= 76 && c.dpd <= 90 && c.bucket !== "NPA",
    Unassigned: (c) =>
      !c.contactHold && c.owner === null && ["Field", "Call"].includes(c.route),
    Broken: (c) => c.promises.some((p) => p.status === "Broken"),
    "Due today": (c) =>
      c.promises.some((p) => p.due === today() && p.paid < p.amount),
  };
  for (const city of ["", ...new Set(rows.map((c) => c.city))])
    for (const channel of ["", ...channels])
      for (const [status, match] of Object.entries(predicates)) {
        const expected = rows.filter(
          (c) =>
            (!city || c.city === city) &&
            (!channel || c.route === channel) &&
            match(c),
        );
        const { matches } = caseScope(rows, { city, channel, status });
        assert.deepEqual(
          metrics(matches).open.map((c) => c.id),
          expected.map((c) => c.id),
        );
        assert.equal(
          arrears(matches),
          expected.reduce((n, c) => n + c.arrears, 0),
        );
        const amount = expected.length
          ? expected
              .flatMap((c) => c.payments)
              .filter((p) => p.date.startsWith(month))
              .reduce((n, p) => n + p.amount, 0)
          : null;
        assert.equal(series(matches, today(), 1)[0].amount, amount);
        const report = calculate(matches, {
          cities: [],
          from: month + "-01",
          to: to.toISOString().slice(0, 10),
          grain: "Weekly",
        });
        assert.equal(report.groups[0].total, amount);
      }
  assert.deepEqual(
    readScope(rows, "show field npa cases"),
    rows.filter((c) => c.route === "Field" && c.dpd > 90),
  );
  assert.deepEqual(
    readScope(rows, "show unassigned field cases near npa"),
    rows.filter(
      (c) =>
        c.route === "Field" &&
        predicates.Unassigned(c) &&
        predicates["Near NPA"](c),
    ),
  );
});
test("public sample stays in sync with its dated synthetic snapshot", () => {
  const sample = JSON.parse(
    readFileSync(new URL("../src/tour-data.json", import.meta.url), "utf8"),
  );
  const loans = snapshot(seed("2026-12-17"), users[0]).cases;
  const visit = loans.find((c) => c.id === sample.visit.id);
  assert.equal(visit.arrears, sample.visit.arrears);
  assert.equal(visit.city, sample.visit.city);
  assert.equal(
    sample.field.length,
    loans.filter((c) => c.route === "Field" && !c.contactHold && !c.owner)
      .length,
  );
  for (const { city, daily } of sample.cities) {
    const totals = new Map();
    for (const c of loans.filter((c) => c.city === city))
      for (const p of c.payments)
        if (p.date >= "2026-10-01" && p.date < "2026-12-01")
          totals.set(p.date, (totals.get(p.date) || 0) + p.amount);
    assert.deepEqual(daily, [...totals].sort());
  }
});
