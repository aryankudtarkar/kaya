import test from "node:test";
import assert from "node:assert/strict";
import { users, seed } from "../api/data.mjs";
import { snapshot, run, intake } from "../api/engine.mjs";
import { visible, contact, classify, promiseStatus } from "../api/rules.mjs";
const [manager, agent] = users;
test("deny unknown roles and cross-lender access", () => {
  const d = seed();
  assert.equal(snapshot(d, { ...manager, role: "other" }).cases.length, 0);
  assert.equal(snapshot(d, { ...manager, lender: "other" }).cases.length, 0);
  const c = d.cases.find((c) => !visible(agent, c));
  assert.throws(() =>
    run(d, agent, {
      op: "preview",
      items: [{ type: "note", id: c.id, version: 0, note: "test" }],
    }),
  );
  assert.throws(() => run(d, agent, { op: "preview", auto: true }));
  assert.throws(() =>
    run(d, manager, {
      op: "preview",
      items: [{ type: "paid", id: c.id, version: 0 }],
    }),
  );
});
test("batch revalidation is atomic, approver-bound and single-use", () => {
  const d = seed(),
    input = { op: "preview", auto: true };
  const id = run(d, manager, input);
  const [one, two] = d.plans[0].items.map((a) =>
    d.cases.find((c) => c.id === a.id),
  );
  const approve = { op: "approve", id };
  assert.throws(() => run(d, agent, approve));
  two.version++;
  assert.throws(() => run(d, manager, approve));
  assert.equal(one.owner, null);
  two.version--;
  run(d, manager, approve);
  assert.ok(one.owner);
  assert.throws(() => run(d, manager, approve));
});
test("classifications, missing factors and NPA lock", () => {
  const c = { dpd: 90, delays: 5, cibil: 300, ratio: 1, broken: 2, months: 0 };
  assert.equal(classify(c).score, 100);
  assert.equal(classify({ ...c, cibil: null }).route, "Review");
  assert.equal(classify({ ...c, ratio: null }).score, 100);
  assert.equal(classify({}).score, null);
  assert.equal(
    intake(
      "id,city,amount,dpd,delays,cibil,ratio,broken,months\nABC,Pune,100,1,2,520,0.5999995,1,58",
      "one",
      [],
    )[0].ratio,
    0.6,
  );
  assert.equal(classify({ ...c, dpd: 1, npa: true }).bucket, "NPA");
  assert.deepEqual(
    [30, 31, 60, 61, 90, 91].map((dpd) => classify({ dpd }).bucket),
    ["SMA-0", "SMA-1", "SMA-1", "SMA-2", "SMA-2", "NPA"],
  );
});
test("IST contact window, holds and caps", () => {
  const t = Date.parse("2026-12-14T08:00:00+05:30"),
    c = { events: [] };
  contact(c, "call", t);
  for (const time of [t - 1, t + 11 * 3600000])
    assert.throws(() => contact(c, "call", time));
  assert.throws(() => contact({ ...c, hold: "Hardship" }, "call", t));
  c.events.push({ type: "call", time: t }, { type: "call", time: t });
  assert.throws(() => contact(c, "call", t));
  c.events = [1, 2, 3].map((n) => ({ type: "link", time: t - n * 86400000 }));
  assert.throws(() => contact(c, "link", t));
});
test("weekend and holiday grace", () => {
  const p = { amount: 50, paid: 0, due: "2026-12-11" };
  assert.equal(promiseStatus(p, "2026-12-14"), "Pending confirmation");
  assert.equal(promiseStatus(p, "2026-12-15"), "Broken");
  assert.equal(
    promiseStatus(p, "2026-12-15", ["2026-12-14"]),
    "Pending confirmation",
  );
});
test("unique per lender and missing inputs", () => {
  const csv =
    "id,city,amount,dpd,delays,cibil,ratio,broken,months\nDEMO-123,Pune,42000,78,3,,0.8,1,19";
  const rows = intake(csv, "A", []);
  assert.equal(rows[0].cibil, null);
  assert.throws(() => intake(csv, "A", rows));
  assert.equal(intake(csv, "B", rows).length, 1);
});

