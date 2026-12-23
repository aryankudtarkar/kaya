import { dispatch } from "./dispatch.mjs";
import { verifyTestEvent, applyVerifiedPayment } from "./payment-test.mjs";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { seed } from "./data.mjs";
import { run, snapshot } from "./engine.mjs";
import { migrateDemo, tick, recordFailure } from "./operations.mjs";
const digest = (previous, json) =>
  createHash("sha256")
    .update(previous + "\n" + json)
    .digest("hex");
export function openStore(path = ".local/portfolio-v4.db") {
  mkdirSync(".local", { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`pragma busy_timeout=5000;
 create table if not exists store(id integer primary key,data text not null);
 create table if not exists evidence(seq integer primary key,event text not null,hash text not null);
 create trigger if not exists frozen_update before update on evidence begin select raise(abort,'Immutable evidence');end;
 create trigger if not exists frozen_delete before delete on evidence begin select raise(abort,'Immutable evidence');end;
 create table if not exists receipts(id text primary key,actor integer not null,request text not null,result text);`);
  if (!db.prepare("select 1 from store where id=1").get())
    db.prepare("insert or ignore into store values(1,?)").run(
      JSON.stringify(seed()),
    );
  const append = db.prepare("insert into evidence(event,hash) values(?,?)");
  function verify() {
    let previous = "";
    for (const row of db
      .prepare("select * from evidence order by seq")
      .iterate()) {
      previous = digest(previous, row.event);
      if (row.hash !== previous) throw Error("Audit integrity check failed");
    }
    return previous;
  }
  verify();
  function execute(user, input) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const state = JSON.parse(
        db.prepare("select data from store where id=1").get().data,
      );
      const first = ![2, 3, 4].includes(state.schema),
        upgrade = !(state.schema >= 3);
      migrateDemo(state);
      if (!first) {
        // Serve audit history from the protected event table, never a mutable cached copy.
        state.logs = db
          .prepare("select seq,event,hash from evidence order by seq desc")
          .all()
          .map((row) => ({
            ...JSON.parse(row.event),
            seq: row.seq,
            hash: row.hash,
          }));
      }
      const previous = first ? 0 : state.logs.length;
      tick(state);
      if (!user && input.op === "tick") dispatch(state);
      if (!user && input.op === "verified")
        applyVerifiedPayment(state, input.event);
      let result, error;
      if (user && !["demo", "read"].includes(input.op)) {
        const key = input.requestId;
        if (key && !/^[a-zA-Z0-9-]{12,64}$/.test(key))
          throw Error("Invalid request identifier");
        const seen =
          key && db.prepare("select * from receipts where id=?").get(key);
        const request = digest("", JSON.stringify(input));
        try {
          if (seen) {
            if (seen.actor !== user.id || seen.request !== request)
              throw Error("Request identifier reused");
            result = seen.result;
          } else {
            // Isolate failed commands, including multi-step operations.
            const working = structuredClone(state);
            result = run(working, user, input);
            Object.assign(state, working);
          }
        } catch (e) {
          error = e.code ? "Malformed CSV. Check the template." : e.message;
          recordFailure(state, user, input, e);
        }
        if (key && !seen && !error)
          db.prepare("insert into receipts values(?,?,?,?)").run(
            key,
            user.id,
            request,
            result,
          );
      }
      const count = state.logs.length - previous;
      let hash =
        db.prepare("select hash from evidence order by seq desc limit 1").get()
          ?.hash || "";
      for (let i = count - 1; i >= 0; i--) {
        const event = state.logs[i],
          json = JSON.stringify(event);
        hash = digest(hash, json);
        event.seq = Number(append.run(json, hash).lastInsertRowid);
        event.hash = hash;
      }
      if (upgrade || count)
        db.prepare("update store set data=? where id=1").run(
          JSON.stringify({ ...state, logs: [] }),
        );
      db.exec("COMMIT");
      return user ? { ...snapshot(state, user), result, error } : null;
    } catch (e) {
      if (db.isTransaction) db.exec("ROLLBACK");
      throw e;
    }
  }
  return {
    execute: (user, input) => {
      if (!user && input.op !== "tick") throw Error("System operation denied");
      return execute(user, input);
    },
    payment: async (raw, signature, secret) => {
      const event = await verifyTestEvent(raw, signature, secret);
      execute(null, { op: "verified", event });
    },
    verify,
    close: () => db.close(),
  };
}
