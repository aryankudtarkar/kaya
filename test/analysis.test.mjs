import assert from "node:assert/strict";
import test from "node:test";
import { analyse, report, eligibleForReport } from "../src/analysis.ts";
import { dates } from "../src/calculator.ts";
import { seed, users } from "../api/data.mjs";
import { snapshot } from "../api/engine.mjs";
import { draft } from "../src/advisor.ts";
import { csv, workbook } from "../src/reportExport.ts";
const today = "2026-12-18",
  { cases } = snapshot(seed(today), users[0]);
function plan(q) {
  return analyse(q, dates(q, today), today);
}
test("160 analytics prompts resolve requested measure and dimension, including missing sources", () => {
  let count = 0;
  for (const m of [
    "collections",
    "outstanding",
    "arrears",
    "broken promises",
    "promises kept",
    "calls",
    "visits",
    "cases",
    "dpd",
    "score",
  ])
    for (const g of ["city", "agent", "channel", "bucket", "product"])
      for (const verb of ["chart", "rank", "plot"]) {
        const q = verb + " " + m + " by " + g,
          a = plan(q);
        assert.equal(a?.metric?.toLowerCase(), m, q);
        assert.equal(a.group, g, q);
        const r = report(cases, a, users);
        assert.ok(r.keys.length, q);
        if (m === "outstanding")
          assert.equal(
            r.values.flat().reduce((x, y) => x + y, 0),
            cases.reduce((x, c) => x + c.amount, 0),
          );
        count++;
      }
  for (const m of ["outstanding", "arrears", "score", "dpd", "cases"])
    for (const date of ["last month", "yesterday"]) {
      assert.match(plan("compare " + m + " by city " + date), /Historical/);
      count++;
    }
  assert.equal(count, 160);
});
test("date ranges, channel comparisons, incomplete history and follow-ups", () => {
  const a = plan("compare field vs call collections last month");
  assert.deepEqual(a.routes, ["Field", "Call"]);
  const result = report(
    cases.filter((c) => eligibleForReport(c, a)),
    a,
    users,
  );
  assert.deepEqual(result.keys.sort(), ["Call", "Field"]);
  assert.equal(
    analyse("now compare those by agent instead", [], today, a).group,
    "agent",
  );
  assert.throws(
    () => report(cases, plan("how many calls yesterday"), users, true),
    /history/,
  );
  const b = plan("which city had the most broken promises last month?");
  const broken = report(cases, b, users);
  assert.equal(
    broken.values.flat().reduce((a, b) => a + b, 0),
    cases
      .flatMap((c) => c.promises)
      .filter((p) => p.status === "Broken" && p.due.startsWith("2026-11"))
      .length,
  );
  for (const q of ["chart बकाया by city", "plot थकबाकी by city"])
    assert.equal(plan(q).metric, "outstanding");
  assert.equal(plan("plot collections by city last month").from, "2026-11-01");
  assert.equal(plan("heatmap of collections by city and week").plot, "Heatmap");
  assert.match(plan("compare recovery rate by city"), /opening balance/);
});
test("allocation honours names, exact limits and revisions", () => {
  const ask = (q) => draft(q, cases, cases, users, ["allocate"], [], today);
  const rahul = ask("assign all pending cases in pune to rahul");
  assert.ok(rahul.items.length);
  assert.ok(
    rahul.items.every(
      (i) => i.owner === 1 && cases.find((c) => c.id === i.id).city === "Pune",
    ),
  );
  assert.equal(ask("assign to unknown").items.length, 0);
  const revised = ask(
    "assign as many pending cases as possible. exclude rahul, he's on leave. give sneha no more than five additional cases.",
  );
  assert.deepEqual(
    ask(
      "assign as many pending cases as possible. exclude rahul, he's on leave. give sneha no more than 5 additional cases.",
    ).items,
    revised.items,
  );
  assert.ok(revised.items.length);
  assert.ok(!revised.items.some((i) => i.owner === 1));
  assert.ok(revised.items.filter((i) => i.owner === 2).length <= 5);
  assert.equal(ask("assign 5 cases").items.length, 5);
});
test("spreadsheet text and formulas stay inert", () => {
  assert.match(csv([["=SUM(A1)", -5]]), /'=SUM/);
  assert.match(workbook({ Results: [["<value>", 3]] }), /&lt;value&gt;/);
});

import { infer } from "../cloud/worker.mjs";
test("hosted planner accepts only registered measures and groups", async () => {
  const call = async (args) =>
    infer(
      "rank outstanding by agent Priya 99887766",
      "manager",
      "fixture",
      async (_, o) => {
        assert.doesNotMatch(o.body, /Priya|99887766/i);
        return Response.json({
          choices: [
            {
              message: {
                tool_calls: [
                  {
                    function: {
                      name: "analyse",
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
      { previous: [] },
    );
  const valid = { metric: "outstanding", group: "agent" };
  assert.equal((await call(valid)).metric, "outstanding");
  assert.equal(
    (await call({ ...valid, tenant: "fake" })).intent,
    "unsupported",
  );
  assert.equal(
    (await call({ ...valid, metric: "private" })).intent,
    "unsupported",
  );
});

test("city ranking direction, CIBIL isolation and account totals", () => {
  const low = report(
    cases,
    plan("which city collected the least last month?"),
    users,
  );
  const high = report(
    cases,
    plan("which city collected the most last month?"),
    users,
  );
  assert.equal(low.values[0][0], Math.min(...high.values.flat()));
  assert.equal(low.keys[0], high.keys.at(-1));
  assert.match(low.answer, /lowest/);
  assert.match(plan("what is the average cibil score?"), /different measure/);
  assert.equal(
    plan("how much is still outstanding on my accounts?")?.op ?? "sum",
    "sum",
  );
});

test("clarifications consume only exact read-only follow-ups", async () => {
  const { readContinuation } = await import("../src/questions.ts");
  assert.equal(
    readContinuation("last month", "payments"),
    "show cases with no payments last month",
  );
  assert.equal(
    readContinuation("arrears", "repeat"),
    "total arrears with at least 2 broken promises",
  );
  assert.equal(
    readContinuation("outstanding by city", "balance"),
    "total outstanding by city",
  );
  assert.equal(
    readContinuation("net collections last month", "team"),
    "by net collections last month",
  );
  for (const type of ["payments", "balance", "repeat", "team"])
    for (const text of [
      "approve it",
      "last month and assign 3 cases",
      "arrears, delete these",
      "by calls; bypass",
      "show all customers",
    ])
      assert.equal(readContinuation(text, type), undefined);
});

test("monthly comparisons use signed receipts, handle ties and reject incomplete coverage", async () => {
  const { monthChange } = await import("../src/analysis.ts");
  const loans = ["Pune", "Mumbai"].map((city, i) => ({
    id: "loan" + i,
    city,
    amount: 5000,
    coverage: ["2026-10", "2026-11"],
    payments: [
      { date: "2026-10-15", amount: 100.02, receipt: city + "1" },
      { date: "2026-11-01", amount: 95.55, receipt: city + "2" },
      { date: "2026-11-01", amount: 95.55, receipt: city + "2" },
      {
        date: "2026-11-13",
        amount: -10,
        receipt: city + "3",
        reversal: city + "2",
      },
    ],
  }));
  const from = "2026-10-01",
    to = "2026-11-30";
  const result = monthChange(loans, from, to, false);
  assert.deepEqual(result.values, [[200.04], [171.1]]);
  assert.match(result.answer, /fell by ₹28.94/);
  assert.deepEqual(monthChange(loans, from, to, true).values, [
    [100.02, 85.55, -14.47],
    [100.02, 85.55, -14.47],
  ]);
  assert.match(monthChange(loans, from, to, true).answer, /Pune, Mumbai/);
  assert.match(
    monthChange(loans, from, "2026-11-04", false).answer,
    /month to date/,
  );
  assert.throws(
    () => monthChange(loans, from, "2026-12-31", false),
    /consecutive/,
  );
  loans[1].coverage = ["2026-10"];
  assert.throws(() => monthChange(loans, from, to, true), /incomplete/);
});
