import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
test("hosted RPCs restrict assignment scope, stale versions, inactive users and replay", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon;create role authenticated;create schema auth;
 create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid')::uuid$$;grant usage on schema auth to authenticated;`);
    for (const f of readdirSync("supabase/migrations").sort())
      await db.exec(readFileSync("supabase/migrations/" + f, "utf8"));
    const [l, u, m, v, c] = Array.from({ length: 5 }, () =>
      crypto.randomUUID(),
    );
    await db.exec(`insert into auth.users values ('${u}'),('${m}'),('${v}');
 insert into lenders(id,name) values('${l}','Test');
 insert into memberships(lender_id,user_id,role_name) values ('${l}','${u}','field'),('${l}','${m}','manager'),('${l}','${v}','executive');
 insert into cases(case_ref,lender_id,city,outstanding_paise,owner_id) values('${c}','${l}','Pune',1200000,'${u}');
 set role authenticated;set test.uid='${u}';`);
    const read = async () =>
      (await db.query("select kaya_workspace($1) as val", [l])).rows[0].val;
    const call = async (data) =>
      (
        await db.query("select kaya_decide($1,$2) as val", [
          l,
          JSON.stringify({ requestId: crypto.randomUUID(), ...data }),
        ])
      ).rows[0].val;
    const chat = crypto.randomUUID();
    const history = async () =>
      (await db.query("select kaya_chats($1,'list') as val", [l])).rows[0].val;
    const saveChat = (loan) =>
      db.query("select kaya_chats($1,'save',$2,$3)", [
        l,
        chat,
        JSON.stringify({ id: chat, versions: { [loan]: 0 }, turns: [] }),
      ]);
    await assert.rejects(saveChat(crypto.randomUUID()));
    await saveChat(c);
    assert.equal((await history()).length, 1);
    await db.exec(`set test.uid='${m}'`);
    assert.deepEqual(await history(), []);
    await db.exec(
      `reset role;update cases set owner_id=null where case_ref='${c}';set role authenticated;set test.uid='${u}'`,
    );
    assert.deepEqual(await history(), []);
    await db.exec(
      `reset role;update cases set owner_id='${u}' where case_ref='${c}';set role authenticated;set test.uid='${u}'`,
    );
    await db.query("select kaya_chats($1,'delete',$2)", [l, chat]);
    assert.deepEqual(await history(), []);
    const item = {
      id: c,
      version: 0,
      type: "visit",
      result: "Met",
      date: "2025-11-12",
    };
    const preview = {
      origin: "ask",
      op: "preview",
      items: [
        item,
        { id: c, version: 0, type: "follow", date: "2035-12-31", at: "14:25" },
        { id: c, version: 0, type: "promise", amount: 500, date: "2035-12-31" },
      ],
    };
    const id = await call(preview),
      other = await call(preview);
    assert.equal(
      (await read()).plans.find((p) => p.id === id).source,
      "Ask Kaya",
    );
    assert.equal((await read()).cases[0].version, 0);
    await assert.rejects(
      call({ op: "preview", items: [{ ...item, type: "allocate" }] }),
    );
    await db.exec(`set test.uid='${m}'`);
    await assert.rejects(call({ op: "approve", id }));
    await db.exec(`set test.uid='${u}'`);
    const attempts = await Promise.allSettled([
      call({ op: "approve", id }),
      call({ op: "approve", id }),
    ]);
    assert.equal(attempts.filter((a) => a.status === "fulfilled").length, 1);
    const page = (
      await db.query("select kaya_sync($1,array[$2::uuid]) val", [l, c])
    ).rows[0].val;
    assert.ok(page[0].lastContact > 0);
    const after = await read();
    assert.equal(after.cases[0].version, 3);
    assert.equal(
      after.logs.find((e) => e.type === "follow" && e.status === "Applied").at,
      "14:25",
    );
    assert.equal(after.cases[0].promises.length, 1);
    assert.equal(
      after.logs.find((e) => e.type === "promise" && e.status === "Applied")
        .amount,
      500,
    );
    assert.ok(
      after.logs
        .filter((e) => e.status === "Applied")
        .every((e) => e.source === "Ask Kaya"),
    );
    assert.equal(
      after.logs.filter((e) => e.status === "Applied").length,
      preview.items.length,
    );
    await assert.rejects(call({ op: "approve", id }));
    await assert.rejects(call({ op: "approve", id: other }), /Stale/);
    await db.exec(`set test.uid='${v}'`);
    await assert.rejects(call(preview), /Read only/);
    await db.exec(
      `reset role;update memberships set active=false where user_id='${v}';set role authenticated`,
    );
    await assert.rejects(read());
    await db.exec(
      `reset role;update memberships set role_name='caller' where user_id='${u}';set role authenticated;set test.uid='${u}'`,
    );
    const contact = async (type) =>
      call({
        op: "preview",
        items: [
          {
            id: c,
            version: (await read()).cases[0].version,
            type,
            note: "Synthetic test",
            ...(type === "call" ? { result: "No answer" } : {}),
          },
        ],
      });
    await assert.rejects(contact("link"), /Action not permitted/);
    // Pin only the contact window to midday in this disposable database.
    await db.exec(`reset role;update lenders set synthetic=true where id='${l}';
    do $$begin execute replace(pg_get_functiondef('kaya_private.demo_block(public.cases,text)'::regprocedure),'now() at time zone ''Asia/Kolkata'' as local_now','(now() at time zone ''Asia/Kolkata'')::date + time ''12:00'' as local_now');end$$;
    set role authenticated`);
    for (const type of ["call", "call", "link"]) {
      const id = await contact(type);
      await call({ op: "approve", id });
    }
    await assert.rejects(contact("call"), /Simulation unavailable/);
    await assert.rejects(contact("link"), /Simulation unavailable/);
    await db.exec("reset role;set role anon");
    await assert.rejects(read(), /permission denied/);
  } finally {
    await db.close();
  }
});

