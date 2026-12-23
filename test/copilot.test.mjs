import { pack, unpack } from "../src/selections.ts";
import { readScope, receiptLabel } from "../src/domain.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { dates, calculate, arithmetic } from "../src/calculator.ts";
import { record, manifest, recall } from "../src/context.ts";
import { infer, narrate } from "../cloud/worker.mjs";
const today = "2026-12-17";
const loans = ["Pune", "Mumbai"].map((city, i) => ({
  id: "private" + i,
  version: 1,
  city,
  amount: 1000,
  coverage: ["2026-10", "2026-11"],
  payments: [
    { receipt: city, date: "2026-10-01", amount: i ? 80 : 150.55 },
    { receipt: city, date: "2026-10-01", amount: i ? 80 : 150.55 },
    { receipt: "adjust" + i, date: "2026-11-30", amount: -10.05 },
  ],
}));
const spec = {
  cities: ["Pune", "Mumbai"],
  from: "2026-10-01",
  to: "2026-11-30",
  grain: "Weekly",
  rate: false,
  cumulative: false,
  excludeNpa: false,
};
test("calendar parsing, paise, signed receipts, coverage gaps and aligned dates", () => {
  for (const q of [
    "1 October to 30 November",
    "2026-10-01 through 2026-11-30",
    "Oct 1, 2026 - Nov 30, 2026",
    "01/10/2026 to 30/11/2026",
  ])
    assert.deepEqual(dates(q, today), [spec.from, spec.to]);
  const result = calculate(loans, spec);
  assert.equal(result.ticks.length, 9);
  assert.equal(result.difference, 70.55);
  assert.deepEqual(
    result.groups.map((g) => g.total),
    [140.5, 69.95],
  );
  assert.equal(
    calculate(loans, { ...spec, rate: true }).groups[0].total,
    14.05,
  );
  assert.equal(
    calculate(loans, { ...spec, cumulative: true }).groups[1].values.at(-1),
    69.95,
  );
  assert.equal(calculate(loans, { ...spec, to: today }).groups[0].total, null);
  assert.throws(() => calculate(loans, { ...spec, from: "2026-02-31" }));
  assert.throws(() => calculate(loans, { ...spec, from: today }));
  assert.match(arithmetic("10% of 500"), /= 50$/);
  assert.doesNotMatch(arithmetic("10/0"), /Infinity/);
});
test("25-step manifest keeps filters local and replay refuses revoked cases", () => {
  let events = [];
  for (let i = 0; i < 30; i++)
    events = record(
      events,
      "Cases",
      "Filtered",
      { city: "Pune", limit: i },
      loans,
    );
  assert.equal(events.length, 25);
  assert.equal(new Set(events.map((event) => event.at)).size, 25);
  assert.equal(recall(events, 1, loans).view.filters.limit, 5);
  assert.equal(recall(events, 25, loans.slice(1)), undefined);
  assert.equal(
    recall(
      events,
      25,
      loans.map((c) => ({ ...c, version: 2 })),
    ).changed,
    true,
  );
  assert.doesNotMatch(JSON.stringify(manifest(events)), /Pune|private|limit/);
});
test("planner requests an opaque step and rejects unlisted tool arguments", async () => {
  const context = {
    activity: [
      {
        screen: "Cases",
        action: "Filtered",
        tool: "search_cases",
        filters: { city: "Pune" },
        note: "private",
      },
    ],
  };
  let tries = 0;
  const r = await infer(
    "earlier Pune cases",
    "manager",
    "fixture",
    async (_, init) => {
      assert.doesNotMatch(init.body, /Pune|private/);
      const args =
        ++tries === 1
          ? { query: "priority", ref: 1, amount: 3 }
          : { query: "priority", ref: 1 };
      return Response.json({
        choices: [
          {
            message: {
              tool_calls: [
                {
                  function: {
                    name: "recall_view",
                    arguments: JSON.stringify(args),
                  },
                },
              ],
            },
          },
        ],
      });
    },
    [],
    context,
  );
  assert.equal(tries, 2);
  assert.equal(r.ref, 1);
});
test("streamed commentary excludes model numbers and raw text", async () => {
  const result = await narrate(
    { kind: "open", prompt: "open Priya 7890" },
    "caller",
    "fixture",
    async (_, init) => {
      assert.doesNotMatch(init.body, /Priya|7890/);
      return new Response(
        ["ca", "ses"]
          .map(
            (content) =>
              "data: " +
              JSON.stringify({ choices: [{ delta: { content } }] }) +
              "\n",
          )
          .join(""),
      );
    },
  );
  assert.equal(
    (await result.text()).trim(),
    "Would you like to see the open cases?",
  );
});

