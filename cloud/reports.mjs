import { dimensions, measures, report } from "../src/analysis.ts";
import { day } from "../src/domain.ts";

// Never accept amounts, owners or role assertions from the browser.
export async function checkedReport(input, sync) {
  const { spec, refs } = input;
  if (
    !Array.isArray(refs) ||
    !refs.length ||
    refs.length > 10000 ||
    !spec ||
    !measures.includes(spec.metric) ||
    !dimensions.includes(spec.group) ||
    !["sum", "count", "average", "median"].includes(spec.op) ||
    !["Lines", "Bars", "Heatmap", "Table", "Histogram", "Scatter"].includes(
      spec.plot,
    )
  )
    throw Error("Invalid analysis");
  const { metric, group, op, plot, from, to } = spec;
  const current = ["outstanding", "arrears", "cases", "DPD", "score"].includes(
    metric,
  );
  const valid = (d) =>
    typeof d === "string" &&
    /^\d{4}-\d\d-\d\d$/.test(d) &&
    new Date(d).toISOString().slice(0, 10) === d;
  if (
    current
      ? from !== "" || to !== ""
      : !valid(from) ||
        !valid(to) ||
        from > to ||
        to > day() ||
        Date.parse(to) - Date.parse(from) > 730 * 86400000
  )
    throw Error("Invalid period");
  const versions = new Map(refs);
  if (
    versions.size !== refs.length ||
    refs.some(
      ([id, v]) =>
        typeof id !== "string" ||
        !/^[-a-f0-9]{36}$/i.test(id) ||
        !Number.isSafeInteger(v),
    )
  )
    throw Error("Invalid selection");
  const snapshot = await sync(null);
  const team = ["manager", "executive"].includes(snapshot.user.role);
  if ((group === "agent" || spec.allTeamMetrics) && !team)
    throw Error("Restricted group");
  const items = [];
  for (let i = 0; i < refs.length; i += 250) {
    const batch = refs.slice(i, i + 250).map(([id]) => id);
    const loans = await sync(batch);
    for (const c of loans) {
      if (
        !batch.includes(c.id) ||
        !versions.has(c.id) ||
        versions.get(c.id) !== c.version
      )
        throw Error("Scope changed");
      versions.delete(c.id);
      items.push({
        ...c,
        payments: c.payments ?? [],
        bucket:
          c.npa || c.dpd > 90
            ? "NPA"
            : c.dpd == null
              ? "Unknown"
              : c.dpd > 60
                ? "SMA-2"
                : c.dpd > 30
                  ? "SMA-1"
                  : "SMA-0",
      });
    }
  }
  if (versions.size) throw Error("Incomplete scope");
  const a = {
    metric,
    group,
    op,
    plot,
    from,
    to,
    previous: spec.previous === true,
  };
  const run = (m) => report(items, { ...a, metric: m }, snapshot.users, true);
  const reports = [run(metric)];
  if (
    spec.allTeamMetrics === true &&
    group === "agent" &&
    metric === "collections"
  )
    reports.push(run("collections per case"), run("promises kept"));
  return reports;
}
