import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { reconcileTest, requestTestLink } from "../api/payment-test.mjs";
test("test gateway refuses live credentials and unsigned, mismatched or duplicate updates", async () => {
  const loan = {
    id: "example",
    lender: "test",
    amount: 1000,
    open: true,
    arrears: 600,
    principal: 500,
    interest: 80,
    fees: 20,
    task: { status: "Scheduled" },
    version: 1,
    payments: [],
    promises: [{ amount: 500, paid: 0, due: "2030-01-01" }],
  };
  const db = {
    cases: [loan],
    logs: [],
    links: [
      {
        id: "plink_example",
        ref: "A",
        amount: 100000,
        lender: "test",
        loan: "example",
      },
    ],
  };
  await assert.rejects(requestTestLink(db, {}, loan, { keyId: "live" }));
  const raw = JSON.stringify({
    event: "payment_link.paid",
    payload: {
      payment_link: {
        entity: {
          id: "plink_example",
          reference_id: "A",
          currency: "INR",
          status: "paid",
          amount: 100000,
          amount_paid: 100000,
        },
      },
      payment: {
        entity: {
          currency: "INR",
          status: "captured",
          id: "pay_example",
          amount: 100000,
        },
      },
    },
  });
  const secret = "fixture",
    sig = createHmac("sha256", secret).update(raw).digest("hex");
  await assert.rejects(reconcileTest(db, raw + " ", sig, secret));
  await assert.rejects(reconcileTest({ ...db, links: [] }, raw, sig, secret));
  assert.equal(await reconcileTest(db, raw, sig, secret), "Reconciled");
  assert.equal(await reconcileTest(db, raw, sig, secret), "Duplicate");
  assert.equal(loan.amount, 0);
  assert.equal(loan.open, false);
  assert.equal(loan.arrears + loan.principal + loan.interest + loan.fees, 0);
  assert.equal(loan.task.status, "Cancelled");
  assert.equal(loan.promises[0].paid, 500);
  assert.equal(db.logs.length, 1);
});
import { dispatch } from "../api/dispatch.mjs";
import { policy } from "../api/operations.mjs";
test("queued links recheck holds, approval and current ownership before simulated delivery", () => {
  const loan = {
    id: "X",
    lender: "KAYA01",
    amount: 700,
    events: [],
    hold: null,
    owner: 1,
    version: 1,
  };
  const now = Date.parse("2026-12-16T09:30:00+05:30");
  const job = {
    actor: 1,
    id: "1",
    loan: "X",
    plan: "P",
    lender: "KAYA01",
    created: now,
    status: "Queued",
    version: 1,
  };
  const db = {
    cases: [loan],
    logs: [],
    plans: [
      {
        id: "P",
        by: 1,
        lender: "KAYA01",
        policy,
        status: "Approved",
        items: [{ type: "link", id: "X" }],
      },
    ],
    outbox: [job],
  };
  loan.hold = "Dispute";
  dispatch(db, now);
  assert.equal(job.status, "Blocked");
  loan.hold = null;
  dispatch(db, now);
  assert.equal(db.links, undefined);
  db.outbox.push({ ...job, id: "2", status: "Queued" });
  dispatch(db, now);
  dispatch(db, now);
  assert.equal(db.links.length, 1);
  assert.equal(db.logs.length, 2);
});
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { openStore } from "../api/store.mjs";
import { users as demoUsers } from "../api/data.mjs";
test("signed partial loan repayment persists and replay after restart cannot post twice", async () => {
  const root = mkdtempSync(join(tmpdir(), "kaya-check-")),
    file = join(root, "test.db");
  let app = openStore(file);
  try {
    const read = () => app.execute(demoUsers[0], { op: "read" });
    const c = read().cases[0];
    app.close();
    const sql = new DatabaseSync(file);
    const state = JSON.parse(sql.prepare("select data from store").get().data);
    state.links = [
      {
        id: "fixture",
        ref: "Z",
        loan: c.id,
        lender: demoUsers[0].lender,
        amount: 10000,
        plan: "test",
      },
    ];
    sql.prepare("update store set data=?").run(JSON.stringify(state));
    sql.close();
    const raw = JSON.stringify({
      event: "payment_link.paid",
      payload: {
        payment_link: {
          entity: {
            status: "paid",
            id: "fixture",
            currency: "INR",
            amount_paid: 10000,
            amount: 10000,
            reference_id: "Z",
          },
        },
        payment: {
          entity: {
            id: "p1",
            amount: 10000,
            status: "captured",
            currency: "INR",
          },
        },
      },
    });
    const signature = createHmac("sha256", "fixture").update(raw).digest("hex");
    app = openStore(file);
    await app.payment(raw, signature, "fixture");
    app.close();
    app = openStore(file);
    await app.payment(raw, signature, "fixture");
    assert.equal(read().cases[0].amount, c.amount - 100);
    assert.equal(read().cases[0].principal, undefined);
    assert.equal(read().cases[0].open, true);
    assert.equal(read().logs.filter((e) => e.type === "payment").length, 1);
    app.verify();
  } finally {
    app.close();
    rmSync(root, { recursive: true, force: true });
  }
});
