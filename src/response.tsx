import { useRef, useState, useEffect } from "react";
import { Picker } from "@/components/ui/Picker";
import { stamp, rupee, type Loan, type Tools } from "./domain";
import { fmt, type Report, type Analysis } from "./analysis";
import { formats, output } from "./reportExport";
import { Evidence } from "./results";
import { Copy, ArrowUpRight, Download, X } from "lucide-react";
import {
  useFloating,
  useHover,
  useFocus,
  useDismiss,
  useInteractions,
  autoUpdate,
  offset,
  flip,
  shift,
  safePolygon,
  FloatingPortal,
} from "@floating-ui/react";

export function DataView({
  r,
  change,
}: {
  r: Report;
  change?: (style: Report["plot"]) => void;
}) {
  const { keys, values, columns, plot, unit } = r;
  const max = Math.max(
    1,
    ...values
      .flat()
      .filter((n): n is number => n != null)
      .map(Math.abs),
  );
  const w = 640 / keys.length;
  const scale = (v: number) => 112 - (v / max) * 88;
  const heat = plot === "Heatmap";
  const negative = values.some((row) => row.some((v) => v != null && v < 0));
  const y = (v: number) => (negative ? scale(v) : 190 - (v / max) * 165);
  const base = y(0);
  const scatter = plot === "Scatter",
    xMax = Math.max(1, ...values.map((row) => row[0] || 0)),
    yMax = Math.max(1, ...values.map((row) => Math.abs(row[1] || 0)));
  const table = (
    <div className="dataMatrix" tabIndex={0}>
      <table>
        <thead>
          <tr>
            <th>Group</th>
            {columns.map((col) => (
              <th key={col}>{col}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {keys.map((k, i) => (
            <tr key={k}>
              <th scope="row">{k}</th>
              {values[i].map((v, j) => (
                <td
                  key={j}
                  style={
                    heat && v != null
                      ? {
                          backgroundColor:
                            "rgba(36,92,227," + Math.abs(v / max) * 0.33 + ")",
                        }
                      : {}
                  }
                >
                  {fmt(v, unit)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  return (
    <article className="reportView">
      <div className="row wrap">
        <strong>{r.title}</strong>
        {change && (
          <Picker
            aria-label="Chart type"
            value={plot}
            onChange={(e) => change(e.target.value as Report["plot"])}
          >
            {[
              ...(columns[0] === "Current outstanding"
                ? ["Scatter"]
                : ["Bars", "Lines"]),
              ...(r.title.startsWith("Distribution") ? ["Histogram"] : []),
              "Heatmap",
              "Table",
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </Picker>
        )}
      </div>
      <small>
        {r.period} · {columns.join(" / ")}
      </small>
      {!heat && plot !== "Table" && keys.length > 1 && (
        <svg role="img" aria-label={r.title} viewBox="0 0 700 244">
          {[0, 0.5, 1].map((n) => (
            <path key={n} stroke="#e3e9f3" d={"M30 " + y(n * max) + " H670"} />
          ))}
          <path stroke="#91a1b9" d={"M30 " + base + " H670"} />
          {scatter
            ? values.map(
                ([x, v], i) =>
                  x != null &&
                  v != null && (
                    <circle
                      key={i}
                      cx={30 + (x / xMax) * 635}
                      cy={y((v * max) / yMax)}
                      r="6"
                      fill="#245ce3"
                      opacity=".78"
                    >
                      <title>
                        {keys[i] + " · " + fmt(x, unit) + " / " + fmt(v, unit)}
                      </title>
                    </circle>
                  ),
              )
            : columns.map((col, j) => (
                <g key={col} fill={j % 2 ? "#7655bf" : "#245ce3"}>
                  {values.map((row, i) => {
                    const v = row[j],
                      x = 30 + (i + 0.5) * w,
                      prev = values[i - 1]?.[j];
                    if (v == null) return null;
                    const tip = (
                      <title>
                        {keys[i] + " · " + col + " · " + fmt(v, unit)}
                      </title>
                    );
                    return plot === "Lines" ? (
                      <g key={i}>
                        {prev != null && (
                          <line
                            x1={x - w}
                            y1={y(prev)}
                            x2={x}
                            y2={y(v)}
                            stroke={j % 2 ? "#7655bf" : "#245ce3"}
                            strokeWidth={2}
                          />
                        )}
                        <circle cx={x} cy={y(v)} r={3}>
                          {tip}
                        </circle>
                      </g>
                    ) : (
                      <rect
                        key={i}
                        x={x - w * 0.38 + (j * w * 0.76) / columns.length}
                        y={Math.min(y(v), base)}
                        width={(w * 0.74) / columns.length}
                        height={Math.abs(y(v) - base)}
                        rx={2}
                      >
                        {tip}
                      </rect>
                    );
                  })}
                </g>
              ))}
          {scatter ? (
            <text x="350" y="230" textAnchor="middle">
              Current outstanding → · Net collections ↑
            </text>
          ) : (
            keys.map(
              (k, i) =>
                i % Math.ceil(keys.length / 5) === 0 && (
                  <text
                    key={k}
                    x={Math.min(640, Math.max(58, 30 + (i + 0.5) * w))}
                    y="225"
                    textAnchor="middle"
                    fontSize={14}
                  >
                    {k.slice(0, 14)}
                  </text>
                ),
            )
          )}
        </svg>
      )}
      {heat || plot === "Table" || keys.length <= 6 ? (
        table
      ) : (
        <details>
          <summary>View {keys.length} rows</summary>
          {table}
        </details>
      )}
      <small>{r.formula}</small>
    </article>
  );
}

export async function verify(t: Tools, rows: Loan[]) {
  const data = await t.api({ op: "read" });
  const index = new Map(data?.cases.map((c) => [c.id, c]));
  if (
    !data ||
    data.user.id !== t.data.user.id ||
    data.user.role !== t.data.user.role ||
    JSON.stringify(data.allowed) !== JSON.stringify(t.data.allowed) ||
    rows.some((c) => !index.has(c.id) || c.version !== index.get(c.id)?.version)
  )
    throw Error("Access or records changed. Refresh and ask again.");
  return rows.map((c) => index.get(c.id)!);
}
type Props = {
  t: Tools;
  r: Report;
  rows: Loan[];
  filter: string;
  time: number;
  analysis?: Analysis;
  range?: string[];
  arrearsOnly?: boolean;
};
function records(
  rows: Loan[],
  a?: Analysis,
  range?: string[],
  arrearsOnly = false,
) {
  let from = a?.from || range?.[0] || "";
  if (a?.previous) {
    const d = new Date(a.from);
    d.setUTCMonth(d.getUTCMonth() - 3);
    from = d.toISOString().slice(0, 10);
  }
  const to = a?.to || range?.[1] || "9999";
  const inside = (date: string) => date >= from && date <= to;
  const data: (string | number | null)[][] = [
    ["Case", "Version", "Source", "Date", "Reference", "Value"],
  ];
  for (const c of rows) {
    if (
      range ||
      a?.metric.includes("collection") ||
      a?.metric.includes("recovered")
    ) {
      for (const p of c.payments)
        if (inside(p.date))
          data.push([
            c.id,
            c.version,
            p.reversal ? "Reversal" : "Receipt",
            p.date,
            p.receipt || null,
            p.amount,
          ]);
    } else if (a?.metric.includes("promise") || a?.metric.endsWith("rate")) {
      for (const p of c.promises)
        if (
          inside(p.due) &&
          (a.metric !== "broken promises" || p.status === "Broken") &&
          (a.metric !== "promises kept" || p.status === "Kept") &&
          (!a.metric.endsWith("rate") || ["Kept", "Broken"].includes(p.status))
        )
          data.push([c.id, c.version, "Promise", p.due, p.status, p.amount]);
    } else if (a?.metric === "calls" || a?.metric === "visits") {
      for (const e of c.events) {
        const date =
          e.date || new Date(e.time + 19800000).toISOString().slice(0, 10);
        if (e.type + "s" === a.metric && inside(date))
          data.push([c.id, c.version, e.type, date, e.result || null, null]);
      }
    } else
      data.push([
        c.id,
        c.version,
        c.city,
        null,
        c.route,
        a?.metric === "DPD"
          ? c.dpd
          : arrearsOnly || a?.metric === "arrears"
            ? (c.arrears ?? null)
            : a?.metric === "score"
              ? c.score
              : c.amount,
      ]);
  }
  return data;
}
import { clickedBackdrop } from "./motion";
export function Citation({
  t,
  r,
  rows,
  filter,
  time,
  analysis,
  range,
  arrearsOnly,
  n,
}: { n: number } & Props) {
  const [open, set] = useState(false),
    [source, show] = useState<Loan[]>();
  const dialog = useRef<HTMLDialogElement>(null);
  const { refs, floatingStyles, context } = useFloating({
    open,
    onOpenChange: set,
    whileElementsMounted: autoUpdate,
    middleware: [offset(7), flip(), shift({ padding: 12 })],
  });
  const { getReferenceProps, getFloatingProps } = useInteractions([
    useHover(context, { handleClose: safePolygon(), mouseOnly: true }),
    useFocus(context),
    useDismiss(context),
  ]);
  const name = n === 1 ? r.title : "Calculation";
  const view = async () => {
    set(false);
    try {
      const current = await verify(t, rows);
      show(current);
      dialog.current?.showModal();
    } catch (e) {
      t.say((e as Error).message);
    }
  };
  const data = source ? records(source, analysis, range, arrearsOnly) : [];
  const plainCases = !analysis && !range;
  const headers = plainCases
    ? [
        "Case",
        "Version",
        "City",
        "Date",
        "Route",
        arrearsOnly ? "Arrears" : "Outstanding",
      ]
    : data[0];
  const columns = plainCases ? [0, 2, 4, 5, 1] : [0, 2, 3, 5, 4, 1];
  return (
    <>
      <button
        className="cite"
        ref={refs.setReference}
        aria-label={"Source " + n + " · " + name}
        {...getReferenceProps({ onClick: view })}
      >
        {n}
      </button>
      {open && (
        <FloatingPortal>
          <button
            className="sourcePreview"
            ref={refs.setFloating}
            style={floatingStyles}
            {...getFloatingProps({ onClick: view })}
          >
            <b>
              {name} <ArrowUpRight size={16} />
            </b>
            <span>
              {filter} · {rows.length} cases
            </span>
            <span>{r.period}</span>
            <span>{r.formula}</span>
            <strong>Inspect evidence</strong>
          </button>
        </FloatingPortal>
      )}
      <dialog
        ref={dialog}
        aria-label={"Evidence · " + name}
        className="sourceDialog"
        onClick={(e) => {
          if (clickedBackdrop(e)) e.currentTarget.close();
        }}
        onClose={() => {
          show(undefined);
          (refs.domReference.current as HTMLElement)?.focus({
            preventScroll: true,
          });
        }}
      >
        {source && (
          <>
            <button
              className="btn"
              style={{ float: "right" }}
              aria-label="Close evidence"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
            <h2>{name}</h2>
            <strong>{r.answer}</strong>
            <p>
              {filter} · {r.period}
              {r.period !== stamp(time) + " IST" &&
                " · " + stamp(time) + " IST"}
            </p>
            <p>{r.formula}</p>
            {n === 2 && <DataView r={{ ...r, plot: "Table" }} />}
            <details open={n === 1}>
              <summary>{data.length - 1} source records</summary>
              <div
                className="dataMatrix"
                role="region"
                aria-label="Source records"
                tabIndex={0}
              >
                <table className="sourceRows">
                  <thead>
                    <tr>
                      {columns.map((j) => (
                        <th key={j} scope="col">
                          {headers[j]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.slice(1, 501).map((row, i) => (
                      <tr key={i}>
                        {columns.map((j) => (
                          <td key={j} data-field={headers[j]}>
                            {j === 5 &&
                            typeof row[j] === "number" &&
                            !["DPD", "score"].includes(analysis?.metric || "")
                              ? rupee(row[j])
                              : (row[j] ?? "—")}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {data.length > 501 && (
                <small>
                  First 500 records. Export evidence for the complete list.
                </small>
              )}
            </details>
            <div
              onClickCapture={(e) => {
                if ((e.target as HTMLElement).closest(".proof"))
                  dialog.current?.close();
              }}
            >
              <Evidence rows={source} t={t} />
            </div>
          </>
        )}
      </dialog>
    </>
  );
}

export function Exports({
  t,
  r,
  rows,
  filter,
  time,
  analysis,
  range,
  arrearsOnly,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [busy, set] = useState(false);
  async function run(format: string) {
    set(true);
    try {
      const checked = await verify(t, rows);
      const svg = ref.current
        ?.closest(".metricBreakdown, .turn")
        ?.querySelector<SVGSVGElement>(".comparison>svg,.reportView>svg");
      await output(
        format,
        r,
        [filter, stamp(time) + " IST", rows.length + " cases", t.data.policy],
        records(checked, analysis, range, arrearsOnly),
        svg,
      );
      if (format === "Copy answer") t.say("Answer copied");
    } catch (e) {
      t.say((e as Error).message);
    } finally {
      set(false);
    }
  }
  return (
    <div className="answerExports" ref={ref}>
      <button
        disabled={busy}
        aria-label="Copy"
        title="Copy"
        className="shortAction"
        onClick={() => run("Copy answer")}
      >
        <Copy className="wideHidden" />
        <span>Copy</span>
      </button>
      <Picker
        aria-label="Export answer"
        value=""
        disabled={busy}
        onChange={(e) => run(e.target.value)}
      >
        <option value="">Export</option>
        {formats
          .slice(1)
          .filter(
            (f) =>
              !["PNG", "SVG"].includes(f) ||
              (!["Table", "Heatmap"].includes(r.plot) && r.keys.length > 1),
          )
          .map((f) => (
            <option key={f}>{f}</option>
          ))}
      </Picker>
    </div>
  );
}

export function Stream({
  text,
  active,
  onReady,
}: {
  text: string;
  active: boolean;
  onReady: () => void;
}) {
  const [end, set] = useState(active ? 14 : text.length);
  useEffect(() => {
    if (!active || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      set(text.length);
      onReady();
      return;
    }
    let n = 14;
    const id = setInterval(() => {
      n += Math.max(4, Math.ceil(text.length / 36));
      set(n);
      if (n >= text.length) {
        clearInterval(id);
        onReady();
      }
    }, 23);
    return () => clearInterval(id);
  }, [active, text]);
  return <span>{text.slice(0, end)}</span>;
}
