/** Adapted from Corbel — Sales Analytics Dashboard by Code and Chill.
 * https://codeandchill.store/templates/corbel
 * Kaya uses scoped loan records instead of storefront fixtures.
 */
import {
  type KeyboardEvent as ReactKeyboardEvent,
  useId,
  useRef,
  useLayoutEffect,
  useState,
  type CSSProperties,
} from "react";

import { rupee, money } from "../../domain";
import type { series } from "../../answers";

export function Segmented<T extends string>({
  items,
  value,
  onChange,
  label,
  small = false,
  tabs = false,
  counts,
}: {
  items: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  small?: boolean;
  tabs?: boolean;
  counts?: Partial<Record<T, number>>;
}) {
  const i = Math.max(
    0,
    items.findIndex((x) => x.id === value),
  );
  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const n =
      (i + (e.key === "ArrowRight" ? 1 : items.length - 1)) % items.length;
    const next = items[n];
    if (!next) return;
    onChange(next.id);
    const btn = e.currentTarget.querySelectorAll("button")[n];
    btn?.focus();
  };
  return (
    <div
      role={tabs ? "tablist" : "group"}
      aria-label={label}
      onKeyDown={onKey}
      className="cb-well relative inline-grid auto-cols-fr grid-flow-col rounded-full p-[3px]"
    >
      <span
        className="pointer-events-none absolute inset-y-[3px] left-[3px]"
        style={{ width: `calc((100% - 6px) / ${items.length})` }}
        aria-hidden="true"
      >
        <span
          className="block h-full rounded-full bg-[var(--cb-glass-3)] shadow-[0_2px_8px_rgba(20,40,56,.1)] [.cb[data-theme=dark]_&]:bg-white/15"
          style={{ transform: "translateX(" + i * 100 + "%)" }}
        />
      </span>
      {items.map((it) => {
        const on = it.id === value;
        const n = counts?.[it.id];
        return (
          <button
            key={it.id}
            type="button"
            role={tabs ? "tab" : undefined}
            aria-selected={tabs ? on : undefined}
            aria-pressed={tabs ? undefined : on}
            tabIndex={tabs && !on ? -1 : 0}
            onClick={() => onChange(it.id)}
            className={`relative z-[1] inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-semibold transition-colors ${small ? "h-7 px-[11px] text-xs" : "h-8 px-3.5 text-[12.5px]"} ${on ? "" : "cb-muted hover:text-[var(--cb-text)]"}`}
          >
            {it.label}
            {n !== undefined && (
              <span
                className={`min-w-5 rounded-full px-1.5 text-center text-[11px] font-semibold leading-[18px] transition-colors ${on ? "bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]" : "cb-well cb-faint"}`}
              >
                {n}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
const TICKS = 31;
const GAUGE_ARC = "M30 125 A90 90 0 0 1 210 125";
const TICK_LINES = Array.from({ length: TICKS }, (_, i) => {
  const a = Math.PI - (i / (TICKS - 1)) * Math.PI;
  const r1 = 104,
    r2 = i % 5 === 0 ? 113 : 109;
  return {
    x1: 120 + r1 * Math.cos(a),
    y1: 125 - r1 * Math.sin(a),
    x2: 120 + r2 * Math.cos(a),
    y2: 125 - r2 * Math.sin(a),
  };
});

export function Gauge({ count, total }: { count: number; total: number }) {
  const id = useId();
  const dial = useRef<HTMLDivElement>(null);
  const drawn = useRef(0);
  const mounted = useRef(false);
  const share = total ? count / total : 0;
  const score = total ? Math.round(share * 100) + "%" : "—";

  // The marker, arc, lit ticks and numeric display all use the same playhead.
  // Retarget from the current position on rapid scope changes.
  useLayoutEffect(() => {
    const root = dial.current!;
    const arc = root.querySelector<SVGPathElement>("[pathLength]"),
      dot = root.querySelector("circle"),
      ticks = root.querySelectorAll("line"),
      number = root.querySelector("strong")!;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      lit = -2;
    function draw(value: number) {
      drawn.current = value;
      arc?.setAttribute("stroke-dashoffset", String(1 - value));
      if (dot) dot.style.transform = "rotate(" + 180 * value + "deg)";
      const last = value === 0 ? -1 : Math.floor(value * (TICKS - 1));
      if (last !== lit) {
        ticks.forEach((tick, i) =>
          tick.setAttribute("stroke", i <= last ? "#2864dc" : "#d3ddf2"),
        );
        lit = last;
      }
      if (total) number.dataset.readout = Math.round(value * 100) + "%";
    }
    const start = drawn.current;
    const first = !mounted.current;
    const duration = first ? 1420 : 720;
    const finish = () => {
      cancelAnimationFrame(frame);
      draw(share);
    };
    function run() {
      mounted.current = true;
      if (media.matches || start === share || !total) {
        finish();
        return;
      }
      const time = performance.now() + (first ? 290 : 0);
      function step(now: number) {
        const t = Math.min(1, Math.max(0, (now - time) / duration));
        const eased = t < 0.5 ? 4 * t * t * t : 1 - 4 * (1 - t) ** 3;
        draw(start + (share - start) * eased);
        if (t < 1) frame = requestAnimationFrame(step);
        else finish();
      }
      frame = requestAnimationFrame(step);
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        observer.disconnect();
        run();
      }
    });
    if (first && !media.matches) {
      draw(0);
      observer.observe(root);
    } else run();
    media.addEventListener("change", finish);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      media.removeEventListener("change", finish);
    };
  }, [share, total]);
  return (
    <div className="coverageDial" ref={dial}>
      <svg
        viewBox="0 0 240 136"
        role="img"
        aria-label={"Assignment coverage " + score}
      >
        <defs>
          <linearGradient id={id}>
            <stop stopColor="#1247bd" />
            <stop offset="1" stopColor="#68a4ff" />
          </linearGradient>
        </defs>
        {TICK_LINES.map((t, i) => (
          <line
            key={i}
            {...t}
            stroke={i / (TICKS - 1) <= share ? "#2864dc" : "#d3ddf2"}
            strokeWidth={1.7}
          />
        ))}
        <path
          d={GAUGE_ARC}
          fill="none"
          stroke="#e7ecef"
          strokeWidth={15}
          strokeLinecap="round"
        />
        {share > 0 && (
          <path
            d={GAUGE_ARC}
            stroke={"url(#" + id + ")"}
            fill="none"
            strokeLinecap="round"
            strokeWidth={15}
            pathLength={1}
            strokeDasharray="1"
            strokeDashoffset={1 - share}
          />
        )}
        {!!total && (
          <circle
            cx={30}
            cy={125}
            style={{
              transformOrigin: "120px 125px",
              transform: "rotate(" + share * 180 + "deg)",
            }}
            r="7"
            fill="white"
            stroke="#154dc6"
            strokeWidth="3"
          />
        )}
      </svg>
      <div>
        <strong aria-hidden="true" data-readout={score}>
          {score}
        </strong>
        <small>Assigned</small>
      </div>
    </div>
  );
}
export function MonthlyBars({
  data,
  point,
  pick,
}: {
  data: ReturnType<typeof series>;
  point: string;
  pick: (m: string) => void;
}) {
  const max = Math.max(1, ...data.map((d) => Math.abs(d.amount ?? 0)));
  const step = 10 ** Math.floor(Math.log10(max / 4));
  const high = Math.ceil(max / 4 / step) * step * 4,
    low = data.some((d) => (d.amount ?? 0) < 0) ? -high : 0;
  const range = high - low;
  const [hover, setHover] = useState<string | null>(null);
  const active = data.findIndex((d) => d.month === (hover || point));
  const index = active < 0 ? data.length - 1 : active;
  const chosen = data[index];
  const amount = chosen?.amount;
  const percent = ((index + 0.5) * 100) / data.length;
  const level = (100 * (high - (amount ?? 0))) / range;
  const monthLabel = (m: string) =>
    new Date(m + "-01").toLocaleString("en-IN", {
      month: "short",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    });

  return (
    <div
      className="curve columnsChart"
      onPointerLeave={() => setHover(null)}
      onBlur={() => setHover(null)}
      onKeyDown={(e) => {
        if (e.key === "Escape") setHover(null);
      }}
    >
      {[0, 1, 2, 3, 4].map((i) => {
        const val = high - (i * range) / 4;
        return (
          <div className="scaleLine" key={i} style={{ top: i * 25 + "%" }}>
            <small>
              {val < 0 ? "−" : ""}
              {money(Math.abs(val)).replace(/\.00 /, " ")}
            </small>
          </div>
        );
      })}
      {data.map((d, i) => {
        const label = monthLabel(d.month);
        const value = d.amount == null ? "Unavailable" : rupee(d.amount);
        return (
          <button
            key={d.month}
            onPointerEnter={(e) => {
              if (e.pointerType !== "touch") setHover(d.month);
            }}
            onFocus={() => setHover(d.month)}
            style={{ "--step": i } as CSSProperties}
            aria-label={label + " · " + value}
            aria-pressed={d.month === point}
            onClick={() => pick(d.month)}
            data-latest={i === data.length - 1}
          >
            <em
              style={{
                bottom:
                  ((Math.min(0, d.amount ?? 0) - low) * 100) / range + "%",
                height: (Math.abs(d.amount ?? 0) * 100) / range + "%",
              }}
              data-negative={(d.amount ?? 0) < 0}
            >
              {d.amount === null ? "–" : ""}
            </em>
            <span aria-hidden="true">{label.split(" ")[0]}</span>
          </button>
        );
      })}
      {chosen && (
        <>
          <div
            aria-hidden="true"
            className="chartCursor"
            style={{
              width: 100 / data.length + "%",
              transform: "translateX(" + index * 100 + "%)",
            }}
          >
            <i
              data-negative={(amount ?? 0) < 0}
              style={{
                bottom: (100 * (Math.min(0, amount ?? 0) - low)) / range + "%",
                height: (100 * Math.abs(amount ?? 0)) / range + "%",
                animationDelay: 240 + index * 38 + "ms",
              }}
            />
          </div>
          <div
            aria-hidden="true"
            className="chartTip"
            data-visible={!!hover && active >= 0}
            style={{
              left:
                "clamp(0px, calc(" +
                percent +
                "% - 70px), 100% - min(140px, 100%))",
              top: "clamp(-18px, calc(" + level + "% - 66px), 100% - 55px)",
            }}
          >
            {monthLabel(chosen.month)}
            <b>{amount == null ? "Unavailable" : rupee(amount)}</b>
          </div>
        </>
      )}
    </div>
  );
}
export function Spark({ values }: { values: number[] }) {
  const high = Math.max(...values),
    low = Math.min(...values);
  const points = values
    .map((v, i) =>
      [
        (i * 90) / Math.max(1, values.length - 1),
        28 - (23 * (v - low)) / (high - low || 1),
      ].join(","),
    )
    .join(" ");
  return (
    <svg className="miniTrend" viewBox="0 0 90 32" aria-hidden="true">
      <polygon
        points={"0,32 " + points + " 90,32"}
        fill="currentColor"
        opacity=".1"
      />
      <polyline
        pathLength="1"
        points={points}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
