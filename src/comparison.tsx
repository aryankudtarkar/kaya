import { CollectionPlot, plotGeometry, colors } from "./CollectionPlot";
import { useState } from "react";
import { calculate, type Spec } from "./calculator";
import { displayDate, rupee, type Loan, type Tools } from "./domain";
import { Evidence } from "./results";
export function Comparison({
  spec,
  rows,
  t,
  update,
}: {
  spec: Spec;
  rows: Loan[];
  t: Tools;
  update: (s: Spec) => void;
}) {
  const [cursor, move] = useState<number>(),
    [expanded, expand] = useState(false),
    style = spec.style ?? "Lines",
    [drill, pick] = useState<number>();
  let data: ReturnType<typeof calculate>;
  try {
    data = calculate(rows, spec);
  } catch (e) {
    return <p role="alert">{(e as Error).message}</p>;
  }
  const { ticks, groups } = data;
  const fmt = (n: number | null) =>
    n === null ? "Unavailable" : spec.rate ? n + "%" : rupee(n);
  const geometry = plotGeometry(data, style, spec.rate);
  const { hi, values } = geometry;
  const index = Math.min(cursor ?? ticks.length - 1, ticks.length - 1);

  const period = ticks[index];
  const caption =
    spec.grain === "Weekly"
      ? period +
        " – " +
        new Date(Math.min(Date.parse(spec.to), Date.parse(period) + 518400000))
          .toISOString()
          .slice(0, 10)
      : period;
  return (
    <article className={"comparison" + (expanded ? " widePlot" : "")}>
      <small>
        Net collections {spec.rate ? "as a share of current outstanding" : ""} ·{" "}
        {displayDate(spec.from)} – {displayDate(spec.to)} IST{" "}
        {spec.excludeNpa ? " · Excluding NPA" : ""}
      </small>
      <div className="pills">
        {groups.map((g, i) => (
          <button
            key={g.city}
            className="btn"
            style={{ color: colors[i] }}
            onClick={() => pick(drill === i ? undefined : i)}
          >
            {i ? "┄" : "━"} {g.city} · {fmt(g.total)}
          </button>
        ))}
      </div>
      <div className="pills">
        {(["Daily", "Weekly", "Monthly"] as const).map((grain) => (
          <button
            key={grain}
            aria-pressed={spec.grain === grain}
            onClick={() => {
              move(undefined);
              update({ ...spec, grain });
            }}
          >
            {grain}
          </button>
        ))}
        <button
          aria-pressed={spec.cumulative}
          onClick={() => update({ ...spec, cumulative: !spec.cumulative })}
        >
          Cumulative
        </button>
      </div>
      {values.length > 0 && (
        <>
          <div className="row wrap">
            <small>{fmt(hi)}</small>
            <div className="pills">
              {(spec.rate
                ? ["Lines", "Bars"]
                : ["Lines", "Bars", "Stacked"]
              ).map((label) => (
                <button
                  key={label}
                  aria-pressed={label === style}
                  onClick={() =>
                    update({ ...spec, style: label as Spec["style"] })
                  }
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <CollectionPlot
            data={data}
            geometry={geometry}
            index={index}
            move={move}
            inspect={() => pick(-1)}
            fmt={fmt}
          />
          <div className="row">
            <small>{ticks[0]}</small>
            <small>{ticks.at(-1)}</small>
          </div>
          <input
            type="range"
            aria-label="Inspect period"
            min={0}
            max={ticks.length - 1}
            value={index}
            onChange={(e) => move(+e.target.value)}
          />
          <button
            className="textAction"
            onClick={() => pick(-1)}
            aria-live="polite"
          >
            {caption} ·{" "}
            {groups.map((g) => g.city + " " + fmt(g.values[index])).join(" · ")}{" "}
            ↗
          </button>
        </>
      )}
      {groups.map(
        (g) =>
          g.missing.length > 0 && (
            <small key={g.city}>
              {g.city} · Missing {g.missing.join(", ")}
            </small>
          ),
      )}
      <details>
        <summary>Calculator and data</summary>
        <p>
          Signed receipts in paise, grouped by posting date and deduplicated by
          receipt ID. Weekly intervals start on the first date. Gaps are
          unknown.
          {spec.rate
            ? " Each total is divided by current outstanding, not opening arrears."
            : ""}
        </p>
        {groups.map((g) => (
          <small key={g.city}>
            {g.city} · {g.cases.length} cases · {g.receipts.length} receipts ·
            outstanding {rupee(g.balance)}
          </small>
        ))}
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Period</th>
                {groups.map((g) => (
                  <th key={g.city}>{g.city}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ticks.map((v, i) => (
                <tr key={v}>
                  <td>{v}</td>
                  {groups.map((g) => (
                    <td key={g.city}>{fmt(g.values[i])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <div className="pills">
        <button className="btn" onClick={() => expand(!expanded)}>
          {expanded ? "Restore" : "Expand chart"}
        </button>
      </div>
      {drill !== undefined && (
        <>
          <h2>{drill < 0 ? "Receipts · " + period : groups[drill].city}</h2>
          <Evidence
            t={t}
            rows={
              drill < 0
                ? groups.flatMap((g) =>
                    g.cases.filter((c) =>
                      g.receipts.some(
                        (r) =>
                          r.id === c.id &&
                          r.date >=
                            (period.length === 7 ? period + "-01" : period) &&
                          (!ticks[index + 1] || r.date < ticks[index + 1]),
                      ),
                    ),
                  )
                : groups[drill].cases
            }
          />
        </>
      )}
    </article>
  );
}
