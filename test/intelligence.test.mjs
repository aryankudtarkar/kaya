import { classify } from "../api/rules.mjs";
import { metrics, series } from "../src/answers.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
test("reviewed intake, isolation, archive cursor and L1/L2 approval", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon;create role authenticated;create schema auth;
create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid')::uuid$$;grant usage on schema auth to authenticated;`);
    for (const f of readdirSync("supabase/migrations").sort())
      await db.exec(readFileSync("supabase/migrations/" + f, "utf8"));
    const js = classify({
      dpd: 1,
      delays: 2,
      cibil: 520,
      ratio: 0.6,
      broken: 1,
      months: 58,
    });
    const sql = (
      await db.query("select kaya_private.rating(1,2,520,0.6,1,58) r")
    ).rows[0].r;
    assert.equal(js.score, 35);
    assert.equal(js.route, "Call");
    assert.equal(sql.score, js.score);
    assert.equal(sql.route, js.route);
    const [l, l2, m, v, f] = Array.from({ length: 5 }, () =>
      crypto.randomUUID(),
    );
    await db.exec(`insert into auth.users values ('${m}'),('${v}'),('${f}');
insert into lenders(id,name) values('${l}','A'),('${l2}','B');
insert into memberships(lender_id,user_id,role_name,manager_level) values ('${l}','${m}','manager',1),('${l}','${v}','manager',2),('${l}','${f}','field',null);
set role authenticated;set test.uid='${m}';`);
    const rpc = async (name, obj, tenant = l) =>
      (
        await db.query("select kaya_" + name + "($1,$2) as val", [
          tenant,
          typeof obj === "object" && obj ? JSON.stringify(obj) : obj,
        ])
      ).rows[0].val;
    const rows = Array.from({ length: 251 }, (_, i) => [
      "L-" + i,
      "Pune",
      "1000",
      "95",
      "2",
      i ? "500" : "",
      "0.6",
      "1",
      "60",
    ]);
    rows[0].push("Personal loan");
    const batch = { rows, op: "inspect", requestId: crypto.randomUUID() };
    const report = await rpc("intake", batch);
    assert.equal(report.summary.Review, 1);
    assert.equal(report.summary.Field, 250);
    await assert.rejects(rpc("intake", batch, l2));
    const apply = { ...batch, op: "import", reviewed: report.reviewed };
    await assert.rejects(rpc("intake", { ...apply, rows: rows.slice(1) }));
    await rpc("intake", apply);
    await rpc("intake", apply);
    assert.equal((await rpc("intake", batch)).errors.length, 251);
    assert.equal((await rpc("workspace", -1)).cases.length, 251);
    await assert.rejects(rpc("workspace", -1, l2));
    await assert.rejects(db.exec("select * from kaya_private.postings"));
    const r = await rpc("workspace", 0);
    const sync = async (refs = null, known = null) =>
      (await db.query("select kaya_sync($1,$2,$3) d", [l, refs, known])).rows[0]
        .d;
    const product = (await rpc("workspace", -1)).cases.find((c) => c.product);
    assert.equal(product.product, "Personal loan");
    assert.equal((await sync([product.id]))[0].product, product.product);
    const head = await sync();
    assert.equal(head.schedulerWarning, true);
    assert.equal(head.manifest.length, 251);
    assert.equal(head.cases, undefined);
    assert.deepEqual(await sync(null, head.revision), { unchanged: true });
    assert.deepEqual(
      (await sync(head.manifest.slice(0, 250).map(([id]) => id))).map(
        (c) => c.id,
      ),
      r.cases.map((c) => c.id),
    );
    await assert.rejects(sync(head.manifest.map(([id]) => id)));
    await assert.rejects(rpc("sync", null, l2));
    const delta = async () =>
      (
        await db.query("select kaya_sync($1,null,$2,$3,$4) d", [
          l,
          head.revision,
          head.logs[0].seq,
          head.audience,
        ])
      ).rows[0].d;
    assert.equal(r.portfolio.amount, 251000);
    assert.equal(r.cases.length, 250);
    assert.equal((await rpc("workspace", 250)).cases.length, 1);
    assert.ok(!JSON.stringify(r.cases).includes("L-100"));
    assert.ok(r.cases.every((c) => c.open === true && c.arrears === null));
    const item = {
      id: r.cases[0].id,
      type: "allocate",
      version: r.cases[0].version,
      note: "Review",
      owner: 3,
    };
    const id = await rpc("decide", {
      op: "preview",
      items: [item],
      requestId: crypto.randomUUID(),
    });
    const change = await delta();
    assert.equal(change.delta, true);
    assert.ok(
      change.logs.length > 0 &&
        change.logs.every((e) => e.seq > head.logs[0].seq),
    );
    await assert.rejects(rpc("decide", { op: "approve", id }), /Independent/);
    await db.exec(`set test.uid='${v}'`);
    assert.equal((await rpc("workspace", 0)).plans[0].id, id);
    await rpc("decide", { op: "approve", id });
    await db.exec(`reset role;insert into kaya_private.audit_events(lender_id,case_id,actor,event_type)
select '${l}',(select id from cases where owner_id is null limit 1),'${m}','test' from generate_series(1,2100);
set role authenticated;set test.uid='${v}';`);
    const first = await rpc("workspace", 0);
    assert.equal(first.logs.length, 2000);
    const rest = await rpc("history", first.logs.at(-1).seq);
    assert.equal(rest.length, 353);
    await db.exec(`set test.uid='${f}'`);
    assert.equal((await rpc("workspace", 0)).total, 1);
    assert.equal((await rpc("workspace", -1)).cases.length, 1);
    assert.equal((await rpc("history", null)).length, 3);
    await assert.rejects(rpc("intake", batch));
    const admin = crypto.randomUUID();
    await db.exec(`reset role;insert into auth.users values ('${admin}');insert into memberships(lender_id,user_id,role_name) values ('${l}','${admin}','executive');
insert into kaya_private.holidays values('${l}','2030-01-07');`);
    assert.equal(
      (
        await db.query(
          "select kaya_private.grace_day($1,'2030-01-04')::text val",
          [l],
        )
      ).rows[0].val,
      "2030-01-08",
    );
    await db.exec(`set role authenticated;set test.uid='${admin}'`);
    const prior = (await rpc("workspace", 0)).users.find(
      (x) => x.id === 3,
    ).allow;
    const edit = {
      op: "roles",
      prior,
      allow: ["visit"],
      label: "Restricted field",
      target: 3,
    };
    await rpc("restrict", edit);
    await assert.rejects(
      rpc("restrict", { ...edit, prior: ["visit"], allow: ["visit", "hold"] }),
    );
    assert.equal((await rpc("workspace", 0)).logs[0].type, "roles");
    await db.exec(`set test.uid='${f}'`);
    assert.equal((await rpc("workspace", 0)).logs.length, 3);
    await assert.rejects(
      rpc("decide", {
        op: "preview",
        requestId: crypto.randomUUID(),
        items: [{ ...item, type: "note", version: 1, note: "forbidden" }],
      }),
    );
    await db.exec(`reset role;
      insert into kaya_private.work(lender_id,case_id,promises)
      select lender_id,id,'[{"due":"2030-01-04","paid":0,"amount":200},{"due":"2030-01-04","paid":50,"amount":100}]'
      from cases where owner_id='${f}' on conflict(case_id) do update set promises=excluded.promises;
      insert into kaya_private.audit_events(lender_id,case_id,actor,event_type,payload)
      select lender_id,id,'${f}','promise','{"status":"Applied"}' from cases where owner_id='${f}';`);
    const tick = async (date) =>
      (await db.query("select kaya_private.settle_breaks($1,$2) n", [l, date]))
        .rows[0].n;
    assert.equal(await tick("2030-01-08"), 0);
    assert.equal(await tick("2030-01-09"), 1);
    assert.equal(await tick("2030-01-09"), 0);
    await db.exec("set role authenticated");
    const history = await rpc("history", null);
    assert.equal(history[0].actor, "Kaya scheduler");
    assert.equal(history[0].type, "escalate");
    await assert.rejects(tick("2030-01-09"));
    const borrower = crypto.randomUUID();
    const refs = r.cases.slice(0, 2).map((c) => c.id);
    await db.exec(
      `reset role;update kaya_private.loan_inputs set borrower_key='${borrower}' where case_id in (select id from public.cases where case_ref in ('${refs[0]}','${refs[1]}'));update public.cases set dpd=0 where case_ref in ('${refs[0]}','${refs[1]}');`,
    );
    const cure = async (b) =>
      (
        await db.query("select kaya_private.verify_cure($1,$2,$3,true,$4) n", [
          l,
          borrower,
          JSON.stringify(b),
          m,
        ])
      ).rows[0].n;
    await assert.rejects(cure({ [refs[0]]: 0 }));
    await assert.rejects(cure({ [refs[0]]: 0, [refs[1]]: 1 }));
    assert.equal(await cure({ [refs[0]]: 0, [refs[1]]: 0 }), 2);
    assert.equal(await cure({ [refs[0]]: 0, [refs[1]]: 0 }), 0);
    await db.exec("set role authenticated");
    await assert.rejects(cure({ [refs[0]]: 0, [refs[1]]: 0 }));
    // Seed a verified ledger only after the existing review and version assertions.
    const receipt = crypto.randomUUID();
    await db.exec(`reset role;
      insert into kaya_private.case_facts(lender_id,case_id,kind,effective_at)
      select lender_id,id,'opened','2025-01-01' from cases where lender_id='${l}';
      insert into kaya_private.case_facts(lender_id,case_id,kind,effective_at)
      select lender_id,id,'coverage','2025-12-30' from cases where lender_id='${l}';
      insert into kaya_private.case_facts(lender_id,case_id,kind,effective_at)
      select lender_id,id,'closed',now() from cases where case_ref='${refs[1]}';
      insert into kaya_private.postings select lender_id,id,'${receipt}','2025-12-01',12005,null from cases where case_ref='${refs[0]}';
      insert into kaya_private.postings select lender_id,id,gen_random_uuid(),'2025-12-02',105,'${receipt}' from cases where case_ref='${refs[0]}';`);
    await assert.rejects(
      db.exec(
        `insert into kaya_private.postings select lender_id,id,gen_random_uuid(),'2025-12-03',12005,'${receipt}' from cases where case_ref='${refs[0]}'`,
      ),
    );
    const direct = await db.query(
      "select sum(case when reversal_of is null then paise else -paise end) n from kaya_private.postings where lender_id=$1",
      [l],
    );
    await db.exec(`set role authenticated;set test.uid='${v}'`);
    const all = (await rpc("workspace", -1)).cases.map((c) => ({
      ...c,
      payments: c.payments ?? [],
    }));
    assert.equal(metrics(all).open.length, 250);
    const closed = all.find((c) => c.open === false);
    await assert.rejects(
      rpc("decide", {
        op: "preview",
        requestId: crypto.randomUUID(),
        items: [
          {
            id: closed.id,
            version: closed.version,
            type: "hold",
            reason: "Dispute",
            note: "test",
          },
        ],
      }),
      /Case closed/,
    );
    assert.equal(
      series(all, "2026-01-01", 1)[0].amount,
      Number(direct.rows[0].n) / 100,
    );
    await db.exec(
      `reset role;update cases set owner_id=null where owner_id='${f}';set role authenticated;set test.uid='${f}'`,
    );
    assert.deepEqual((await rpc("workspace", -1)).cases, []);
    assert.deepEqual(await sync([head.manifest[0][0]]), []);
    assert.equal((await delta()).delta, false);
    const feed = async (records) =>
      db.query("select kaya_private.import_verified($1,$2)", [
        l,
        JSON.stringify(records),
      ]);
    const latest = {
      kind: "balance",
      loan: "L-0",
      at: "2025-10-08T00:00Z",
      arrears: 10000,
      outstanding: 20000,
    };
    await assert.rejects(feed([latest]));
    await db.exec("reset role;select kaya_private.run_breaks()");
    await feed([
      latest,
      { ...latest, at: "2025-10-07T00:00Z", outstanding: 100000 },
      { kind: "coverage", month: "2025-11", loan: "L-0" },
      {
        kind: "receipt",
        posted: "2025-11-01",
        loan: "L-0",
        receipt: crypto.randomUUID(),
        paise: 120,
      },
    ]);
    await assert.rejects(feed([{ ...latest, at: "2099-01-01" }]));
    await db.exec("set role authenticated;set test.uid='" + v + "'");
    const updated = await sync(null, head.revision);
    assert.equal(updated.schedulerWarning, false);
    assert.equal(updated.portfolio.amount, 250200);
    const loan = (await rpc("workspace", -1)).cases.find(
      (c) => c.amount === 200,
    );
    assert.equal(loan.arrears, 100);
    assert.ok(loan.coverage.includes("2025-11"));
    assert.ok(loan.payments.some((p) => p.amount === 1.2));
    const file = {
      op: "inspect",
      requestId: crypto.randomUUID(),
      rows: Array.from({ length: 10000 }, (_, i) => [
        "bulk-" + i,
        ...rows[1].slice(1),
      ]),
    };
    const validation = await rpc("file", file);
    assert.equal(validation.summary.Field, 10000);
    const last = file.rows[9999];
    file.rows[9999] = file.rows[0];
    assert.match((await rpc("file", file)).errors[0], /Duplicate/);
    file.rows[9999] = last;
    const bad = { ...file, rows: [...file.rows.slice(0, 1000), rows[0]] };
    const invalid = await rpc("file", bad);
    assert.match(invalid.errors[0], /Batch 2/);
    await assert.rejects(
      rpc("file", { ...bad, op: "import", reviewed: invalid.reviewed }),
    );
    assert.equal((await sync()).total, 251);
    const save = {
      ...file,
      op: "import",
      reviewed: validation.reviewed,
    };
    assert.equal((await rpc("file", save)).rows, 10000);
    assert.equal((await rpc("file", save)).rows, 10000);
    const large = await sync();
    assert.equal(large.total, 10251);
    assert.equal(large.portfolio.amount, 10250200);
    assert.deepEqual(await sync(null, large.revision), { unchanged: true });
    assert.equal(
      (await sync(large.manifest.slice(-250).map(([id]) => id))).length,
      250,
    );
    await assert.rejects(
      rpc("file", { ...save, rows: bad.rows, reviewed: invalid.reviewed }),
      /Key conflict/,
    );
  } finally {
    await db.close();
  }
});