test("named dates, filters, receipts and incomplete demo months", () => {
  assert.deepEqual(dates("October and November", today), [spec.from, spec.to]);
  assert.deepEqual(dates("Q1 FY 2026-27", today), ["2026-04-01", "2026-06-30"]);
  assert.deepEqual(dates("Q2", today), ["ambiguous"]);
  const scope = [
    { route: "Field", bucket: "SMA-1" },
    { route: "Call" },
    { route: "Field", bucket: "NPA" },
  ];
  assert.deepEqual(
    readScope(scope, "total outstanding for field cases excluding npa"),
    [scope[0]],
  );
  assert.equal(receiptLabel({}, true), "Receipt");
  assert.equal(receiptLabel({ reversal: "x" }, true), "Reversal");
  const partial = loans.map((c) => ({
    ...c,
    coverage: [],
    coverageThrough: today,
  }));
  const range = { ...spec, from: "2026-12-01", to: today };
  assert.equal(calculate(partial, range).groups[0].total, 0);
  assert.equal(
    calculate(partial, { ...range, to: "2026-12-19" }).groups[0].total,
    null,
  );
});
test("25 turns over 10k UUIDs fit the hosted record and survive key reordering", () => {
  const ids = Array.from({ length: 10000 }, () => crypto.randomUUID());
  const thread = {
    versions: Object.fromEntries(ids.map((id) => [id, 1])),
    turns: Array.from({ length: 25 }, () => ({ ids, scope: ids })),
    pin: { ids },
  };
  const doc = pack(thread);
  assert.ok(JSON.stringify(doc).length < 1000000);
  assert.equal(doc.selections.length, 1);
  doc.versions = Object.fromEntries(Object.entries(doc.versions).reverse());
  assert.deepEqual(unpack(doc), thread);
  assert.throws(() => pack({ ...thread, pin: { ids: ["unknown"] } }));
});

test("cached selection indices cannot outlive a grant change", async () => {
  const { createPacker } = await import("../src/selections.ts");
  const packNext = createPacker(),
    ids = ["b"];
  for (const versions of [
    { a: 1, b: 1 },
    { b: 1, c: 2 },
  ]) {
    const record = { versions, turns: [{ ids, scope: ids }] };
    assert.deepEqual(unpack(packNext(record)), record);
  }
  assert.throws(
    () => packNext({ versions: { a: 2 }, turns: [{ ids }] }),
    /outside snapshot/,
  );
});

test("Indian currency, word operators and complete IST calendar weeks", () => {
  assert.match(arithmetic("Calculate 12.5% of ₹80,000"), /= 10000$/);
  assert.match(arithmetic("1.5 percent of ₹1,00,000"), /= 1500$/);
  assert.equal(arithmetic("2 plus 2"), "2 + 2 = 4");
  assert.equal(arithmetic("2 plus 2 and 8"), undefined);
  assert.deepEqual(dates("what did we recover last week?", today), [
    "2026-12-07",
    "2026-12-13",
  ]);
  assert.deepEqual(dates("collections this week", today), [
    "2026-12-14",
    today,
  ]);
});
