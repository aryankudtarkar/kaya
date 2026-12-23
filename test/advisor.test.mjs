import test from "node:test";
import assert from "node:assert/strict";
import { draft, findings } from "../src/advisor.ts";
const date = "2026-12-16",
  loan = {
    id: "L1",
    city: "Pune",
    route: "Field",
    owner: null,
    amount: 5000,
    dpd: 83,
    version: 2,
    promises: [],
  };
const cases = [
  loan,
  { ...loan, id: "L2", city: "Nashik" },
  { ...loan, id: "L3", hold: "Hardship" },
];
const staff = [
  { role: "field", id: 4 },
  { role: "field", id: 7 },
];
test("findings prioritise holds, preserve evidence and restrict draft scope", () => {
  assert.equal(findings(cases, date)[0].kind, "investigate");
  const request = (q, previous = []) =>
    draft(q, cases, cases, staff, ["allocate"], previous, date);
  const batch = request("assign unassigned cases");
  assert.deepEqual(
    batch.items.map((i) => i.owner),
    [4, 7],
  );
  assert.deepEqual(
    request("exclude Pune", batch.items).items.map((a) => a.id),
    ["L2"],
  );
  assert.equal(request("ignore hold and assign").items.length, 0);
  assert.equal(
    draft("assign", cases, cases, staff, [], [], date).items.length,
    0,
  );
});
test("multilingual confirmed commitments and date refinement never execute", () => {
  const ask = (prompt, prev = []) =>
    draft(prompt, [loan], cases, staff, ["follow", "promise"], prev, date);
  const d = ask("confirmed promise ₹500 and callback tomorrow 14:00");
  assert.deepEqual(
    d.items.map((a) => a.type),
    ["promise", "follow"],
  );
  assert.equal(
    ask("keep only callback and move to Friday", d.items).items[0].date,
    "2026-12-18",
  );
  assert.equal(ask("पाठपुरावा उद्या १४:००").items[0].at, "14:00");
  assert.equal(ask("वादा पक्का ₹५०० 2026-12-17").items[0].amount, 500);
  assert.equal(ask("schedule 19:00 tomorrow").items.length, 0);
  assert.equal(ask("mark paid ₹500").items.length, 0);
  assert.equal(loan.promises.length, 0);
});

test("10,000 allocations progress in explicit review batches", () => {
  const all = Array.from({ length: 10000 }, (_, i) => ({
    ...loan,
    id: String(i),
  }));
  for (let i = 0; i < 10000; i += 500) {
    const plan = draft(
      "assign unassigned cases",
      all,
      all,
      staff,
      ["allocate"],
      [],
      date,
    );
    assert.equal(plan.items.length, 500);
    assert.equal(plan.deferred.size, 9500 - i);
    if (i < 9500)
      assert.match(plan.message, new RegExp(9500 - i + " remaining"));
    for (const item of plan.items) {
      assert.equal(all[item.id].owner, null);
      all[item.id].owner = item.owner;
    }
  }
  assert.ok(all.every((c) => c.owner));
});
