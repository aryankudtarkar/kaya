import { Title, RollingCount } from "@/components/ui/Choreography";
import { revealInView } from "./motion";
import {
  Gauge,
  MonthlyBars,
  Segmented,
  Spark,
} from "./components/ui/corbel-sales-dashboard";
import { useState, useLayoutEffect, useRef } from "react";
import {
  ArrowUpRight,
  ChevronRight,
  Download,
  Users,
  CalendarDays,
  Wallet,
  MessagesSquare,
  ShieldAlert,
  Layers,
  ChartNoAxesCombined,
} from "lucide-react";
import {
  Loan,
  Tools,
  rupee,
  day,
  exportFile,
  next,
  stamp,
  ready,
} from "./domain";
import { metrics, series, arrears } from "./answers";
import { findings, Finding } from "./advisor";

export const held = (c: Loan) => !!(c.contactHold || c.hold);
export const priority = (rows: Loan[], date: string) =>
  findings(
    rows.filter((c) => c.open !== false && !held(c)),
    date,
  ).slice(0, 5);
const fmt = (value: number | null) =>
  value == null ? "Unavailable" : rupee(value);
const monthName = (month: string) =>
  new Date(month + "-01").toLocaleString("en-IN", {
    month: "short",
    year: "2-digit",
    timeZone: "Asia/Kolkata",
  });

export function Evidence({
  rows,
  t,
  ranked = [],
}: {
  rows: Loan[];
  t: Tools;
  ranked?: Finding[];
}) {
  const [limit, show] = useState(10);
  if (!rows.length) return <p>No matching cases in this scope.</p>;
  return (
    <div className="evidence">
      {rows.slice(0, limit).map((c, i) => {
        const f = ranked[i];
        return (
          <button className="proof" key={c.id} onClick={() => t.details(c)}>
            <span>
              <b>{c.id}</b>
              <small>
                {c.city} · {t.owner(c.owner)}
              </small>
            </span>
            <span>
              <b>{fmt(c.arrears ?? null)}</b>
              <small>Arrears · {c.dpd ?? "—"} DPD</small>
            </span>
            <span>
              <b>
                {f?.title ||
                  (held(c)
                    ? "Contact blocked"
                    : c.open == null
                      ? "Status unknown"
                      : c.open
                        ? "Open"
                        : "Closed")}
              </b>
              <small>{f?.action || next(c)}</small>
            </span>
            <ChevronRight />
          </button>
        );
      })}
      <div className="row">
        {limit < rows.length ? (
          <button onClick={() => show(limit + 20)}>Show more</button>
        ) : (
          <small>{rows.length} cases</small>
        )}
        <button
          className="textAction"
          onClick={() =>
            exportFile(
              "case-evidence.csv",
              [
                "Case,DPD,Arrears INR",
                ...rows.map((c) => [c.id, c.dpd, c.arrears].join(",")),
              ].join("\n"),
            )
          }
        >
          Export cases
        </button>
      </div>
    </div>
  );
}

