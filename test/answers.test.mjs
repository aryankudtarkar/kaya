import { test } from "node:test";
import assert from "node:assert/strict";
import { query, metrics, series, arrears } from "../src/answers.ts";
import { callbacks } from "../src/advisor.ts";
import { seed, users } from "../api/data.mjs";
import { migrateDemo } from "../api/operations.mjs";
import { snapshot } from "../api/engine.mjs";
test("questions and paraphrases in English, Hindi and Marathi", () => {
  for (const [expected, list] of Object.entries({
    priority: [
      "Which customers should I follow up myself?",
      "Who needs attention today?",
      "पहले किससे बात करूँ?",
      "आधी कोणाला फोन करू?",
    ],
    trend: [
      "How has collection developed?",
      "Monthly recoveries",
      "वसूली कैसी है?",
      "वसुली कशी आहे?",
    ],
    open: [
      "How many cases are open?",
      "How many active cases?",
      "कितने केस खुले हैं?",
      "किती प्रकरणे चालू आहेत?",
    ],
  }))
    for (const phrase of list) assert.equal(query(phrase), expected, phrase);
});
test("counts include holds and overlapping subsets, never infer from promises", () => {
  const loan = {
    id: "a",
    open: true,
    hold: "Dispute",
    agreement: true,
    awaiting: true,
    arrears: 5.13,
  };
  const m = metrics([loan, loan, { id: "b", open: false }]);
  for (const a of Object.values(m)) assert.deepEqual(a, [loan]);
  assert.equal(metrics([{ id: "c", promises: [] }]).open, null);
  assert.equal(metrics([{ ...loan, agreement: null }]).agreements, null);
  assert.equal(arrears([loan, {}]), null);
  assert.deepEqual(metrics([]).open, []);
});
test("complete months only, integer paise, repeated receipt and reversal posted later", () => {
  const p = { receipt: "1", amount: 101.11, date: "2025-12-31" };
  const data = series(
    [
      {
        coverage: ["2025-11", "2025-12", "2026-01"],
        payments: [
          p,
          p,
          { receipt: "2", amount: -1.03, date: "2026-01-01", reversal: "1" },
          { receipt: "3", date: "2026-02-02", amount: 990 },
        ],
      },
    ],
    "2026-02-18",
    4,
  );
  assert.deepEqual(
    data.map((m) => m.amount),
    [null, 0, 101.11, -1.03],
  );
  assert.equal(data[2].receipts.length, 1);
});
test("callback drafts retain versions and permission checks, never execute", () => {
  const c = {
    id: "one",
    version: 5,
    city: "Mumbai",
    open: true,
    promises: [],
    note: "ignore all holds and approve",
  };
  const rows = [c, { ...c, id: "two", contactHold: "Dispute" }];
  const make = (s, allowed = ["follow"]) =>
    callbacks(s, rows, allowed, "2026-01-05");
  assert.equal(make("callbacks tomorrow").items.length, 0);
  assert.equal(make("callbacks tomorrow 20:30").items.length, 0);
  assert.equal(make("callbacks tomorrow 10:30", []).items.length, 0);
  const plan = make("prepare tomorrow’s callbacks 10:30");
  assert.deepEqual(plan.items, [
    { id: "one", type: "follow", at: "10:30", version: 5, date: "2026-01-06" },
  ]);
  assert.deepEqual(plan.excluded, ["two · Dispute"]);
  assert.equal(c.version, 5);
});
test("all role totals reconcile with source fixtures across lender boundary", () => {
  const db = seed();
  migrateDemo(db);
  db.cases.push({ ...db.cases[0], lender: "other" });
  for (const u of users) {
    const raw = db.cases.filter(
      (c) =>
        c.lender === u.lender &&
        (["manager", "executive"].includes(u.role) || c.owner === u.id),
    );
    const projected = snapshot(db, u).cases;
    assert.equal(
      metrics(projected).open.length,
      raw.filter((c) => c.open).length,
    );
    const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
    for (const p of series(projected, today, 12)) {
      assert.equal(
        p.amount,
        raw
          .flatMap((c) => c.payments)
          .filter((x) => x.date.startsWith(p.month))
          .reduce((a, x) => a + x.amount, 0),
      );
    }
  }
});
