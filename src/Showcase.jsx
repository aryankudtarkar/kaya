import React, { useState, useRef, useEffect } from "react";
import {
  MessageSquare,
  FolderOpen,
  CheckCheck,
  ShieldCheck,
  ChevronRight,
  ArrowUp,
  MapPin,
  Check,
  CalendarDays,
  PanelLeft,
  Calculator,
  FileCheck2,
} from "lucide-react";
import sample from "./tour-data.json";
import { distribute } from "./advisor";
import { calculate } from "./calculator";
import { CollectionPlot, plotGeometry, colors } from "./CollectionPlot";
import { rupee } from "./domain";
import { KayaMark } from "./KayaMark";
import Background from "./sections/hero-and-product-preview/Background";
import "./tour.css";

export function LightField() {
  const ref = useRef(null),
    visible = useVisible(ref);
  return (
    <div className="lightField" ref={ref} aria-hidden="true">
      {visible && <Background />}
    </div>
  );
}

const pages = [
  ["Ask Kaya", MessageSquare],
  ["Cases", FolderOpen],
  ["Approvals", CheckCheck],
  ["Audit explorer", ShieldCheck],
];
const rows = sample.cities.map(({ city, daily }) => ({
  city,
  id: city,
  amount: 0,
  coverage: ["2026-10", "2026-11"],
  payments: daily.map(([date, amount]) => ({
    date,
    amount,
    receipt: city + date,
  })),
}));
const { agents, existing, field, visit } = sample;
const plan = distribute(field, [...existing, ...field], agents);
const cases = plan.map((item) => ({
  ...field.find((c) => c.id === item.id),
  agent: agents.find((a) => a.id === item.owner).name,
}));
const loads = agents.map((a) => {
  const before = existing.filter((c) => c.owner === a.id).length;
  return {
    ...a,
    before,
    after: before + plan.filter((t) => t.owner === a.id).length,
  };
});
const maxLoad = Math.max(...loads.map((a) => a.after));
const motion = matchMedia("(prefers-reduced-motion: reduce)");
function useVisible(ref) {
  const [active, set] = useState(false);
  useEffect(() => {
    let inView = false;
    const sync = () => set(inView && !document.hidden && !motion.matches);
    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        sync();
      },
      { threshold: 0.12 },
    );
    observer.observe(ref.current);
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", sync);
    };
  }, []);
  return active;
}
// Schedule the next visible change only. Each sequence has its own viewport clock.
function useSequence(ref, durations, still) {
  const active = useVisible(ref);
  const [step, set] = useState(0);
  const [reduced, setReduced] = useState(motion.matches);
  useEffect(() => {
    const update = () => setReduced(motion.matches);
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (!active) return;
    const id = setTimeout(
      () => set((step + 1) % durations.length),
      durations[step],
    );
    return () => clearTimeout(id);
  }, [step, active, durations]);
  return reduced ? still : step;
}
const question =
  "Compare weekly collections in Pune and Mumbai for October and November.";
