import { contact, visible } from "./rules.mjs";
import { audit, related, roleActions, policy } from "./operations.mjs";
import { users } from "./data.mjs";
// The local simulator never contacts a person or a provider.
export function dispatch(db, now = Date.now()) {
  for (const j of db.outbox ?? []) {
    if (j.status !== "Queued") continue;
    const c = db.cases.find((c) => c.lender === j.lender && c.id === j.loan);
    const u = users.find((u) => u.id === j.actor && u.lender === j.lender);
    const p = db.plans.find(
      (p) => p.id === j.plan && p.lender === j.lender && p.by === j.actor,
    );
    let reason = "";
    try {
      if (
        !c ||
        !u ||
        !visible(u, c) ||
        !roleActions(db, u).includes("link") ||
        p?.status !== "Approved" ||
        p.policy !== policy ||
        !p.items.some((a) => a.id === j.loan && a.type === "link") ||
        c.version !== j.version ||
        now - j.created >= 900000 ||
        c.amount <= 0
      )
        throw Error("Approval or case changed");
      const group = related(c, db.cases);
      contact(
        {
          hold: group.find((d) => d.hold)?.hold,
          events: group.flatMap((d) => d.events.filter((e) => e.plan !== p.id)),
        },
        "link",
        now,
      );
      (db.links ??= []).push({
        id: "plink_test_" + j.id,
        ref: j.id,
        plan: j.plan,
        loan: j.loan,
        lender: j.lender,
        amount: Math.round(c.amount * 100),
      });
      j.status = "Simulated";
    } catch (e) {
      j.status = "Blocked";
      reason = e.message;
    }
    audit(
      db,
      { role: "system", name: "Payment simulator", lender: j.lender },
      { id: j.loan, type: "link" },
      j.status,
      j.plan,
      {
        reason,
        source: "Simulation",
        text: j.status + " link request · no message sent",
      },
    );
  }
}
