// Test-mode adapter. No borrower details or automatic notifications leave Kaya.
import { requireRule as check, contact, today } from "./rules.mjs";
import { related, audit } from "./operations.mjs";
export async function requestTestLink(db, plan, loan, config, send = fetch) {
  check(
    /^rzp_test_[A-Za-z0-9]+$/.test(config.keyId) && !!config.keySecret,
    "Test credentials required",
  );
  check(
    plan.status === "Approved" &&
      plan.lender === loan.lender &&
      plan.items.some((a) => a.id === loan.id && a.type === "link"),
    "Missing approval",
  );
  check(config.gro?.trim(), "Grievance contact required");
  check(
    loan.amount > 0 && Number.isSafeInteger(loan.amount * 100),
    "Invalid balance",
  );
  const siblings = related(loan, db.cases);
  const events = siblings.flatMap((c) =>
    c.events.filter((e) => e.plan !== plan.id),
  );
  contact(
    { events, hold: siblings.some((c) => c.hold) ? "hold" : null },
    "link",
  );
  const ref =
    plan.id.replaceAll("-", "").slice(0, 22) +
    "-" +
    plan.items.findIndex((a) => a.id === loan.id && a.type === "link");
  const response = await send("https://api.razorpay.com/v1/payment_links", {
    method: "POST",
    headers: {
      Authorization: "Basic " + btoa(config.keyId + ":" + config.keySecret),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      reference_id: ref,
      currency: "INR",
      amount: loan.amount * 100,
      accept_partial: false,
      description: "Kaya test repayment",
      notify: { email: false, sms: false },
      reminder_enable: false,
    }),
  });
  check(response.ok, "Test payment provider refused request");
  const link = await response.json();
  check(
    link.id &&
      link.reference_id === ref &&
      link.amount === loan.amount * 100 &&
      link.currency === "INR" &&
      link.short_url,
    "Invalid test link",
  );
  return {
    id: link.id,
    ref,
    amount: link.amount,
    loan: loan.id,
    lender: loan.lender,
    plan: plan.id,
    message:
      "Test repayment " +
      link.short_url +
      " · Grievance redressal officer " +
      config.gro,
  };
}
export async function verifyTestEvent(raw, signature, secret) {
  check(secret && /^[0-9a-f]{64}$/i.test(signature), "Missing signature");
  const bytes = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    bytes.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  check(
    await crypto.subtle.verify(
      "HMAC",
      key,
      Uint8Array.from(signature.match(/../g), (h) => parseInt(h, 16)),
      bytes.encode(raw),
    ),
    "Invalid signature",
  );
  const event = JSON.parse(raw);
  check(event.event === "payment_link.paid", "Unexpected payment event");
  const link = event.payload.payment_link.entity,
    payment = event.payload.payment.entity;
  check(
    link.status === "paid" &&
      payment.status === "captured" &&
      link.currency === "INR" &&
      payment.currency === "INR" &&
      payment.id &&
      link.id &&
      link.amount_paid === link.amount &&
      link.amount_paid === payment.amount,
    "Unverified transaction",
  );
  return {
    link: link.id,
    ref: link.reference_id,
    payment: payment.id,
    paise: payment.amount,
  };
}
export async function reconcileTest(db, raw, signature, secret) {
  const e = await verifyTestEvent(raw, signature, secret);
  return applyVerifiedPayment(db, e);
}
export function applyVerifiedPayment(db, e) {
  const order = db.links?.find(
    (l) => l.id === e.link && l.ref === e.ref && l.amount === e.paise,
  );
  check(order, "Unknown payment link");
  if (order.payment === e.payment) return "Duplicate";
  check(
    !order.payment && !db.links.some((l) => l.payment === e.payment),
    "Payment conflict",
  );
  const c = db.cases.find(
    (c) => c.id === order.loan && c.lender === order.lender,
  );
  check(
    c &&
      Number.isSafeInteger(e.paise) &&
      e.paise > 0 &&
      Math.round(c.amount * 100) >= e.paise,
    "Balance discrepancy",
  );
  const before = c.amount,
    priorArrears = c.arrears,
    wasOpen = c.open;
  order.payment = e.payment;
  c.amount = (Math.round(c.amount * 100) - e.paise) / 100;
  if (c.arrears != null)
    c.arrears = Math.max(0, Math.round(c.arrears * 100) - e.paise) / 100;
  if (c.arrears === 0 || c.amount === 0) {
    c.arrears = c.principal = c.interest = c.fees = 0;
    c.open = false;
    c.agreement = c.awaiting = false;
    if (c.task?.status === "Scheduled") c.task.status = "Cancelled";
  } else {
    // A partial receipt carries no lender split between principal, interest and fees.
    delete c.principal;
    delete c.interest;
    delete c.fees;
  }
  c.payments.push({
    amount: e.paise / 100,
    date: today(),
    receipt: e.payment,
    ref: e.payment,
  });
  let left = e.paise;
  for (const p of [...c.promises].sort((a, b) => a.due.localeCompare(b.due))) {
    if (p.accounted) continue;
    const paid = Math.min(left, Math.round((p.amount - p.paid) * 100));
    p.paid = (Math.round(p.paid * 100) + paid) / 100;
    left -= paid;
  }
  c.version++;
  audit(
    db,
    { name: "Razorpay test", lender: c.lender, role: "system" },
    { type: "payment", id: c.id },
    "Applied",
    order.plan,
    {
      source: "Signed webhook",
      text: "Payment reconciled",
      changes: [
        { field: "Outstanding", before, after: c.amount },
        { field: "Arrears", before: priorArrears, after: c.arrears },
        { field: "Open", before: wasOpen, after: c.open },
      ].filter((x) => x.before !== x.after),
    },
  );
  return "Reconciled";
}
