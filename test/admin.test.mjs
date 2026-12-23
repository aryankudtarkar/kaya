import test from "node:test";
import assert from "node:assert/strict";
import { seed, users } from "../api/data.mjs";
import { snapshot, run } from "../api/engine.mjs";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";

test("versioned city corrections, access requests and revocation", () => {
  const db = seed(),
    loan = db.cases[0],
    id = loan.id;
  const update = {
    op: "correct",
    id,
    version: loan.version,
    city: "Hyderabad",
    reason: "Lender correction",
  };
  assert.throws(() => run(db, users[1], update));
  const before = structuredClone(loan.payments);
  run(db, users[0], update);
  assert.throws(() => run(db, users[0], { ...update, city: "Kolkata" }));
  assert.deepEqual(loan.payments, before);
  assert.equal(db.logs[0].changes[0].after, "Hyderabad");
  const admin = users[6],
    invite = {
      op: "invite",
      reference: "STAFF-123",
      base: "field",
      reason: "New joiner",
    };
  assert.throws(() => run(db, users[0], invite));
  run(db, admin, invite);
  run(db, admin, { op: "restore", target: 1, reason: "Check access" });
  assert.equal(db.accessRequests.length, 2);
  assert.equal(snapshot(db, admin).users.length, 7);
  run(db, admin, { op: "revoke", target: 1, reason: "Departed" });
  assert.throws(() => snapshot(db, users[1]));
  assert.throws(() => run(db, users[1], { op: "read" }));
  assert.ok(!snapshot(db, admin).users.some((u) => u.id === 1));
});
test("hosted administration enforces identity, prior version and idempotency", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      "create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid')::uuid$$;grant usage on schema auth to authenticated;",
    );
    for (const f of readdirSync("supabase/migrations").sort())
      await db.exec(readFileSync("supabase/migrations/" + f, "utf8"));
    const [tenant, agent, manager, exec, loan] = Array.from({ length: 5 }, () =>
      crypto.randomUUID(),
    );
    await db.query("insert into lenders(id,name) values($1,'Test')", [tenant]);
    for (let [id, role] of [
      [agent, "field"],
      [manager, "manager"],
      [exec, "executive"],
    ]) {
      await db.query("insert into auth.users values($1)", [id]);
      await db.query(
        "insert into memberships(lender_id,user_id,role_name) values($1,$2,$3)",
        [tenant, id, role],
      );
    }
    await db.query(
      "insert into cases(lender_id,case_ref,city,outstanding_paise) values($1,$2,'Pune',120000)",
      [tenant, loan],
    );
    await db.exec("set role authenticated");
    const login = (id) =>
      db.query("select set_config('test.uid',$1,false)", [id]);
    const call = (q) =>
      db.query("select kaya_admin($1,$2)", [
        tenant,
        JSON.stringify({
          requestId: crypto.randomUUID(),
          reason: "Verified request",
          ...q,
        }),
      ]);
    const edit = {
      op: "correct",
      version: 0,
      id: loan,
      city: "Mumbai",
      requestId: crypto.randomUUID(),
    };
    await login(agent);
    await assert.rejects(call(edit));
    await login(manager);
    await call(edit);
    await call(edit);
    await assert.rejects(
      call({ ...edit, requestId: crypto.randomUUID(), city: "Delhi" }),
    );
    await assert.rejects(call({ op: "revoke", target: 1 }));
    await login(exec);
    await call({ op: "invite", base: "field", reference: "STAFF-123" });
    await call({ op: "restore", target: 1 });
    await assert.rejects(call({ op: "revoke", target: 3 }));
    await call({ op: "revoke", target: 1 });
    await db.exec("reset role");
    assert.equal(
      (await db.query("select * from kaya_private.access_requests")).rows
        .length,
      2,
    );
    assert.equal(
      (await db.query("select * from kaya_private.audit_events")).rows.length,
      4,
    );
    assert.equal(
      (await db.query("select active from memberships where staff_no=1"))
        .rows[0].active,
      false,
    );
  } finally {
    await db.close();
  }
});