test("only designated executives can switch, only within an opted-in demo", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon;create role authenticated;create schema auth;
 create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid')::uuid$$;grant usage on schema auth to authenticated;`);
    for (const f of readdirSync("supabase/migrations").sort())
      await db.exec(readFileSync("supabase/migrations/" + f, "utf8"));
    const [l, e, m, a, c] = Array.from({ length: 5 }, () =>
      crypto.randomUUID(),
    );
    await db.exec(`insert into auth.users values('${e}'),('${m}'),('${a}');
 insert into lenders(id,name)values('${l}','Test');
 insert into memberships(lender_id,user_id,role_name)values('${l}','${e}','executive'),('${l}','${m}','manager'),('${l}','${a}','field');
 insert into cases(lender_id,case_ref,city,outstanding_paise,owner_id) values('${l}','${c}','Pune',50000,'${a}');
 insert into cases(lender_id,city,outstanding_paise) values('${l}','Mumbai',60000);
 insert into kaya_private.demo_profiles values('${l}','${e}','${m}'),('${l}','${e}','${a}');
 set role authenticated;set test.uid='${e}';set request.headers='{"x-kaya-profile":"3"}'`);
    const read = async () =>
      (await db.query("select kaya_workspace($1) v", [l])).rows[0].v;
    await assert.rejects(read());
    await db.exec(
      `reset role;update lenders set synthetic=true;set role authenticated`,
    );
    assert.equal((await read()).total, 1);
    assert.equal((await read()).user.role, "field");
    assert.equal(
      (await db.query("select * from kaya_demo_context($1)", [l])).rows[0]
        .role_name,
      "field",
    );
    await db.query("select kaya_decide($1,$2)", [
      l,
      JSON.stringify({
        op: "preview",
        requestId: crypto.randomUUID(),
        items: [{ id: c, version: 0, type: "note", note: "Test" }],
      }),
    ]);
    await db.exec("reset role");
    assert.equal(
      (
        await db.query(
          "select payload->>'demoOperator' operator_id from kaya_private.audit_events",
        )
      ).rows[0].operator_id,
      "1",
    );
    await db.exec(
      `set role authenticated;set request.headers='{"x-kaya-profile":"2"}'`,
    );
    assert.equal((await read()).user.role, "manager");
    await db.exec(`set test.uid='${a}'`);
    await assert.rejects(read());
    await db.exec(
      `set test.uid='${e}';set request.headers='{"x-kaya-profile":"1"}'`,
    );
    await assert.rejects(read());
    await db.exec(`set request.headers='{}'`);
    assert.equal((await read()).user.role, "executive");
    const second = crypto.randomUUID();
    await db.exec(`reset role;
      insert into auth.users values('${second}');
      insert into memberships(lender_id,user_id,role_name) values('${l}','${second}','executive');
      insert into kaya_private.demo_profiles values('${l}','${second}','${a}');
      set role authenticated;set test.uid='${second}';set request.headers='{"x-kaya-profile":"3"}'`);
    assert.equal((await read()).user.role, "field");
    await db.exec(`set request.headers='{"x-kaya-profile":"2"}'`);
    await assert.rejects(read());
    await db.exec(`set test.uid='${e}'`);
    assert.equal((await read()).user.role, "manager");
    await db.exec(
      `reset role;update memberships set active=false where user_id='${m}';set role authenticated;set request.headers='{"x-kaya-profile":"2"}'`,
    );
    await assert.rejects(read());
  } finally {
    await db.close();
  }
});
