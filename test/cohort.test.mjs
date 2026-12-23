import { test } from "node:test";
import assert from "node:assert/strict";
import { cohort } from "../src/cohort.ts";
import { alertsFor, ready } from "../src/domain.ts";
import { seed, users } from "../api/data.mjs";
import { snapshot } from "../api/engine.mjs";
import { applyVerifiedPayment } from "../api/payment-test.mjs";
import { tick } from "../api/operations.mjs";
const date = "2026-12-18";
test("filter reads and allocations use the same exact loans", () => {
  const rows = snapshot(seed(date), users[0]).cases;
  for (const [q, predicate] of [
    [
      "no broken promises",
      (c) => !c.promises.some((p) => p.status === "Broken"),
    ],
    [
      "except Bengaluru and Pune",
      (c) => !["Bengaluru", "Pune"].includes(c.city),
    ],
    [
      "excluding Pune, Bengaluru",
      (c) => !["Bengaluru", "Pune"].includes(c.city),
    ],
    ["over 90 dpd", (c) => c.dpd > 90],
    ["outstanding over ₹1 crore", (c) => c.amount > 10000000],
    [
      "no payments last month",
      (c) => !c.payments.some((p) => p.date.startsWith("2026-11")),
    ],
    [
      "no payment in 30 days",
      (c) => !c.payments.some((p) => p.date >= "2026-11-19"),
    ],
    [
      "with an active promise",
      (c) => c.promises.some((p) => !["Kept", "Broken"].includes(p.status)),
    ],
  ]) {
    const result = cohort(rows, q.toLowerCase(), date);
    assert.equal(result.error, "", q);
    for (const list of [rows, rows.filter(ready)])
      assert.deepEqual(
        result.rows.filter((c) => list.includes(c)).map((c) => c.id),
        list.filter(predicate).map((c) => c.id),
        q,
      );
  }
  assert.ok(cohort(rows, "in pune except chennai", date).error);
  assert.ok(
    cohort([{ ...rows[0], coverage: null }], "no payments last month", date)
      .error,
  );
});
test("cleared arrears suppress collection alerts without losing receipts", () => {
  const db = seed(date),
    c = db.cases.find((c) => c.id === "KL-10493");
  db.links = [
    {
      id: "t",
      ref: "r",
      amount: c.arrears * 100,
      loan: c.id,
      lender: c.lender,
    },
  ];
  applyVerifiedPayment(db, {
    link: "t",
    ref: "r",
    paise: c.arrears * 100,
    payment: "test",
  });
  const rows = snapshot(db, users[0]).cases;
  assert.equal(rows.filter((c) => c.open).length, 247);
  assert.deepEqual(alertsFor(rows.find((x) => x.id === c.id)), []);
  assert.equal(c.payments.at(-1).receipt, "test");
});
test("calendar applies to displayed grace and scheduler", () => {
  const db = seed(date),
    c = db.cases[0];
  db.holidays = { [c.lender]: ["2026-12-21"] };
  c.promises = [{ due: date, paid: 0, amount: 100 }];
  assert.equal(snapshot(db, users[0]).cases[0].promises[0].grace, "2026-12-22");
  tick(db, Date.parse("2026-12-22T06:00:00Z"));
  assert.ok(!c.promises[0].accounted);
});
