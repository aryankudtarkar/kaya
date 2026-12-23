// Keep the public illustration reproducible and isolated from lender accounts.
import { openStore } from "../api/store.mjs";
import { users } from "../api/data.mjs";
import { writeFileSync } from "node:fs";
Date.now = () => Date.parse("2026-12-17T10:30:00Z");
const { cases } = openStore(":memory:").execute(users[0], { op: "read" });
const cities = ["Pune", "Mumbai"].map((city) => {
  const rows = cases.filter((c) => c.city === city);
  const totals = new Map();
  for (const { payments } of rows)
    for (const { date, amount } of payments)
      if (date >= "2026-10-01" && date <= "2026-11-30")
        totals.set(date, (totals.get(date) || 0) + Math.round(amount * 100));
  return {
    city,
    daily: [...totals].sort().map(([date, n]) => [date, n / 100]),
  };
});
const agents = users
  .filter((u) => u.role === "field")
  .map(({ id, name, role }) => ({ id, name, role }));
const existing = cases
  .filter((c) => c.route === "Field" && c.owner != null)
  .map((c) => ({ owner: c.owner }));
const field = cases
  .filter((c) => c.route === "Field" && !c.owner && !c.hold && !c.contactHold)
  .map(({ id, city, arrears, dpd, score }) => ({
    id,
    city,
    arrears,
    dpd,
    score,
    route: "Field",
  }))
  .sort((a, b) => b.score - a.score);
const loan = cases.find(
  (c) =>
    c.route === "Field" &&
    c.owner === 1 &&
    !c.contactHold &&
    !c.promises.length,
);
const visit = {
  id: loan.id,
  city: loan.city,
  arrears: loan.arrears,
  amount: Math.round(loan.arrears / 200) * 100,
};
writeFileSync(
  "src/tour-data.json",
  JSON.stringify({ visit, cities, field, agents, existing }, null, 2) + "\n",
);
console.log(
  cities.map((c) => c.daily.reduce((sum, [, n]) => sum + n, 0)),
  field.length,
  field.slice(0, 2),
);