test("revised approval invalidates the original, records the removal and applies only retained cases", () => {
  const db = seed(),
    old = run(db, manager, { op: "preview", auto: true });
  const [removed, ...items] = db.plans[0].items;
  const id = run(db, manager, { op: "preview", items, replaces: old });
  assert.throws(() => run(db, manager, { op: "approve", id: old }));
  run(db, manager, { op: "approve", id });
  assert.equal(db.cases.find((c) => c.id === removed.id).owner, null);
  assert.ok(
    db.logs.some((l) => l.id === removed.id && l.text.includes("Superseded")),
  );
});
test("rejects hidden action fields, stale permissions and expired proposals", () => {
  const db = seed(),
    c = db.cases.find((c) => c.owner === agent.id);
  const item = { id: c.id, type: "note", note: "test", version: 0 };
  assert.throws(() =>
    run(db, agent, { op: "preview", items: [{ ...item, owner: 5 }] }),
  );
  const id = run(db, agent, { op: "preview", items: [item] });
  assert.throws(() =>
    run(db, { ...agent, role: "executive" }, { op: "approve", id }),
  );
  c.owner = 2;
  assert.throws(() => run(db, agent, { op: "approve", id }));
  c.owner = agent.id;
  db.plans[0].created -= 16 * 60000;
  assert.throws(() => run(db, agent, { op: "approve", id }), /expired/);
  assert.equal(c.version, 0);
});
test("agents receive assigned cases only, without scoring inputs or point breakdowns", () => {
  const result = JSON.parse(JSON.stringify(snapshot(seed(), agent)));
  assert.ok(result.cases.length);
  for (const c of result.cases) {
    assert.equal(c.owner, agent.id);
    for (const k of [
      "contributions",
      "cibil",
      "ratio",
      "months",
      "delays",
      "broken",
    ])
      assert.ok(!(k in c));
  }
});
test("promises cannot overcommit the remaining balance", () => {
  const db = seed(),
    c = db.cases.find((c) => c.owner === agent.id);
  c.promises = [{ amount: c.amount - 1, paid: 0, due: "2030-01-01" }];
  assert.throws(
    () =>
      run(db, agent, {
        op: "preview",
        items: [
          {
            type: "promise",
            id: c.id,
            amount: 2,
            date: "2030-01-01",
            version: 0,
          },
        ],
      }),
    /exceed/,
  );
});
test("10,000-row synthetic import, duplicate rollback and invalid numbers", () => {
  const head = "id,city,amount,dpd,delays,cibil,ratio,broken,months\n";
  const csv =
    head +
    Array.from(
      { length: 10000 },
      (_, i) => "TEST-" + i + ",Pune,5000,78,3,580,0.8,1,10",
    ).join("\n");
  const d = seed();
  assert.throws(
    () =>
      run(d, manager, {
        op: "import",
        csv: csv + "\nTEST-0,Pune,3000,1,1,600,1,1,1",
      }),
    /Duplicate/,
  );
  assert.equal(d.cases.length, 248);
  assert.throws(() => intake(head + "BAD,Pune,1e3,1,1,600,1,1,1", "A", []));
  run(d, manager, { op: "import", csv });
  assert.equal(d.cases.length, 10248);
  assert.equal(d.logs.length, 10000);
});
import { routeFor } from "../api/rules.mjs";
test("exact routing cutoffs, mandatory review and unknown score", () => {
  assert.deepEqual(
    [null, 0, 34, 35, 64, 65, 100].map((x) => routeFor(x)),
    ["Review", "Digital", "Digital", "Call", "Call", "Field", "Field"],
  );
  assert.equal(routeFor(99, true), "Review");
});
