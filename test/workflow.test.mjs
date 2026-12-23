import test from "node:test";
import assert from "node:assert/strict";
import { seed, users } from "../api/data.mjs";
import { run, snapshot } from "../api/engine.mjs";
import { today } from "../api/rules.mjs";
import {
  dayPlus,
  tick,
  migrateDemo,
  contactState,
} from "../api/operations.mjs";
import { openStore } from "../api/store.mjs";
test("visit, promise, follow-up share one plan and commit together", () => {
  const db = seed(),
    user = users[1],
    c = db.cases.find((c) => c.owner === 1 && !c.hold && !c.promises.length);
  const items = [
    { type: "visit", date: today(), result: "Met borrower" },
    { type: "promise", date: dayPlus(today(), 2), amount: 100 },
    { type: "follow", date: dayPlus(today(), 3), at: "11:00" },
  ].map((a) => ({ ...a, id: c.id, version: 0 }));
  const id = run(db, user, { op: "preview", items });
  assert.equal(c.version, 0);
  c.hold = "Dispute";
  assert.throws(() => run(db, user, { op: "approve", id }));
  assert.equal(c.promises.length, 0);
  c.hold = null;
  run(db, user, { op: "approve", id });
  assert.equal(c.version, 3);
  assert.equal(c.promises.length, 1);
  assert.equal(c.task.at, "11:00");
  assert.equal(
    db.logs.filter((l) => l.status === "Applied" && l.plan === id).length,
    3,
  );
});
test("linked loans share contact policy but do not expand visibility", () => {
  const d = seed();
  migrateDemo(d);
  const [a, b] = d.cases;
  assert.equal(a.borrower, b.borrower);
  assert.equal(contactState(b, [a, b]).contactHold, "Dispute");
  b.owner = 1;
  assert.ok(!snapshot(d, users[1]).cases.some((c) => c.id === a.id));
});
test("scheduler escalates the second broken commitment once", () => {
  const db = seed();
  migrateDemo(db);
  const c = db.cases[0];
  c.broken = 1;
  c.promises = [{ amount: 50, paid: 0, due: dayPlus(today(), -7) }];
  tick(db);
  tick(db);
  assert.ok(c.escalated);
  assert.equal(c.broken, 2);
  assert.equal(db.logs.length, 1);
});
test("retry receipts, rejected actions and evidence chain", () => {
  const db = openStore(":memory:");
  try {
    const user = users[0],
      body = { op: "preview", auto: true, requestId: crypto.randomUUID() };
    const { result } = db.execute(user, body);
    assert.equal(db.execute(user, body).plans.length, 1);
    db.execute(user, { op: "reject", id: result, reason: "Capacity" });
    const denied = db.execute(user, { op: "approve", id: result });
    assert.ok(denied.error);
    assert.equal(denied.logs[0].status, "Blocked");
    assert.equal(db.verify(), denied.logs[0].hash);
  } finally {
    db.close();
  }
});
