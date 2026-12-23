import React from "react";
import { useEffect, useRef, useState } from "react";

const defaults = [
  { label: "Customer issues", to: 30, suffix: "M+" },
  { label: "Countries", to: 186, suffix: "+" },
  { label: "Customers", to: 1700, suffix: "+" },
  { label: "Uptime", to: 99.99, decimals: 2, prefix: ">", suffix: "%" },
];
// A sampled power curve keeps the chart crisp and editable at every viewport size.
const curve = Array.from({ length: 73 }, (_, i) => {
  const x = (i * 1200) / 72;
  return `${i ? "L" : "M"}${x.toFixed(1)},${(534 - 414 * Math.pow(x / 1200, 2.2)).toFixed(1)}`;
}).join(" ");
const format = (metric, value) =>
  `${metric.prefix || ""}${value.toLocaleString("en-US", { minimumFractionDigits: metric.decimals || 0, maximumFractionDigits: metric.decimals || 0 })}${metric.suffix}`;

export default function App({ metrics = defaults, heading }) {
  const chart = useRef(null);
  const [started, setStarted] = useState(false);
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    observer.observe(chart.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!started) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setProgress(1);
      return;
    }
    let frame;
    const start = performance.now();
    const animate = (now) => {
      const t = Math.min(1, (now - start) / 1400);
      setProgress(1 - (1 - t) ** 3);
      if (t < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [started]);
  return (
    <>
      <section className="support-section" aria-labelledby="support-title">
        <div ref={chart} className={`growth-chart ${started ? "is-on" : ""}`}>
          <svg
            className="growth-curve"
            viewBox="0 0 1200 600"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#667bdd" stopOpacity=".1" />
                <stop offset="1" stopColor="#667bdd" stopOpacity=".015" />
              </linearGradient>
            </defs>
            <path
              className="growth-area"
              d={`${curve} L1200,600 L0,600 Z`}
              fill="url(#area)"
            />
            <path className="growth-line" d={curve} />
          </svg>
          <div className="chart-copy">
            <h2 id="support-title">
              {heading || (
                <>
                  Built for support at scale.{" "}
                  <span>Ready for your next stage of growth.</span>
                </>
              )}
            </h2>
          </div>
          <dl className="metrics">
            {metrics.map((m) => (
              <div className="metric" key={m.label}>
                <dt>{m.label}</dt>
                <dd aria-label={format(m, m.to)}>
                  {format(
                    m,
                    (m.decimals ? 90 : 0) +
                      (m.to - (m.decimals ? 90 : 0)) * progress,
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </>
  );
}