export function Ranked({
  rows,
  t,
  date,
}: {
  rows: Loan[];
  t: Tools;
  date: string;
}) {
  const ranked = priority(rows, date),
    top = ranked[0],
    cases = ranked.map((f) => f.c),
    paused = rows.filter((c) => held(c) && c.open !== false);
  return (
    <div className="answerBlock">
      <h2>
        {top
          ? "Review " + top.c.id + " first."
          : "No priority cases need follow-up."}
      </h2>
      {top && (
        <>
          <p>
            {top.title} · {top.fact}
          </p>
          <p>Ranked by issue, then days overdue.</p>
          <div className="row">
            <b>Top {cases.length} cases</b>
            <b>Arrears · {fmt(arrears(cases))}</b>
          </div>
          <Evidence rows={cases} ranked={ranked} t={t} />
        </>
      )}
      {!!paused.length && (
        <details>
          <summary>
            <ShieldAlert />
            {paused.length} on hold · Internal review only
          </summary>
          <Evidence rows={paused} t={t} />
        </details>
      )}
    </div>
  );
}
function Period({ n, set }: { n: number; set: (n: number) => void }) {
  return (
    <div className="period">
      {[3, 6, 12].map((i) => (
        <button key={i} aria-pressed={i === n} onClick={() => set(i)}>
          {i}M
        </button>
      ))}
    </div>
  );
}
export function Trend({
  rows,
  t,
  date,
  period = 6,
  fixed = false,
  change,
}: {
  rows: Loan[];
  t: Tools;
  date: string;
  period?: number;
  fixed?: boolean;
  change?: (n: number) => void;
}) {
  const [n, set] = useState(period),
    [point, pick] = useState("");
  const data = series(rows, date, fixed ? period : n),
    index = data.findIndex((m) => m.month === point),
    selected = data[index],
    last = selected ?? data.at(-1)!,
    prev = index < 0 ? data.at(-2) : data[index - 1];
  const diff =
    last.amount != null && prev?.amount != null
      ? Math.round((last.amount - prev.amount) * 100) / 100
      : null;
  return (
    <div className="answerBlock">
      <div className="row wrap">
        <h2>
          {fixed
            ? "Net collections"
            : (selected ? "Selected month · " : "Latest complete month · ") +
              monthName(last.month) +
              " · " +
              fmt(last.amount)}
        </h2>
        {fixed && (
          <Period
            n={period}
            set={(v) => {
              change?.(v);
              pick("");
            }}
          />
        )}
        {!fixed && (
          <Period
            n={n}
            set={(v) => {
              set(v);
              pick("");
            }}
          />
        )}
      </div>
      <p>
        {fixed && (
          <b>
            {monthName(last.month)} · {fmt(last.amount)} ·{" "}
          </b>
        )}
        {diff === null
          ? "No comparable monthly totals."
          : diff === 0
            ? "Unchanged from " + monthName(prev!.month) + "."
            : rupee(Math.abs(diff)) +
              (diff > 0 ? " more" : " less") +
              " than " +
              monthName(prev!.month) +
              "."}{" "}
        {!fixed && "Net receipts after reversals · complete calendar months"}
      </p>
      <span className="sr-only" role="status">
        {selected && monthName(selected.month) + " · " + fmt(selected.amount)}
      </span>
      <MonthlyBars data={data} point={point} pick={pick} />
      {data.some((m) => m.amount == null) && (
        <small>Gaps indicate incomplete or missing receipt coverage.</small>
      )}
      <details>
        <summary>Monthly totals and receipt counts</summary>
        {data.map((m) => (
          <button
            key={m.month}
            className="row monthRow"
            aria-pressed={m.month === point}
            onClick={() => pick(m.month)}
          >
            {monthName(m.month)}
            <span>{m.receipts.length} entries</span>
            <b>{fmt(m.amount)}</b>
          </button>
        ))}
      </details>
      {selected && (
        <div className="receiptList">
          <div className="row">
            <b>
              {monthName(selected.month)} · {fmt(selected.amount)}
            </b>
            <button className="textAction" onClick={() => pick("")}>
              Close receipts
            </button>
          </div>
          {!selected.receipts.length && <p>No postings available.</p>}
          {selected.receipts.map((p) => (
            <button
              className="row monthRow"
              key={p.receipt}
              onClick={() => t.details(rows.find((c) => c.id === p.id)!)}
            >
              <span>
                {p.id}
                <small>{p.receipt}</small>
              </span>
              {p.date}
              <b>{rupee(p.amount)}</b>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
export function Counts({ rows, t }: { rows: Loan[]; t: Tools }) {
  const { open, agreements, awaiting } = metrics(rows),
    [index, pick] = useState(-1);
  const groups = [open, agreements, awaiting],
    active = groups[index];
  return (
    <div className="answerBlock">
      <details>
        <summary>View breakdown</summary>
        <div className="facts">
          {["Open cases", "Active agreements", "Awaiting reply"].map(
            (label, i) => {
              const Icon = [Layers, Wallet, MessagesSquare][i];
              return (
                <button
                  key={label}
                  disabled={!groups[i]}
                  aria-pressed={i === index}
                  onClick={() => pick(index === i ? -1 : i)}
                >
                  <Icon />
                  <span>{label}</span>
                  <strong>{groups[i]?.length ?? "Unavailable"}</strong>
                </button>
              );
            },
          )}
        </div>
        <small>
          Accepted agreements and delivered requests without a subsequent reply
          can overlap. Both are subsets of open cases.
        </small>
        {active && <Evidence rows={active} t={t} />}
      </details>
    </div>
  );
}

export function Overview({
  scope,
  choose,
  t,
  period,
  set,
}: {
  t: Tools;
  period: number;
  scope: string;
  choose: (v: string) => void;
  set: (n: number) => void;
}) {
  const rows = t.data.cases.filter((c) => scope === "All" || scope === c.route),
    { open } = metrics(rows),
    [drill, pick] = useState(""),
    history = series(rows, day(), period),
    latest = history.at(-1)!;
  const eligible = (open || []).filter(
    (c) => !held(c) && ["Call", "Field"].includes(c.route),
  );
  const unassigned = eligible.filter(ready);
  const paused = open?.filter(held);
  const manual = scope === "All" || ["Call", "Field"].includes(scope);
  const buckets = ["SMA-0", "SMA-1", "SMA-2", "NPA", "Unknown"]
    .map((label, i) => ({
      label,
      color: ["#90baff", "#417be5", "#163a93", "#b27340", "#a4acb4"][i],
      list: (open || []).filter((c) => c.bucket === label),
    }))
    .filter((b) => b.list.length);
  let end = 0;
  const segments = buckets.map((b) => {
    const start = end,
      size = b.list.length / open!.length;
    end += size;
    return { ...b, start, size };
  });
  const previous = history.at(-2)?.amount;
  const delta =
    previous != null && latest.amount != null ? latest.amount - previous : null;
  const cards = [
    {
      label: "Open cases",
      value: open?.length ?? "Unavailable",
      icon: Layers,
      note: open
        ? open.filter((c) => c.bucket === "NPA").length + " classified NPA"
        : "Missing lifecycle data",
    },
    {
      label: "Open arrears",
      value: fmt(open ? arrears(open) : null),
      icon: Wallet,
      note: "Across open loans",
    },
    {
      label: "Net collections",
      value: fmt(latest.amount),
      icon: ChartNoAxesCombined,
      note:
        monthName(latest.month) +
        (delta == null || !previous
          ? ""
          : " · " +
            (delta > 0 ? "+" : "") +
            ((delta / Math.abs(previous)) * 100).toFixed(1) +
            "% MoM"),
    },
    {
      label: "Loans blocked from contact",
      value: paused?.length ?? "Unavailable",
      icon: ShieldAlert,
      note: "Includes linked loans",
    },
  ];
  const selected =
    drill === "holds"
      ? paused
      : drill === "unassigned"
        ? unassigned
        : buckets.find((b) => b.label === drill)?.list;
  function download() {
    exportFile(
      "kaya-" + scope + "-" + day() + ".csv",
      [
        "Scope," + scope,
        "As of (IST)," + day(),
        ...cards.map((c) => c.label + ',"' + c.value + '"'),
        "Month,Net collections INR",
        ...history.map((m) => m.month + "," + (m.amount ?? "Unavailable")),
      ].join("\n"),
    );
  }
  const groups = new Map<string, Finding[]>();
  for (const f of findings(
    rows.filter((c) => c.open !== false),
    day(),
  )) {
    if (!groups.has(f.title)) groups.set(f.title, []);
    groups.get(f.title)!.push(f);
  }
  const destination = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (drill && destination.current) revealInView(destination.current);
  }, [drill]);
  const toggle = (key: string) => pick(drill === key ? "" : key);
  return (
    <div className="overview answerBlock">
      <div className="row wrap overviewTitle">
        <div>
          <Title>Portfolio snapshot</Title>
          <small>
            <CalendarDays />
            {stamp(Date.now())} IST · {rows.length} cases
          </small>
        </div>
        <div className="pills">
          {t.data.allowed.includes("allocate") && (
            <button
              className="btn"
              onClick={() => t.nav("Allocation", scope === "All" ? "" : scope)}
            >
              <Users />
              Plan allocation
            </button>
          )}
          <button className="primary" onClick={download}>
            <Download />
            Export
          </button>
        </div>
      </div>
      <Segmented
        label="Collection channel"
        value={scope}
        items={["All", "Call", "Field", "Digital", "Review"].map((id) => ({
          id,
          label: id === "All" ? "All cases" : id,
        }))}
        onChange={(v) => {
          choose(v);
          pick("");
        }}
      />
      <div className="figures">
        {cards.map(({ label, value, icon: Icon, note }, i) => (
          <button
            key={label}
            aria-expanded={drill === ["0", "1", "2", "holds"][i]}
            onClick={() => toggle(["0", "1", "2", "holds"][i])}
          >
            <span>
              <Icon />
              {label}
              <ArrowUpRight />
            </span>
            {typeof value === "number" ? (
              <RollingCount value={value} />
            ) : (
              <strong key={value} className="amountReveal">
                {value}
              </strong>
            )}
            <small key={note}>{note}</small>
            {i === 2 && history.every((m) => m.amount != null) && (
              <Spark values={history.map((m) => m.amount!)} />
            )}
          </button>
        ))}
      </div>
      {selected && (
        <article ref={destination} className="stack drillResult">
          <div className="row">
            <h2>
              {drill === "holds"
                ? "Contact holds"
                : drill === "unassigned"
                  ? "Unassigned cases"
                  : drill}
            </h2>
            <button className="btn" onClick={() => pick("")}>
              Close
            </button>
          </div>
          <Evidence rows={selected} t={t} />
        </article>
      )}
      {drill === "0" && (
        <article>
          <Counts rows={rows} t={t} />
        </article>
      )}
      {drill === "1" && (
        <article>
          {open ? (
            <Evidence rows={open} t={t} />
          ) : (
            <p>Lifecycle data unavailable.</p>
          )}
        </article>
      )}
      <div className={"reportGrid " + (drill === "2" ? "emphasis" : "")}>
        <article className="assignment">
          <h2>Assignment coverage</h2>
          <Gauge
            total={eligible.length}
            count={eligible.length - unassigned.length}
          />
          <div>
            <b>
              {open
                ? !manual
                  ? scope === "Digital"
                    ? "Digital queue"
                    : "Manager review required"
                  : unassigned.length + " cases unassigned"
                : "Lifecycle data unavailable"}
            </b>
            <small>
              {manual
                ? "Open call and field cases, excluding holds"
                : "Only call and field cases count toward assignment coverage."}
            </small>
          </div>
          <button
            className="textAction"
            disabled={!unassigned.length}
            onClick={() => {
              toggle("unassigned");
            }}
          >
            Review cases <ArrowUpRight />
          </button>
        </article>
        <article className="collectionReport">
          <Trend
            key={scope}
            rows={rows}
            t={t}
            date={day()}
            period={period}
            change={set}
            fixed
          />
        </article>
      </div>
      <div className="reportGrid lower">
        <article>
          <h2>Delinquency mix</h2>
          {buckets.length ? (
            <>
              <div className="bucketRing">
                <svg aria-hidden="true" viewBox="0 0 154 154">
                  {segments.map((b, i) => (
                    <circle
                      key={scope + b.label}
                      cx="77"
                      cy="77"
                      r="66.5"
                      pathLength="1"
                      stroke={b.color}
                      fill="none"
                      strokeWidth="21"
                      strokeDasharray={b.size + " 1"}
                      transform={"rotate(" + (b.start * 360 - 90) + " 77 77)"}
                      style={{ animationDelay: 130 * i + "ms" }}
                    />
                  ))}
                </svg>
                <div>
                  <strong>{open?.length}</strong>
                  <small>Open cases</small>
                </div>
              </div>
              {buckets.map((b) => (
                <button
                  className="bucketLine"
                  key={b.label}
                  onClick={() => {
                    toggle(b.label);
                  }}
                >
                  <i style={{ background: b.color }} />
                  {b.label}
                  <b>{b.list.length}</b>
                  <small>
                    {((100 * b.list.length) / open!.length).toFixed(1)}%
                  </small>
                </button>
              ))}
            </>
          ) : (
            <p>{open ? "No open cases" : "Lifecycle data unavailable"}</p>
          )}
        </article>
        <article>
          <div className="row">
            <h2>Today’s decisions</h2>
            <small>Cases · Arrears</small>
          </div>
          {!groups.size && <p>No outstanding decisions.</p>}
          {[...groups].map(([key, fs]) => (
            <div key={key}>
              <button className="decision" onClick={() => toggle(key)}>
                <span>{fs.length}</span>
                <div>
                  <b>{key}</b>
                  <small>{fs[0].action}</small>
                </div>
                <b>{fmt(arrears(fs.map((f) => f.c)))}</b>
                <ChevronRight />
              </button>
              {drill === key && (
                <Evidence rows={fs.map((f) => f.c)} ranked={fs} t={t} />
              )}
            </div>
          ))}
        </article>
      </div>
    </div>
  );
}
