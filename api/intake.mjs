import { parse } from "csv-parse/sync";
import { requireRule as check } from "./rules.mjs";
export const keys = [
  "id",
  "city",
  "amount",
  "dpd",
  "delays",
  "cibil",
  "ratio",
  "broken",
  "months",
];
export function intake(csv, lender, cases) {
  const [headers, ...rows] = parse(csv, {
    trim: true,
    skip_empty_lines: true,
    bom: true,
  });
  check(
    headers?.length === keys.length &&
      headers.every((v, i) => v === keys[i]) &&
      rows.length > 0,
    "Use the provided CSV template",
  );
  const ids = new Set(
    cases.filter((c) => c.lender === lender).map((c) => c.id),
  );
  return rows.map((row, i) => {
    const [id, city] = row,
      err = "Invalid data on row " + (i + 2);
    check(
      /^[A-Za-z0-9_-]{3,40}$/.test(id) && /^[a-zA-Z ]{2,40}$/.test(city),
      err,
    );
    check(!ids.has(id), "Duplicate loan on row " + (i + 2));
    ids.add(id);
    const c = {
      id,
      lender,
      city,
      open: true,
      owner: null,
      events: [],
      hold: null,
      version: 0,
      promises: [],
      payments: [],
    };
    for (const [j, k] of keys.entries())
      if (j >= 2) {
        check(row[j] === "" || /^\d+(?:\.\d+)?$/.test(row[j]), err);
        const v = row[j] === "" ? null : Number(row[j]);
        check(
          v == null ||
            (Number.isFinite(v) &&
              v >= 0 &&
              v <= 1e10 &&
              (k === "ratio"
                ? v <= 1 && /^(0(?:\.\d+)?|1(?:\.0+)?)$/.test(row[j])
                : Number.isSafeInteger(v))),
          err,
        );
        // Match PostgreSQL round(ratio * 1e6) even at a decimal tie.
        c[k] =
          k === "ratio" && v !== null && row[j].startsWith("0.")
            ? Math.floor((Number(row[j].slice(2, 9).padEnd(7, "0")) + 5) / 10) /
              1e6
            : v;
      }
    check(
      c.amount > 0 &&
        (c.dpd == null || c.dpd > 0) &&
        (c.cibil == null || (c.cibil >= 300 && c.cibil <= 900)),
      err,
    );
    return c;
  });
}