const data = calculate(rows, {
  cities: ["Pune", "Mumbai"],
  from: "2026-10-01",
  to: "2026-11-30",
  grain: "Weekly",
});
const geometry = plotGeometry(data, "Lines", false);
function Ask({ beat }) {
  const index = beat === 3 ? 6 : data.ticks.length - 1;
  if (beat === 0)
    return (
      <div className="introDemo">
        <MessageSquare />
        <strong>How can I help, Ananya?</strong>
        <div className="typing">
          {question.split(" ").map((word, i) => (
            <span key={i} className="word" style={{ "--i": i }}>
              {word}{" "}
            </span>
          ))}
          <ArrowUp size={18} />
        </div>
      </div>
    );
  return (
    <div className="askDemo">
      <div className="bubble">{question}</div>
      {beat === 1 ? (
        <div className="thinking">
          <i />
          <i />
          <i /> Checking receipts
        </div>
      ) : (
        <div className="demoReply">
          <div className="toolDone">
            <Calculator size={14} />
            Calculator · Net receipts · Oct – Nov 2026
          </div>
          <div className="graphCard">
            <strong>
              {data.difference === null
                ? "Incomplete receipts"
                : data.difference === 0
                  ? "Collections were equal."
                  : data.groups[data.difference > 0 ? 0 : 1].city +
                    " led by " +
                    rupee(Math.abs(data.difference)) +
                    "."}
            </strong>
            <div className="legend">
              {data.groups.map((g, i) => (
                <b key={g.city} style={{ color: colors[i] }}>
                  {i ? "┄" : "━"} {g.city} · {rupee(g.total)}
                </b>
              ))}
            </div>
            <div className="plotTools">Weekly net collections</div>
            <div className="drawPlot">
              <CollectionPlot
                data={data}
                geometry={geometry}
                index={index}
                fmt={rupee}
              />
            </div>
            <div className="reading">
              {data.ticks[index]} ·{" "}
              {data.groups
                .map((g) => g.city + " " + rupee(g.values[index]))
                .join(" · ")}
            </div>
          </div>
          {beat === 4 && (
            <div className="bubble followup">
              Show the field cases that still need an owner.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
function Queue({ detail }) {
  const loan = cases[0];
  return (
    <div className="queueDemo">
      <div className="queueTitle">
        <strong>Field cases</strong>
        <span>{cases.length} unassigned</span>
      </div>
      <div className="queueBody">
        <div className="queueList">
          {cases.slice(0, 4).map((c, i) => (
            <div
              className="sampleItem"
              key={c.id}
              data-active={detail && i === 0}
              style={{ "--i": i }}
            >
              <span>
                <b>{c.id}</b>
                {c.city}
              </span>
              <span>
                {rupee(c.arrears)}
                <em>{c.dpd} days overdue</em>
              </span>
              <ChevronRight size={15} />
            </div>
          ))}
        </div>
        {detail && (
          <div className="loanPeek">
            <strong>{loan.id}</strong>
            <span>{loan.city} · Field</span>
            <dl>
              {[
                ["Arrears", rupee(loan.arrears)],
                ["Days overdue", loan.dpd],
                ["Risk score", loan.score + " / 100"],
                ["Owner", "Unassigned"],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
      <div className="toolDone">
        <Calculator size={14} />{" "}
        {detail ? "Preparing assignments by workload…" : "Ranked by risk score"}
      </div>
    </div>
  );
}
function Review({ outcome, reviewing }) {
  return (
    <div className="decisionDemo" key={outcome || "pending"}>
      <div className="decisionTitle">
        <span>{outcome ? "Audit explorer" : "Review proposal"}</span>
        <b>{outcome || "Pending"}</b>
      </div>
      <strong>
        {outcome
          ? "Field allocation"
          : "Assign " + cases.length + " field cases"}
      </strong>
      {outcome ? (
        <div className="historyDemo">
          {[
            [MessageSquare, "Kaya proposed " + cases.length + " assignments"],
            [ShieldCheck, "Ananya Rao · Manager · " + outcome],
            [
              FileCheck2,
              outcome === "Approved"
                ? cases.length + " owners updated"
                : "No assignments changed",
            ],
          ].map(([Icon, text], i) => (
            <div key={text} style={{ "--i": i }}>
              <Icon size={18} />
              {text}
            </div>
          ))}
        </div>
      ) : (
        <>
          <p>Workload before and after approval</p>
          <div className="loads">
            {loads.map(({ name, before, after }, i) => (
              <div key={name}>
                <span>{name}</span>
                <div>
                  <i
                    style={{
                      width: (after / maxLoad) * 100 + "%",
                      "--before": before / after,
                      animationDelay: i * 130 + "ms",
                    }}
                  />
                </div>
                <b>
                  {before} → {after}
                </b>
              </div>
            ))}
          </div>
          <div className="toolDone" key={String(reviewing)}>
            <ShieldCheck size={16} />
            {reviewing
              ? "Ananya Rao is reviewing the assignments…"
              : "Waiting for manager review"}
          </div>
        </>
      )}
    </div>
  );
}
const heroTiming = [1750, 900, 2600, 1850, 2200, 2300, 2800, 2800, 2000, 4200];
const visitTiming = [2700, 3200, 4200];
const reviewTiming = [3000, 1900, 4750];
export function Showcase() {
  const ref = useRef(null);
  const beat = useSequence(ref, heroTiming, 2);
  const scene = beat < 5 ? 0 : beat < 7 ? 1 : beat < 9 ? 2 : 3;
  return (
    <section
      className="tour"
      ref={ref}
      id="demo"
      aria-label="Kaya compares collections, finds unassigned field cases and records a manager’s approval."
    >
      <div className="film" aria-hidden="true" inert>
        <div className="steps">
          <span>
            Product tour · {scene + 1} of {pages.length} · {pages[scene][0]}
          </span>
        </div>
        <div className="demoShell">
          <div className="demoRail">
            <div>
              <KayaMark />
              Kaya
              <PanelLeft size={16} />
            </div>
            <span className="sampleItem">
              <MessageSquare size={16} />
              New conversation
            </span>
            <small>Workspace</small>
            {pages.map(([label, Icon], i) => (
              <span
                className="sampleItem"
                key={label}
                data-active={scene === i}
              >
                <Icon size={16} />
                {label}
              </span>
            ))}
            <small>Recent</small>
            <span className="sampleItem">Pune vs Mumbai</span>
            <span className="sampleItem">Field follow-ups</span>
          </div>
          <div className="demoMain">
            <div className="demoHeader">
              <b>Deccan Finance</b>
              <span>Sample workspace</span>
              <i>AR</i>
            </div>
            <div className="demoScene" key={scene}>
              {scene === 0 ? (
                <Ask beat={beat} />
              ) : scene === 1 ? (
                <Queue detail={beat === 6} />
              ) : (
                <Review
                  reviewing={beat === 8}
                  outcome={scene === 3 ? "Approved" : null}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
export function Decision() {
  const ref = useRef(null);
  const frame = useSequence(ref, reviewTiming, 2);
  return (
    <div className="film compactDecision" ref={ref} inert aria-hidden="true">
      <Review
        reviewing={frame === 1}
        outcome={frame === 2 ? "Rejected" : null}
      />
    </div>
  );
}
export function Visit() {
  const ref = useRef(null);
  const step = useSequence(ref, visitTiming, 2);
  return (
    <div className="film visitDemo" ref={ref} inert aria-hidden="true">
      <div className="demoHeader">
        <KayaMark />
        <b>Kaya</b>
        <i>RP</i>
      </div>
      <div className="visitInner" key={step}>
        <strong>
          {["Today’s visits", "Visit outcome", "Case history"][step]}
        </strong>
        <div className="visitLoan">
          <MapPin size={18} /> {visit.id} · {visit.city}
        </div>
        {step === 0 ? (
          <>
            <div className="visitAmount">
              {rupee(visit.arrears)} <span>overdue</span>
            </div>
            <p>
              <CalendarDays size={16} /> 17 December · 11 am
            </p>
          </>
        ) : step === 1 ? (
          <>
            <div className="visitResult">Promise to pay</div>
            <p>{rupee(visit.amount)} due on 21 December</p>
          </>
        ) : (
          <>
            <p>
              <Check size={16} /> Visit recorded
            </p>
            <div className="visitResult">
              Promise to pay {rupee(visit.amount)} by 21 December
            </div>
            <p>Next call · Check payment first</p>
          </>
        )}
      </div>
    </div>
  );
}
