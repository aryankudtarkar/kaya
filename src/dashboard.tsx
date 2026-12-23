import React, { useState } from "react";
import {
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  IndianRupee,
  Handshake,
  ShieldAlert,
} from "lucide-react";
import {
  Loan,
  day,
  displayDate,
  total,
  money,
  rupee,
  channels,
  colors,
  urgent,
} from "./domain";
import { calculate } from "./calculator";
function Chart({ series, days }: { series: number[]; days: number }) {
  const now = series.slice(days),
    past = series.slice(0, days),
    max = Math.max(4000, Math.ceil(Math.max(...series) / 40000) * 40000);
  const path = (arr: number[]) =>
    arr
      .map(
        (n, i) =>
          (i ? "L" : "M") +
          (i * 600) / (days - 1) +
          " " +
          (180 - (175 * n) / max),
      )
      .join(" ");
  const [hover, set] = useState<number | null>(null);
  function inspect(e: React.PointerEvent<HTMLDivElement>) {
    const b = e.currentTarget.getBoundingClientRect();
    set(
      Math.max(
        0,
        Math.min(
          days - 1,
          Math.round(((days - 1) * (e.clientX - b.left)) / b.width),
        ),
      ),
    );
  }
  const cursor = hover ?? days - 1;
  const summary =
    day(days - 1 - cursor) +
    ", " +
    rupee(now[cursor]) +
    ", prior " +
    rupee(past[cursor]);
  return (
    <article className="chart">
      <div className="row">
        <h2>Recovery trend</h2>
        <div className="legend">
          <i />
          This period
          <i />
          Previous
        </div>
      </div>
      <div
        className="plot"
        tabIndex={0}
        role="slider"
        aria-label="Inspect recovery by day"
        aria-valuemin={1}
        aria-valuemax={days}
        aria-valuenow={cursor + 1}
        aria-valuetext={summary}
        onFocus={() => set(cursor)}
        onBlur={() => set(null)}
        onKeyDown={(e) => {
          const delta = {
            ArrowLeft: -1,
            ArrowDown: -1,
            ArrowRight: 1,
            ArrowUp: 1,
            Home: -days,
            End: days,
          }[e.key];
          if (delta !== undefined) {
            e.preventDefault();
            set(Math.max(0, Math.min(days - 1, cursor + delta)));
          }
          if (e.key === "Escape") set(null);
        }}
        onPointerLeave={(e) => {
          if (
            e.pointerType === "mouse" &&
            !e.currentTarget.matches(":focus-visible")
          )
            set(null);
        }}
        onPointerDown={inspect}
        onPointerMove={inspect}
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <div className="gridline" key={i} style={{ bottom: i * 25 + "%" }}>
            <span>{i ? "₹" + (i * max) / 4000 + "k" : "₹0"}</span>
          </div>
        ))}
        <svg viewBox="0 0 600 180" preserveAspectRatio="none">
          <defs>
            <linearGradient id="fade" x1="0" x2="0" y1="0" y2="1">
              <stop stopColor="#1557d6" stopOpacity=".25" />
              <stop offset="1" stopColor="#1557d6" stopOpacity=".01" />
            </linearGradient>
          </defs>
          <path d={path(now) + " L600 180 L0 180 Z"} fill="url(#fade)" />
          <path
            d={path(past)}
            stroke="#74839c"
            strokeDasharray="5 5"
            fill="none"
            strokeWidth="2"
          />
          <path
            d={path(now)}
            stroke="#1557d6"
            fill="none"
            strokeWidth="2.7"
            strokeLinejoin="round"
          />
        </svg>
        <div className="axis">
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i}>
              {new Date(
                day(Math.round((days - 1) * (1 - i / 5))),
              ).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
            </span>
          ))}
        </div>
        {hover !== null && (
          <aside
            style={{
              left: (hover / (days - 1)) * 100 + "%",
              transform: "translateX(" + (-100 * hover) / (days - 1) + "%)",
              width: "max-content",
              maxWidth: "100%",
            }}
          >
            {day(days - 1 - hover)}
            <br />
            {rupee(now[hover])}
            <br />
            Prior {rupee(past[hover])}
          </aside>
        )}
      </div>
    </article>
  );
}
export function Dashboard({
  cases,
  days,
  filter,
}: {
  cases: Loan[];
  days: number;
  filter: (s: string) => void;
}) {
  const { values } = calculate(cases, {
    cities: [],
    from: day(days * 2 - 1),
    to: day(),
    grain: "Daily",
    excludeNpa: false,
    rate: false,
    cumulative: false,
  }).groups[0];
  const sum = (part: (number | null)[]) =>
    part.some((v) => v === null)
      ? null
      : part.reduce<number>((n, v) => n + Math.round(v! * 100), 0) / 100;
  const prev = sum(values.slice(0, days)),
    recovered = sum(values.slice(days)),
    delta =
      prev && recovered != null
        ? Math.round((recovered / prev - 1) * 100)
        : null;
  const promises = cases
    .filter((c) => c.open !== false)
    .flatMap((c) => c.promises)
    .filter((p) => !["Broken", "Kept"].includes(p.status));
  const counts = channels.map((r) => cases.filter((c) => c.route === r).length);
  const cards = [
    {
      title: "Total outstanding",
      icon: Wallet,
      value: money(total(cases.map((c) => c.amount))),
      foot:
        cases.length +
        " loans · " +
        cases.filter((c) => c.open === true).length +
        " open",
    },
    {
      title:
        "Recovered · " +
        displayDate(day(days - 1)) +
        " – " +
        displayDate(day()),
      icon: IndianRupee,
      value: recovered === null ? "Unavailable" : money(recovered),
      foot:
        delta !== null ? (
          <>
            <b className={delta < 0 ? "neg" : "pos"}>
              {delta < 0 ? <ArrowDownRight /> : <ArrowUpRight />}
              {Math.abs(delta)}%
            </b>{" "}
            vs prior period
          </>
        ) : (
          "Last " + days + " days"
        ),
    },
    {
      title: "Active promises",
      icon: Handshake,
      value: promises.length,
      foot: money(total(promises.map((p) => p.amount))) + " promised",
    },
    {
      title: "At risk of NPA",
      icon: ShieldAlert,
      value: cases.filter((c) => urgent(c)).length,
      foot: "76–90 days overdue",
    },
  ];
  return (
    <>
      <div className="metrics">
        {cards.map(({ icon: I, title, value, foot }, i) => (
          <article
            key={title}
            className="kpiclick"
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                e.currentTarget.click();
              }
            }}
            onClick={() =>
              filter(["All", "Payments", "Promises", "Near NPA"][i])
            }
          >
            <div className="flex items-center gap-2">
              <span className={"tile t" + i}>
                <I />
              </span>
              {title}
            </div>
            <strong>{value}</strong>
            <small>{foot}</small>
          </article>
        ))}
      </div>
      <div className="charts">
        {values.every((v) => v !== null) ? (
          <Chart key={days} series={values as number[]} days={days} />
        ) : (
          <article>
            <h2>Recovery trend</h2>
            <p>Receipt history is incomplete for this comparison.</p>
          </article>
        )}
        <article>
          <h2>Case distribution</h2>
          <div className="distribution">
            <div
              className="ring"
              style={{
                background:
                  "conic-gradient(" +
                  colors
                    .map(
                      (c, i) =>
                        c +
                        " " +
                        (100 * total(counts.slice(0, i))) /
                          (cases.length || 1) +
                        "% " +
                        (100 * total(counts.slice(0, i + 1))) /
                          (cases.length || 1) +
                        "%",
                    )
                    .join(",") +
                  ")",
              }}
            >
              <div>
                <strong>{cases.length}</strong>Cases
              </div>
            </div>
            <div className="key">
              {channels.map((r, i) => (
                <button key={r} onClick={() => filter(r)}>
                  <i style={{ background: colors[i] }} />
                  {r}
                  <b>{counts[i]}</b>
                </button>
              ))}
            </div>
          </div>
        </article>
      </div>
    </>
  );
}
