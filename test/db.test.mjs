import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
test("Postgres migration isolates lenders and owners and denies client writes", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$ select current_setting('test.uid')::uuid $$;
 grant usage on schema auth to authenticated;`);
    await db.exec(
      readFileSync("supabase/migrations/202612160001_foundation.sql", "utf8"),
    );
    const [a, b, u, v] = Array.from({ length: 4 }, () => crypto.randomUUID());
    await db.exec(`insert into auth.users values ('${u}'),('${v}');
 insert into lenders(id,name) values ('${a}','A'),('${b}','B');
 insert into memberships(lender_id,user_id,role_name) values ('${a}','${u}','field'),('${a}','${v}','manager');
 insert into cases(lender_id,owner_id,city,outstanding_paise) values ('${a}','${u}','Pune',10),('${a}',null,'Delhi',20),('${b}',null,'Mumbai',30);
 set role authenticated;set test.uid='${u}';`);
    assert.deepEqual((await db.query("select city from cases")).rows, [
      { city: "Pune" },
    ]);
    await assert.rejects(
      db.exec("update cases set owner_id=null"),
      /permission denied/,
    );
    await assert.rejects(
      db.exec("select * from kaya_private.loan_inputs"),
      /permission denied/,
    );
    await db.exec(`set test.uid='${v}'`);
    assert.equal((await db.query("select city from cases")).rows.length, 2);
    await db.exec("reset role");
    await db.exec(
      `update memberships set active=false where user_id='${v}';set role authenticated;`,
    );
    assert.equal((await db.query("select * from cases")).rows.length, 0);
    await db.exec("reset role; set role anon");
    await assert.rejects(db.exec("select * from cases"), /permission denied/);
    await db.exec("reset role");
    assert.equal(
      (
        await db.query(
          "select * from pg_tables where schemaname in ('public','kaya_private') and rowsecurity",
        )
      ).rows.length,
      6,
    );
    await assert.rejects(
      db.exec("delete from kaya_private.audit_events"),
      /append-only/,
    );
  } finally {
    await db.close();
  }
});
