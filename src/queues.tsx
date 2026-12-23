import { Administration } from "./administration";
import { Picker } from "@/components/ui/Picker";
import { Filters } from "@/components/ui/Filters";
import { distribute, batchLimit } from "./advisor";
import { useEffect, useState } from "react";
import { Search, ArrowRight, ChevronRight } from "lucide-react";
import {
  Tools,
  matchRoute,
  caseScope,
  Loan,
  day,
  displayDate,
  labels,
  stamp,
  ready,
  next,
  money,
  rupee,
  total,
  channels,
  roles,
  initials,
  urgent,
  broken,
  scheduled,
  receiptLabel,
} from "./domain";
import { Capacity } from "./desks";
export function CaseTable({
  t,
  rows,
  allocation = false,
  clearSearch,
  sort,
  order,
  limit,
  more,
  filters,
  setFilters,
}: {
  t: Tools;
  rows: Loan[];
  allocation?: boolean;
  clearSearch: () => void;
  sort: string;
  order: (v: string) => void;
  limit: number;
  more: (n: number) => void;
  filters: { status: string; city: string; channel: string; check: string[] };
  setFilters: (f: typeof filters) => void;
}) {
  const [owner, assign] = useState(""),
    [reason, note] = useState("");
  const { city, channel, check, status } = filters;
  const set = (check: string[]) => setFilters({ ...filters, check });
  const { pool, matches } = caseScope(rows, filters);
  const sorted = matches.sort(caseOrder(sort));
  const display = sorted.slice(0, limit);
  const checked = new Set(check);
  const selected = sorted.filter((x) => checked.has(x.id));
  const candidates = allocation
    ? (selected.length ? selected : sorted)
        .filter(ready)
        .sort((a, b) => Number(b.score) - Number(a.score))
    : [];
  const batch = candidates.slice(0, batchLimit);
  const overrides = selected.filter((c) => c.owner !== Number(owner));
  const all = sorted.length > 0 && selected.length === sorted.length;
  const scopes = [
    "All",
    "Due today",
    "Unassigned",
    "On hold",
    "Near NPA",
    "Broken",
  ].filter((k) => k !== "Unassigned" || t.data.allowed.includes("allocate"));
  const scopeLabel = (k: string) =>
    k === "Broken"
      ? "Broken promises"
      : k === "Due today"
        ? "Promises due"
        : k === "Unassigned"
          ? "Ready to assign"
          : k;
  const menu = (
    label: string,
    items: string[],
    v: string,
    set: (v: string) => void,
  ) => (
    <Picker
      aria-label={label}
      value={v}
      onChange={(e) => {
        set(e.target.value);
      }}
    >
      {label !== "Sort" && <option value="">{label}</option>}
      {items.map((i) => (
        <option key={i}>{i}</option>
      ))}
    </Picker>
  );
  return (
    <div className="stack">
      {!allocation && (
        <div className="scopeChips" role="group" aria-label="Case filters">
          {scopes.map((k) => (
            <button
              key={k}
              aria-pressed={k === status}
              onClick={() => {
                setFilters({ ...filters, status: k, check: [] });
                more(20);
              }}
            >
              {scopeLabel(k)}
              <b>{pool.filter((c) => matchRoute(c, k)).length}</b>
            </button>
          ))}
        </div>
      )}
      {allocation && check.length > selected.length && (
        <p role="status">
          Some selected loans are hidden. Clear the search to preview this
          selection.{" "}
          <button
            className="textAction"
            onClick={() =>
              document.querySelector<HTMLInputElement>("#search")?.focus()
            }
          >
            Review search
          </button>
        </p>
      )}
      {allocation && (
        <div className="split equal allocateWork">
          <article className="stack">
            <h2>Team workload</h2>
            <small>All assigned cases across the team</small>
            <Capacity t={t} />
          </article>
          <article className="stack">
            <h2>Workload balancing</h2>
            <p className="balanceHint">
              Preview unassigned cases, highest score first. The least loaded
              agent in each channel receives the next case.
            </p>
            <div className="info">
              {[
                ["Eligible", sorted.filter(ready).length],
                [
                  "Already assigned",
                  sorted.filter((c) => c.owner !== null).length,
                ],
                [
                  "Unassigned on hold",
                  sorted.filter((c) => c.owner === null && c.contactHold)
                    .length,
                ],
                [
                  "Digital or missing inputs",
                  sorted.filter(
                    (c) =>
                      c.owner === null &&
                      !c.contactHold &&
                      ["Digital", "Review"].includes(c.route),
                  ).length,
                ],
              ].map(([label, n]) => (
                <div className="row" key={label}>
                  {label}
                  <b>{n}</b>
                </div>
              ))}
            </div>
            <button
              className="primary"
              disabled={
                t.busy ||
                check.length !== selected.length ||
                !(selected.length ? selected : sorted).some(ready)
              }
              onClick={() =>
                t.remote
                  ? t.preview({
                      items: distribute(batch, t.data.cases, t.data.users),
                    })
                  : t.preview({
                      auto: true,
                      ids: batch.map((c) => c.id),
                    })
              }
            >
              Balance {batch.length} eligible <ArrowRight />
            </button>
            {candidates.length > batchLimit && (
              <small>
                {candidates.length - batchLimit} more eligible. Refresh after
                approval to balance the next batch.
              </small>
            )}
          </article>
        </div>
      )}
      <article className="flush">
        <div className="row pad wrap">
          <h2>
            {sorted.length} {sorted.length === 1 ? "case" : "cases"}
          </h2>
          <div className="toolbar">
            <Filters
              values={{ city, channel, status: status === "All" ? "" : status }}
              apply={(v) => {
                setFilters({
                  ...filters,
                  ...v,
                  status: v.status || "All",
                  check: [],
                });
                more(20);
              }}
            >
              {(v, set) => (
                <>
                  {!allocation && (
                    <div className="mobileScope">
                      <Picker
                        aria-label="Case status"
                        value={v.status}
                        onChange={(e) => set({ status: e.target.value })}
                      >
                        {scopes.map((k) => (
                          <option key={k} value={k === "All" ? "" : k}>
                            {scopeLabel(k)} ·{" "}
                            {
                              caseScope(rows, { ...v, status: k }).matches
                                .length
                            }
                          </option>
                        ))}
                      </Picker>
                    </div>
                  )}
                  {menu(
                    "All cities",
                    Array.from(new Set(rows.map((c) => c.city))).sort(),
                    v.city,
                    (city) => set({ city }),
                  )}
                  {menu("All routes", channels, v.channel, (channel) =>
                    set({ channel }),
                  )}
                </>
              )}
            </Filters>
            {menu(
              "Sort",
              ["Priority", "DPD", "Outstanding", "Score"],
              sort,
              (value) => {
                order(value);
                more(20);
              },
            )}
          </div>
        </div>
        {allocation && (
          <div className="batch">
            <label className="check">
              <input
                type="checkbox"
                checked={all}
                onChange={() => set(all ? [] : sorted.map((c) => c.id))}
              />
              {selected.length
                ? selected.length + " selected"
                : "Select all " + sorted.length + " filtered cases"}
            </label>
            {selected.length > 0 && (
              <>
                <Picker
                  className="btn"
                  aria-label="Choose agent"
                  searchable
                  value={owner}
                  onChange={(e) => assign(e.target.value)}
                >
                  <option value="">Choose agent</option>
                  {t.data.users
                    .filter((u) => ["field", "caller"].includes(u.role))
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} · {roles[u.role]} ·{" "}
                        {t.data.cases.filter((c) => c.owner === u.id).length}{" "}
                        assigned
                      </option>
                    ))}
                </Picker>
                <input
                  aria-label="Override reason"
                  placeholder="Override reason"
                  value={reason}
                  onChange={(e) => note(e.target.value)}
                />
                <button
                  className="primary"
                  disabled={
                    check.length !== selected.length ||
                    !owner ||
                    !selected.some((c) => c.owner !== Number(owner)) ||
                    t.busy
                  }
                  onClick={() =>
                    t.preview({
                      items: overrides.slice(0, batchLimit).map((c) => ({
                        id: c.id,
                        version: c.version,
                        type: "allocate",
                        owner: Number(owner),
                        note: reason,
                      })),
                    })
                  }
                >
                  Assign{" "}
                  {overrides.length > batchLimit
                    ? batchLimit + " of " + overrides.length
                    : overrides.length}{" "}
                  selected
                </button>
              </>
            )}
          </div>
        )}
        <div className="scroll">
          <table className="casegrid">
            <thead>
              <tr>
                {[
                  "Case / owner",
                  "City / activity",
                  "Outstanding",
                  "DPD",
                  "Score",
                  "Route",
                  "Status / next step",
                  "",
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {display.map((c) => (
                <tr key={c.id} onClick={() => t.details(c)}>
                  <td>
                    <div className="flex items-center gap-2">
                      {allocation && (
                        <label
                          className="caseSelect"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            aria-label={"Select " + c.id}
                            checked={check.includes(c.id)}
                            onChange={() =>
                              set(
                                check.includes(c.id)
                                  ? check.filter((k) => k !== c.id)
                                  : [...check, c.id],
                              )
                            }
                          />
                        </label>
                      )}
                      <button>{c.id}</button>
                    </div>
                    <small>{t.owner(c.owner)}</small>
                  </td>
                  <td>
                    {c.city}
                    <small>
                      {c.events.length
                        ? stamp(Math.max(...c.events.map((e) => e.time)))
                        : "No recorded activity"}
                    </small>
                  </td>
                  <td>
                    {rupee(c.amount)}
                    <small>
                      {c.arrears == null
                        ? "Arrears unknown"
                        : rupee(c.arrears) + " overdue"}
                    </small>
                  </td>
                  <td>{c.dpd ?? "—"}</td>
                  <td>
                    <span
                      className={
                        "score " +
                        (Number(c.score) >= 65
                          ? "high"
                          : Number(c.score) >= 35
                            ? "mid"
                            : "")
                      }
                    >
                      {c.score ?? "—"}
                    </span>
                  </td>
                  <td>
                    <span className={"tag " + c.route}>{c.route}</span>
                  </td>
                  <td className={c.contactHold ? "holdtext" : ""}>
                    {c.open == null ? "Unknown" : c.open ? "Open" : "Closed"}
                    <small>{next(c)}</small>
                  </td>
                  <td>
                    <ChevronRight />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!sorted.length && (
          <div className="empty" role="status">
            {t.data.cases.length ? (
              <>
                <h2>No cases match these filters</h2>
                <button className="btn" onClick={clearSearch}>
                  Clear filters
                </button>
              </>
            ) : (
              <h2>
                {["caller", "field"].includes(t.data.user.role)
                  ? "No cases assigned"
                  : "No cases in this workspace"}
              </h2>
            )}
          </div>
        )}
        {limit < sorted.length && (
          <button className="entry textAction" onClick={() => more(limit + 50)}>
            Show more
          </button>
        )}
      </article>
    </div>
  );
}
export type LedgerState = {
  filter: string;
  limit: number;
  q: string;
  from: string;
  to: string;
};
export function Ledger({
  memory,
  memoryKey,
  since,
  activeOnly,
  t,
  page,
  rows,
}: {
  t: Tools;
  page: string;
  memory: Record<string, LedgerState>;
  memoryKey: string;
  since?: string;
  activeOnly?: boolean;
  rows: Loan[];
}) {
  const initial = { filter: "", limit: 40, q: "", from: "", to: "" };
  const [state, update] = useState(memory[memoryKey] ?? initial);
  function patch(next: Partial<LedgerState>) {
    const value = { ...state, limit: 40, ...next };
    memory[memoryKey] = value;
    update(value);
  }
  const { filter, limit, q, from, to } = state;
  const promises = page === "Promises",
    holds = page === "Exceptions",
    pay = page === "Payments";
  const heads = promises
    ? ["Due", "Promised", "Received", "Remaining", "Grace through"]
    : holds
      ? ["Opened", "Reason", "Owner", "Age", "Hold"]
      : pay
        ? ["Date", "Amount", "Source"]
        : ["Due", "Time (IST)", "Owner"];
  const entries = rows
    .flatMap((c) => {
      if (promises)
        return c.promises
          .filter((p) => !activeOnly || !["Broken", "Kept"].includes(p.status))
          .map((p) => ({
            c,
            status: p.status,
            fields: [
              p.due,
              rupee(p.amount),
              rupee(p.paid),
              rupee(p.amount - p.paid),
              p.grace,
            ],
          }));
      if (holds)
        return c.issue
          ? [
              {
                c,
                status: c.issue.status,
                fields: [
                  c.issue.opened,
                  c.issue.reason,
                  t.owner(c.issue.owner),
                  Math.floor(
                    (Date.parse(day()) - Date.parse(c.issue.opened)) / 86400000,
                  ) + "d",
                  c.hold || "Released",
                ],
              },
            ]
          : [];
      if (pay)
        return [
          ...c.payments
            .filter((p) => !since || (p.date >= since && p.date <= day()))
            .map((p) => ({
              c,
              status: "Recorded",
              fields: [
                p.date,
                rupee(p.amount),
                [receiptLabel(p, t.remote), p.receipt]
                  .filter(Boolean)
                  .join(" · "),
              ],
            })),
          ...c.events
            .filter((e) => !since && e.type === "link")
            .map((e) => ({
              c,
              status: "Simulated",
              fields: [
                new Date(e.time + 19800000).toISOString().slice(0, 10),
                "—",
                "Link request",
              ],
            })),
        ];
      return c.task
        ? [
            {
              c,
              status:
                scheduled(c) && c.task.date < day() ? "Overdue" : c.task.status,
              fields: [c.task.date, c.task.at, t.owner(c.owner)],
            },
          ]
        : [];
    })
    .sort(
      (a, b) =>
        Number(promises && a.status === "Kept") -
          Number(promises && b.status === "Kept") ||
        (pay ? -1 : 1) * a.fields[0].localeCompare(b.fields[0]),
    );
  const visible = entries.filter(
    (e) =>
      (!filter || e.status === filter) &&
      (!from || e.fields[0] >= from) &&
      (!to || e.fields[0] <= to) &&
      [e.c.id, ...e.fields]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  useEffect(() => {
    t.track?.(
      page,
      "Filtered",
      { status: filter, search: !!q, from, to },
      visible.map((e) => e.c),
    );
  }, [page, filter, q, from, to, rows.length]);
  return (
    <article className="flush ledgerPanel">
      <div className="ledgerFilters">
        <h2>
          {visible.length} {visible.length === 1 ? "record" : "records"}
        </h2>
        <label className="ledgerSearch">
          <Search />
          <input
            type="search"
            aria-label="Search records"
            placeholder="Loan or record…"
            value={q}
            onChange={(e) => patch({ q: e.target.value })}
          />
        </label>
        <label>
          From{" "}
          <input
            type="date"
            value={from}
            max={to}
            onChange={(e) => patch({ from: e.target.value })}
          />
        </label>
        <label>
          Through{" "}
          <input
            type="date"
            value={to}
            min={from}
            onChange={(e) => patch({ to: e.target.value })}
          />
        </label>
        <Picker
          className="btn"
          aria-label="Status"
          value={filter}
          onChange={(e) => {
            const status = e.target.value;
            patch({ filter: status });
          }}
        >
          <option value="">All statuses</option>
          {Array.from(new Set(entries.map((e) => e.status))).map((k) => (
            <option key={k}>{k}</option>
          ))}
        </Picker>{" "}
        {(filter || from || to || q) && (
          <button
            className="textAction ledgerReset"
            onClick={() => patch(initial)}
          >
            Reset
          </button>
        )}
      </div>
      {from && to && from > to && (
        <p role="alert">Through must be on or after From.</p>
      )}
      <div className="ledgerCards">
        {visible.slice(0, limit).map(({ c, fields, status }, i) => (
          <button className="ledgerCard" key={i} onClick={() => t.details(c)}>
            <span className="ledgerTop">
              <b>{c.id}</b>
              <span
                className={
                  "tag " +
                  ([
                    "Overdue",
                    "Broken",
                    "Open",
                    "Pending confirmation",
                  ].includes(status)
                    ? "Field"
                    : "Digital")
                }
              >
                {status}
              </span>
            </span>
            <span className="ledgerFacts">
              {fields.map((value, j) => (
                <span key={heads[j]}>
                  <small>{heads[j]}</small>
                  {displayDate(value)}
                </span>
              ))}
            </span>
          </button>
        ))}
      </div>
      <div className="scroll ledgerDesktop">
        <table className="ledger">
          <thead>
            <tr>
              {["Loan", ...heads, "Status"].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.slice(0, limit).map(({ c, fields, status }, i) => (
              <tr key={i} onClick={() => t.details(c)}>
                <td>
                  <button>{c.id}</button>
                </td>
                {fields.map((k, j) => (
                  <td key={j} data-field={heads[j]}>
                    {displayDate(k)}
                  </td>
                ))}
                <td>
                  <span
                    className={
                      "tag " +
                      ([
                        "Overdue",
                        "Broken",
                        "Open",
                        "Pending confirmation",
                      ].includes(status)
                        ? "Field"
                        : "Digital")
                    }
                  >
                    {status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!visible.length && (
        <div className="empty">
          <h2>No matching records</h2>
          <button
            className="btn"
            onClick={() => {
              patch(initial);
              t.nav(page);
            }}
          >
            Clear filters
          </button>
        </div>
      )}
      {limit < visible.length && (
        <button
          className="entry textAction"
          onClick={() => patch({ limit: limit + 40 })}
        >
          More records
        </button>
      )}
    </article>
  );
}
export function Insights({ t }: { t: Tools }) {
  const [dimension, set] = useState<"city" | "product" | "bucket" | "route">(
    "city",
  );
  const data = t.data.cases;
  const groups = Array.from(new Set(data.map((c) => c[dimension] || "Unknown")))
    .map((key) => {
      const rows = data.filter((c) => (c[dimension] || "Unknown") === key);
      return { key, rows, amount: total(rows.map((c) => c.amount)) };
    })
    .sort((a, b) => b.amount - a.amount);
  return (
    <article className="stack">
      <div className="row">
        <h2>Exposure by {dimension}</h2>
        <Picker
          className="btn"
          aria-label="Group exposure by"
          value={dimension}
          onChange={(e) => set(e.target.value as typeof dimension)}
        >
          {["city", "bucket", "route", "product"].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </Picker>
      </div>
      {groups.map((g) => (
        <button
          className="barrow"
          key={g.key}
          onClick={() => t.nav("Cases", g.key)}
        >
          <div>
            <b>{g.key}</b>
            <small>
              {g.rows.length} cases · {g.rows.filter(broken).length} with breaks
            </small>
          </div>
          <progress max={groups[0].amount} value={g.amount} />
          <b>{money(g.amount)}</b>
          <ChevronRight />
        </button>
      ))}
    </article>
  );
}
export function Team({ t }: { t: Tools }) {
  const [catalogue, showRoles] = useState(false),
    [review, confirmEdit] = useState(false),
    [requireL2, requireReview] = useState(false);
  const [id, set] = useState<number | null>(null),
    [allow, change] = useState<string[]>([]),
    [label, name] = useState("");
  const target = t.data.users.find((u) => u.id === id);
  return (
    <div className={"split roleDesk" + (target ? " inspecting" : "")}>
      <article className="flush">
        <div className="pad">
          {t.data.allowed.includes("roles") && <Administration t={t} />}
          <div className="tabs">
            {["People", "Group by role"].map((tab, i) => (
              <button
                key={tab}
                aria-pressed={catalogue === !!i}
                className={catalogue === !!i ? "current" : ""}
                onClick={() => {
                  showRoles(!!i);
                  confirmEdit(false);
                }}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>
        {catalogue
          ? Array.from(new Set(t.data.users.map((u) => u.role))).map((role) => (
              <div className="pad" key={role}>
                <h2>{roles[role]}</h2>
                {t.data.users
                  .filter((u) => u.role === role)
                  .map((u) => (
                    <button
                      className="eventline"
                      key={u.id}
                      onClick={() => {
                        set(u.id);
                        change(u.allow || []);
                        name(u.alias || roles[u.role]);
                        requireReview(u.level === 1);
                        confirmEdit(false);
                      }}
                    >
                      <span>
                        {u.name}
                        <small>
                          {u.alias || roles[role]}{" "}
                          {u.level ? "· L" + u.level : ""} ·{" "}
                          {u.allow?.length ?? 0} permissions
                        </small>
                      </span>
                      <ChevronRight />
                    </button>
                  ))}
              </div>
            ))
          : t.data.users.map((u) => (
              <button
                key={u.id}
                className={"eventline " + (id === u.id ? "chosen" : "")}
                onClick={() => {
                  set(u.id);
                  requireReview(u.level === 1);
                  confirmEdit(false);
                  change(u.allow || []);
                  name(u.alias || roles[u.role]);
                }}
              >
                <span className="avatar">{initials(u.name)}</span>
                <div>
                  <b>{u.name}</b>
                  <small>
                    {u.alias || roles[u.role]} ·{" "}
                    {t.data.cases.filter((c) => c.owner === u.id).length}{" "}
                    assignments
                  </small>
                </div>
                <ChevronRight />
              </button>
            ))}
      </article>
      <article className="stack">
        {target && (
          <button className="textAction backTeam" onClick={() => set(null)}>
            ← Back to team
          </button>
        )}
        <h2>{target?.name || "Permission review"}</h2>
        {target &&
        t.data.allowed.includes("roles") &&
        target.role !== "executive" &&
        target.id !== t.data.user.id ? (
          <>
            <p>
              Scope stays within the base role. Removing rights you do not hold
              requires a separate authorised administrator to restore them.
            </p>
            <Administration t={t} member={target} key={target.id} />
            <form
              className="editform"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!review) {
                  confirmEdit(true);
                  return;
                }
                const d = await t.api({
                  op: "roles",
                  target: id,
                  prior: target.allow,
                  requireReviewer: requireL2,
                  label,
                  allow,
                });
                if (d) {
                  t.say(d.result);
                  set(null);
                }
              }}
            >
              {!review && (
                <>
                  <small>
                    Give this restriction set a role name to reuse it for
                    another {roles[target.role].toLowerCase()}. Existing
                    permissions can only be narrowed.
                  </small>
                  {t.data.users.some(
                    (u) =>
                      u.role === target.role && u.alias && u.id !== target.id,
                  ) && (
                    <Picker
                      aria-label="Reuse restriction set"
                      value=""
                      onChange={(e) => {
                        const template = t.data.users.find(
                          (u) =>
                            u.id === Number(e.target.value) &&
                            u.role === target.role &&
                            u.alias,
                        );
                        if (template) {
                          name(template.alias!);
                          change(
                            (target.allow ?? []).filter((a) =>
                              template.allow?.includes(a),
                            ),
                          );
                          requireReview(
                            target.level === 1 || template.level === 1,
                          );
                        }
                      }}
                    >
                      <option value="">Reuse restriction set</option>
                      {t.data.users
                        .filter(
                          (u) =>
                            u.role === target.role &&
                            u.alias &&
                            u.id !== target.id,
                        )
                        .map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.alias} · {u.name}
                          </option>
                        ))}
                    </Picker>
                  )}
                  <label>
                    Role label
                    <input
                      value={label}
                      onChange={(e) => name(e.target.value)}
                      required
                    />
                  </label>
                  {t.remote && target.role === "manager" && (
                    <label className="check">
                      <input
                        key={target.id}
                        type="checkbox"
                        name="requireReviewer"
                        checked={requireL2}
                        onChange={(e) => requireReview(e.target.checked)}
                        disabled={target.level === 1}
                      />
                      Require independent L2 approval (L1 restriction)
                    </label>
                  )}
                  {target.allow?.map((a) => (
                    <label className="check" key={a}>
                      <input
                        type="checkbox"
                        checked={allow.includes(a)}
                        onChange={() =>
                          change(
                            allow.includes(a)
                              ? allow.filter((k) => k !== a)
                              : [...allow, a],
                          )
                        }
                      />
                      {labels[a] || a}
                    </label>
                  ))}
                </>
              )}
              {review && (
                <div className="box stack" role="status">
                  <h3>
                    {target.name} · {label}
                  </h3>
                  <p>
                    Removed ·{" "}
                    {target.allow
                      ?.filter((k) => !allow.includes(k))
                      .map((k) => labels[k] || k)
                      .join(", ") || "None"}
                  </p>
                  <p>
                    Retained ·{" "}
                    {allow.map((k) => labels[k] || k).join(", ") || "None"}
                  </p>
                  <p>Added · None</p>
                  {t.remote && target.role === "manager" && (
                    <p>
                      {requireL2
                        ? "L1 · Independent L2 approval required"
                        : "L2 · Standard approval"}
                    </p>
                  )}
                  <button
                    type="button"
                    className="btn"
                    onClick={() => confirmEdit(false)}
                  >
                    Edit restrictions
                  </button>
                </div>
              )}
              <small>
                {allow.length} of {target.allow?.length ?? 0} existing
                permissions retained
              </small>
              <button disabled={t.busy || !label.trim()} className="primary">
                {review ? "Apply restrictions" : "Review restrictions"}
              </button>
            </form>
          </>
        ) : (
          <p>
            {target
              ? roles[target.role] +
                " · " +
                (target.allow?.map((a) => labels[a]).join(", ") || "View only")
              : "Select a team member to review their role."}
          </p>
        )}
      </article>
    </div>
  );
}

export const caseOrder = (sort: string) => (a: Loan, b: Loan) =>
  sort === "DPD"
    ? (b.dpd ?? 0) - (a.dpd ?? 0)
    : sort === "Outstanding"
      ? b.amount - a.amount
      : sort === "Score"
        ? Number(b.score) - Number(a.score)
        : Number(b.escalated || false) - Number(a.escalated || false) ||
          Number(urgent(b)) - Number(urgent(a)) ||
          Number(b.score) - Number(a.score);
