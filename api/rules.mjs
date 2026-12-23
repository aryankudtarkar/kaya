export const weights = {
  dpd: 30,
  delays: 20,
  cibil: 15,
  ratio: 15,
  broken: 15,
  months: 5,
};
export const actions = {
  manager: ["allocate", "hold", "release", "import", "investigate", "ack"],
  executive: ["roles", "ack"],
  field: [
    "visit",
    "promise",
    "link",
    "note",
    "hold",
    "follow",
    "resolve",
    "ack",
  ],
  caller: [
    "call",
    "promise",
    "link",
    "note",
    "hold",
    "follow",
    "resolve",
    "ack",
  ],
};
export function requireRule(ok, message = "Access denied") {
  if (!ok) throw new Error(message);
}
export const visible = (user, c) =>
  Object.hasOwn(actions, user.role) &&
  user.lender === c.lender &&
  (["manager", "executive"].includes(user.role) || c.owner === user.id);
export const routeFor = (score, review = false) =>
  review || score == null
    ? "Review"
    : score < 35
      ? "Digital"
      : score < 65
        ? "Call"
        : "Field";
export function classify(c) {
  const missing = Object.keys(weights).filter((k) => c[k] == null);
  // 120 million units per point keep every fraction exact at six ratio decimals.
  const unit = 120000000;
  const points = {
    dpd: Math.min(90, c.dpd) * 40000000,
    delays: Math.min(5, c.delays) * 480000000,
    cibil: Math.min(600, 900 - c.cibil) * 3000000,
    ratio: Math.round(c.ratio * 1e6) * 1800,
    broken: Math.min(2, c.broken) * 900000000,
    months: Math.max(0, 60 - c.months) * 10000000,
  };
  let earned = 0,
    max = 0;
  const contributions = {};
  for (const [key, weight] of Object.entries(weights)) {
    if (missing.includes(key)) continue;
    earned += points[key];
    max += weight;
    if (key !== "cibil")
      contributions[key] = {
        weight,
        points: Math.round((points[key] * 10) / unit) / 10,
      };
  }
  const score = max ? Math.round((earned * 100) / (unit * max)) : null;
  const review = missing.includes("cibil") || missing.length >= 2;
  const route = routeFor(score, review);
  const bucket =
    c.npa || c.dpd > 90
      ? "NPA"
      : c.dpd == null
        ? "Unknown"
        : c.dpd > 60
          ? "SMA-2"
          : c.dpd > 30
            ? "SMA-1"
            : "SMA-0";
  return { score, route, missing, bucket, contributions };
}
export const ist = (time = Date.now()) =>
  new Date(time + 19800000).toISOString();
export const today = () => ist().slice(0, 10);
export function contact(c, type, now = Date.now()) {
  requireRule(!c.hold, "Contact blocked by " + c.hold);
  const date = ist(now),
    hour = Number(date.slice(11, 13));
  requireRule(hour >= 8 && hour < 19, "Contact hours are 8 am to 7 pm IST");
  const events = c.events.filter((e) => e.type === type);
  const count = events.filter(
    (e) => ist(e.time).slice(0, 10) === date.slice(0, 10),
  ).length;
  requireRule(count < (type === "call" ? 2 : 1), "Daily contact limit reached");
  if (type === "link")
    requireRule(
      events.filter((e) => e.time > now - 7 * 86400000).length < 3,
      "Weekly nudge limit reached",
    );
}
export function grace(p, holidays = []) {
  const d = new Date(p.due);
  do {
    d.setUTCDate(d.getUTCDate() + 1);
  } while (
    [0, 6].includes(d.getUTCDay()) ||
    holidays.includes(d.toISOString().slice(0, 10))
  );
  return d.toISOString().slice(0, 10);
}
export function promiseStatus(p, date = today(), holidays = []) {
  if (p.paid >= p.amount) return "Kept";
  return date > grace(p, holidays)
    ? "Broken"
    : p.paid > 0
      ? "Partly kept"
      : date >= p.due
        ? "Pending confirmation"
        : "Open";
}
