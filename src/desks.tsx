import { Picker } from "@/components/ui/Picker";
import { useState, useEffect } from "react";
import {
  ChevronRight,
  MapPin,
  ArrowRight,
  CalendarClock,
  Route,
  ShieldAlert,
  Layers,
  ArrowUpRight,
  AlertTriangle,
} from "lucide-react";
import {
  Tools,
  Loan,
  ready,
  urgent,
  due,
  broken,
  day,
  displayDate,
  scheduled,
  next,
  money,
  total,
  rupee,
  initials,
  roles,
} from "./domain";
import { ActionForm, Contact } from "./case";
export function Capacity({
  t,
  changes = [],
}: {
  t: Tools;
  changes?: { owner?: number; id: string }[];
}) {
  const { cases, users } = t.data;
  const people = users.filter((u) => ["field", "caller"].includes(u.role));
  const loads = people.map((u) => cases.filter((c) => c.owner === u.id).length);
  const max = Math.max(1, ...loads) + changes.length;
  return (
    <div className="staff">
      {people.map((u, i) => {
        const after =
          loads[i] +
          changes.filter((a) => a.owner === u.id).length -
          changes.filter(
            (a) => cases.find((c) => c.id === a.id)?.owner === u.id,
          ).length;
        return (
          <div key={u.id}>
            <span className="avatar">{initials(u.name)}</span>
            <div>
              {!changes.length ? (
                <button
                  className="textAction"
                  onClick={() => t.nav("Cases", "Owner " + u.id)}
                >
                  {u.name}
                </button>
              ) : (
                <b>{u.name}</b>
              )}
              <small>{roles[u.role]}</small>
            </div>
            <progress max={max} value={after} />
            <b>
              {loads[i]}
              {changes.length ? " → " + after : ""}
            </b>
          </div>
        );
      })}
    </div>
  );
}
export function Manager({ t }: { t: Tools }) {
  const { cases, plans } = t.data;
  const free = cases.filter(ready),
    risk = cases.filter(urgent),
    holds = cases.filter((c) => c.hold),
    late = cases.filter((c) => scheduled(c) && c.task!.date <= day());
  const tasks = [
    {
      label: "Ready to assign",
      rows: free,
      icon: Layers,
      page: t.data.allowed.includes("allocate") ? "Allocation" : "Cases",
      filter: "Unassigned",
    },
    {
      label: "Follow-ups due",
      rows: late,
      icon: CalendarClock,
      page: "Follow-ups",
      filter: "Due",
    },
    {
      label: "Near NPA",
      rows: risk,
      icon: AlertTriangle,
      page: "Cases",
      filter: "Near NPA",
    },
    {
      label: "Active holds",
      rows: holds,
      icon: ShieldAlert,
      page: "Exceptions",
      filter: "On hold",
    },
  ];
  const issues = [
    ["Manager review", "Missing inputs or bureau data", "Review"],
    ["Broken commitments", "Follow up on missed payments", "Broken"],
    ["Repeat breaks", "Escalated for a manager decision", "Escalated"],
    ["Due today", "Promises awaiting confirmation", "Due today"],
  ];
  const counts = [
    cases.filter((c) => c.route === "Review").length,
    cases.filter(broken).length,
    cases.filter((c) => c.escalated).length,
    cases.filter(due).length,
  ];
  const branches = Array.from(new Set(cases.map((c) => c.city)))
    .map((city) => ({ city, rows: cases.filter((c) => c.city === city) }))
    .sort((a, b) => b.rows.filter(ready).length - a.rows.filter(ready).length);
  return (
    <div className="stack">
      <div className="metrics live">
        {tasks.map(({ label, rows, icon: I, page, filter }, i) => (
          <button key={label} onClick={() => t.nav(page, filter)}>
            <span className={"tile t" + [0, 2, 3, 1][i]}>
              <I />
            </span>
            {label}
            <strong>
              {rows.length}
              <ArrowUpRight />
            </strong>
            <small>{money(total(rows.map((r) => r.amount)))} outstanding</small>
          </button>
        ))}
      </div>
      {!!cases.some((c) => c.contactHold || c.hold) && (
        <button
          className="textAction holdSummary"
          onClick={() => t.nav("Cases", "On hold")}
        >
          {holds.length} active holds ·{" "}
          {cases.filter((c) => c.contactHold || c.hold).length} loans blocked
          from contact, including linked loans <ArrowUpRight />
        </button>
      )}
      <div className="split equal">
        <article className="stack">
          <div className="row">
            <h2>Needs attention</h2>
            <span className="tag Digital">Today</span>
          </div>
          {issues.map(([label, help, r], i) => (
            <button
              className="attention"
              key={r}
              onClick={() => t.nav("Cases", r)}
            >
              <span className={"bullet b" + i} />
              <div>
                <b>{label}</b>
                <small>{help}</small>
              </div>
              <b>{counts[i]}</b>
              <ChevronRight />
            </button>
          ))}
          <button className="attention" onClick={() => t.nav("Approvals")}>
            <span className="bullet" />
            <div>
              <b>Pending decisions</b>
              <small>Review proposals before expiry</small>
            </div>
            <b>{plans.filter((p) => p.status === "Pending").length}</b>
            <ChevronRight />
          </button>
        </article>
        <article className="stack">
          <div className="row">
            <h2>Team workload</h2>
          </div>
          <Capacity t={t} />
          <small>Current assignment count by agent</small>
        </article>
      </div>
      <article className="flush">
        <div className="row pad">
          <h2>Branch queues</h2>
          <button className="textAction" onClick={() => t.nav("Cases")}>
            All cases <ArrowRight />
          </button>
        </div>
        <div className="scroll">
          <table className="branches">
            <thead>
              <tr>
                {[
                  "City",
                  "Cases",
                  "Outstanding",
                  "Ready to assign",
                  "Holds",
                  "Near NPA",
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {branches.map(({ city, rows }) => (
                <tr key={city} onClick={() => t.nav("Cases", city)}>
                  <td>
                    <button>{city}</button>
                  </td>
                  <td data-label="Cases">{rows.length}</td>
                  <td data-label="Outstanding">
                    {money(total(rows.map((c) => c.amount)))}
                  </td>
                  <td data-label="Ready to assign">
                    {rows.filter(ready).length}
                  </td>
                  <td data-label="Holds">
                    {rows.filter((c) => c.contactHold || c.hold).length}
                  </td>
                  <td data-label="Near NPA">{rows.filter(urgent).length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </div>
  );
}
export function Field({ t }: { t: Tools }) {
  const { user } = t.data;
  const cases = t.data.cases.filter((c) => c.open !== false);
  const done = (c: Loan) =>
    c.events.some(
      (e) => e.type === "visit" && e.by === user.id && e.date === day(),
    );
  const [filter, set] = useState("To visit");
  const today = day();
  const group = (c: Loan) =>
    c.contactHold || c.hold
      ? "On hold"
      : done(c)
        ? "Completed"
        : !scheduled(c)
          ? "Unscheduled"
          : c.task!.date < today
            ? "Overdue"
            : c.task!.date === today
              ? "Today"
              : "Upcoming";
  const dueNow = cases.filter(
    (c) => !c.contactHold && !c.hold && scheduled(c) && c.task!.date <= today,
  );
  const completed = cases.filter(done);
  const pending = dueNow.filter((c) => !done(c));
  const groups =
    filter === "To visit"
      ? ["Overdue", "Today", "Upcoming", "Unscheduled"]
      : [filter];
  const rows = cases
    .filter((c) => groups.includes(group(c)))
    .sort(
      (a, b) =>
        ((a.task?.date || "") + (a.task?.at || "")).localeCompare(
          (b.task?.date || "") + (b.task?.at || ""),
        ) || Number(b.score) - Number(a.score),
    );
  useEffect(() => {
    t.track?.("Today’s visits", "Filtered", { status: filter }, rows);
  }, [filter]);
  const sections = groups.flatMap((label) =>
    Array.from(
      new Set(rows.filter((c) => group(c) === label).map((c) => c.city)),
    ).map((city) => ({ label, city })),
  );
  return (
    <div className="stack">
      <article className="routehead">
        <div>
          <small>{displayDate(day())}</small>
          <h1>
            {pending.length
              ? pending.length + " visits due"
              : "No visits due today"}
          </h1>
          <p>
            {completed.length} visited today ·{" "}
            {cases.filter((c) => group(c) === "On hold").length} on hold
          </p>
          {!!dueNow.length && (
            <>
              <small>
                {dueNow.length - pending.length} of {dueNow.length} due visits
                completed
              </small>
              <progress
                aria-label="Due visits completed"
                value={dueNow.length - pending.length}
                max={dueNow.length}
              />
            </>
          )}
        </div>
        <Route />
      </article>
      <div className="tabs">
        {["To visit", "Completed", "On hold"].map((k) => (
          <button
            key={k}
            aria-pressed={k === filter}
            className={k === filter ? "current" : ""}
            onClick={() => set(k)}
          >
            {k}
          </button>
        ))}
      </div>
      {!rows.length && (
        <article className="empty">
          <h2>
            {cases.length ? "No visits in this view" : "No cases assigned"}
          </h2>
          {filter !== "To visit" && (
            <button className="btn" onClick={() => set("To visit")}>
              Show visits due
            </button>
          )}
        </article>
      )}
      {sections.map(({ city, label }) => (
        <div className="stack" key={label + city}>
          <h2 className="city">
            <MapPin />
            {label === "Upcoming" ? "Upcoming visits" : label} · {city} ·{" "}
            {rows.filter((c) => group(c) === label && c.city === city).length}
          </h2>
          <div className="visits">
            {rows
              .filter((c) => group(c) === label && c.city === city)
              .map((c) => (
                <article className="stack" key={c.id}>
                  <div className="row">
                    <b>
                      {scheduled(c) ? displayDate(c.task!.date) + " · " : ""}
                      {c.id}
                    </b>
                    <span className="tag Field">{c.dpd ?? "—"} DPD</span>
                  </div>
                  <div className="row">
                    <h2>
                      {c.arrears != null
                        ? rupee(c.arrears) + " overdue"
                        : rupee(c.amount) + " outstanding"}
                    </h2>
                  </div>
                  <p>{done(c) ? c.outcome : next(c)}</p>
                  <button className="btn" onClick={() => t.details(c)}>
                    Open visit <ChevronRight />
                  </button>
                </article>
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}
export function callingQueue(t: Tools, view: string) {
  const rows = t.data.cases
    .filter(
      (c) =>
        view === "All" ||
        (view === "Eligible" ? !c.blocked?.call : scheduled(c)),
    )
    .sort(
      (a, b) =>
        Number(!!a.blocked?.call) - Number(!!b.blocked?.call) ||
        Number(scheduled(b) && b.task!.date <= day()) -
          Number(scheduled(a) && a.task!.date <= day()) ||
        Number(b.score) - Number(a.score),
    );
  return rows.filter((c) => c.open !== false);
}
export function Caller({
  t,
  active,
  select,
  view,
  filter,
  rows,
}: {
  t: Tools;
  active: string;
  select: (s: string) => void;
  view: string;
  filter: (s: string) => void;
  rows: ReturnType<typeof callingQueue>;
}) {
  const c = rows.find((x) => x.id === active) || rows[0];
  useEffect(() => {
    t.track?.("Calling desk", "Filtered", { queue: view }, rows);
  }, [view]);
  useEffect(() => {
    if (c && active)
      t.track?.("Calling desk", "Selected", { queue: view }, [c]);
  }, [active]);
  return (
    <>
      {t.data.cases.length > 0 &&
        t.data.cases.every((x) => x.blocked?.call) && (
          <p className="warning">
            No calls available ·{" "}
            {t.remote && !t.data.synthetic
              ? "Contact disabled"
              : "Check holds and calling hours (8 am–7 pm IST)."}
          </p>
        )}
      <div className="desk">
        <article className="flush">
          <div className="row pad">
            <h2>
              {view === "All" ? "Queue" : view} · {rows.length}
            </h2>
            <Picker
              className="btn"
              aria-label="Calling queue"
              value={view}
              onChange={(e) => filter(e.target.value)}
            >
              {["All", "Eligible", "Callbacks"].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </Picker>
          </div>
          <div className="queue">
            {rows.map((r) => (
              <button
                key={r.id}
                aria-current={c === r ? "true" : undefined}
                className={"eventline " + (c === r ? "chosen" : "")}
                onClick={() => select(r.id)}
              >
                <span className={"bullet " + (r.blocked?.call ? "b1" : "b2")} />
                <div>
                  <b>
                    {r.id} · {r.city}
                  </b>
                  <small>
                    {r.blocked?.call ? "Blocked" : "Eligible"} · {next(r)} ·{" "}
                    {r.dpd ?? "—"} DPD
                  </small>
                </div>
                <ChevronRight />
              </button>
            ))}
          </div>
        </article>
        {c ? (
          <>
            <article className="stack">
              <div className="row">
                <h2>{c.id}</h2>
                <button className="textAction" onClick={() => t.details(c)}>
                  Full case <ArrowUpRight />
                </button>
              </div>
              <p>
                {c.city} · {c.product}
              </p>
              <h1>{rupee(c.amount)}</h1>
              <small>
                Outstanding ·{" "}
                {c.arrears != null
                  ? rupee(c.arrears) + " overdue"
                  : "Overdue amount unavailable"}
              </small>
              <Contact c={c} caller />
              <a
                className="textAction callJump"
                href="#record"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById("record")?.focus();
                }}
              >
                Record outcome ↓
              </a>
              <h2>Next follow-up</h2>
              <p>{next(c)}</p>
              <h2>Last outcome</h2>
              <p>{c.outcome || "No previous outcome"}</p>
              {c.promises.map((p, i) => (
                <div className="box" key={i}>
                  {rupee(p.amount)} · {p.status}
                  <small>Due {p.due}</small>
                </div>
              ))}
              <button
                className="btn"
                onClick={() =>
                  select(rows[(rows.indexOf(c) + 1) % rows.length].id)
                }
              >
                Next case <ArrowRight />
              </button>
            </article>
            <article className="stack">
              <h2 id="record" tabIndex={-1}>
                Record outcome · {c.id}
              </h2>
              <ActionForm key={c.id + c.version} c={c} t={t} />
            </article>
          </>
        ) : (
          <article className="empty">
            <h2>
              {t.data.cases.length
                ? "No cases in this queue"
                : "No cases assigned"}
            </h2>
            {view !== "All" && (
              <button className="btn" onClick={() => filter("All")}>
                Show all cases
              </button>
            )}
          </article>
        )}
      </div>
    </>
  );
}
