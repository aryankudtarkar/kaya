import { Picker } from "@/components/ui/Picker";
import { useState, useEffect, useRef } from "react";
import { ChevronRight, ShieldCheck } from "lucide-react";
import {
  Tools,
  Item,
  Plan,
  labels,
  money,
  total,
  stamp,
  rupee,
  next,
  alertsFor,
  exportFile,
} from "./domain";
import { Capacity } from "./desks";
import { Changes, HistoryList } from "./audit";
export function Review({
  context,
  t,
  p,
  finish,
}: {
  t: Tools;
  context?: { filter: string; scope: string[]; excluded?: string[] };
  p: Plan;
  finish: (decision: string, reason: string) => void;
}) {
  const [edits, edit] = useState<Item[] | null>(null),
    [reason, set] = useState(""),
    [query, find] = useState(""),
    [limit, more] = useState(8);
  const versions = new Map(t.data.cases.map((c) => [c.id, c.version]));
  const stale =
    p.status === "Pending" &&
    p.items.some((a) => a.version != null && versions.get(a.id) !== a.version);
  const list = edits || p.items,
    ids = new Set(list.map((i) => i.id)),
    cases = t.data.cases.filter((c) => ids.has(c.id)),
    allocation = p.items.every((a) => a.type === "allocate");
  const matches = list
    .map((a, i) => ({ a, i }))
    .filter(({ a }) =>
      [a.id, labels[a.type], a.owner == null ? "" : t.owner(a.owner)]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    );
  return (
    <div className="stack">
      <div className="intro">
        <span className="eyebrow">
          {p.source || "Workspace"} · {p.status}
        </span>
        <h1>
          {list.length} {p.status === "Approved" ? "applied" : "proposed"}{" "}
          {list.length === 1 ? "action" : "actions"}
        </h1>
        <p>
          {ids.size} {ids.size === 1 ? "case" : "cases"} ·{" "}
          {cases.length === ids.size
            ? rupee(total(cases.map((c) => c.amount)))
            : "Multiple pages · see cases for"}{" "}
          outstanding
        </p>
        <small>
          {stamp(p.created)} IST · {t.data.policy}
        </small>
      </div>
      {context && (
        <div className="box">
          <b>
            {context.filter} · {context.scope.length} in scope
          </b>
          {!!context.excluded?.length && (
            <details>
              <summary>{context.excluded.length} excluded</summary>
              {context.excluded.map((item, i) => (
                <small key={i}>{item}</small>
              ))}
            </details>
          )}
        </div>
      )}
      {allocation && <Capacity t={t} changes={list} />}
      {p.reason && <blockquote>{p.reason}</blockquote>}
      {p.status === "Expired" && (
        <p>Preview expired. Create a new proposal to recheck the cases.</p>
      )}
      {stale && (
        <p className="warning" role="alert">
          Case details changed or are unavailable. Close this preview and review
          the current cases before creating another.
        </p>
      )}
      <details open={p.status === "Approved"}>
        <summary>Audit evidence</summary>
        <HistoryList
          t={t}
          events={t.data.logs.filter((e) => e.plan === p.id)}
        />
      </details>
      <h2>Action details</h2>
      {list.length > 1 && (
        <>
          <input
            type="search"
            aria-label="Search proposed changes"
            placeholder="Case, action or assignee"
            value={query}
            onChange={(e) => {
              find(e.target.value);
              more(8);
            }}
          />
          <small role="status">
            Showing {Math.min(limit, matches.length)} of {matches.length}{" "}
            matches · Decision applies to all {list.length} actions
          </small>
        </>
      )}
      {matches.slice(0, limit).map(({ a, i }) => (
        <div className="box" key={a.id + a.type}>
          {allocation &&
          !edits &&
          p.transitions?.[i]?.changes.some((d) => d.field === "Owner") ? (
            <>
              <b>{a.id}</b>
              <Changes changes={p.transitions[i].changes} owner={t.owner} />
            </>
          ) : (
            <>
              <b>
                {i + 1}. {labels[a.type]} · {a.id}
              </b>
              <p>
                {a.owner != null ? "→ " + t.owner(a.owner) : ""} {a.result}{" "}
                {a.reason} {a.amount && rupee(a.amount)} {a.date} {a.at}
              </p>

              {!edits && p.transitions?.[i] && (
                <details>
                  <summary>Inspect changes</summary>
                  <Changes changes={p.transitions[i].changes} owner={t.owner} />
                </details>
              )}
            </>
          )}{" "}
          {a.note && <p>{a.note}</p>}
          {edits && (
            <div className="row">
              <Picker
                value={a.owner}
                aria-label={"Reassign " + a.id}
                onChange={(e) =>
                  edit(
                    edits.map((x) =>
                      x.id === a.id ? { ...x, owner: +e.target.value } : x,
                    ),
                  )
                }
              >
                {t.data.users
                  .filter(
                    (u) =>
                      u.role ===
                      t.data.users.find((x) => x.id === a.owner)?.role,
                  )
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
              </Picker>
              <button
                className="btn"
                onClick={() => edit(edits.filter((x) => x.id !== a.id))}
              >
                Remove
              </button>
            </div>
          )}
        </div>
      ))}
      {matches.length > limit && (
        <button className="btn" onClick={() => more(limit + 50)}>
          Show more
        </button>
      )}
      {p.status === "Pending" && (
        <>
          {edits ? (
            <>
              <p>
                Changes require a new preview. This replaces the original
                proposal.
              </p>
              <div className="pills">
                <button
                  className="primary"
                  disabled={stale || !list.length || t.busy}
                  onClick={() => t.preview({ items: list, replaces: p.id })}
                >
                  Preview changes
                </button>
                <button className="btn" onClick={() => edit(null)}>
                  Cancel
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="safe">
                <ShieldCheck />
                Permissions and policy will be checked again. No changes yet.
                Expires at {stamp(p.created + 900000)} IST.
              </div>
              <input
                aria-label="Rejection reason"
                placeholder="Reason if rejecting (optional)"
                maxLength={500}
                value={reason}
                onChange={(e) => set(e.target.value)}
              />
              <div className="pills">
                <button
                  className="primary"
                  disabled={
                    stale ||
                    !list.length ||
                    t.busy ||
                    !!(p.needsReview && p.mine)
                  }
                  onClick={() => finish("approve", "")}
                >
                  {p.needsReview && p.mine
                    ? "Awaiting L2 review"
                    : "Approve " +
                      list.length +
                      (list.length === 1 ? " action" : " actions")}
                </button>
                {allocation && p.mine !== false && (
                  <button className="btn" onClick={() => edit(p.items)}>
                    Edit batch
                  </button>
                )}
                <button
                  disabled={t.busy}
                  className="btn"
                  onClick={() => finish("reject", reason)}
                >
                  Reject
                </button>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
export function Alerts({ t }: { t: Tools }) {
  const [all, show] = useState(false);
  const rows = t.data.cases
    .filter((c) => alertsFor(c).length && (all || !c.acknowledged))
    .sort(
      (a, b) =>
        Number(!!b.escalated) - Number(!!a.escalated) ||
        Number(b.score) - Number(a.score),
    );
  return (
    <>
      <label className="check">
        <input
          type="checkbox"
          checked={all}
          onChange={(e) => show(e.target.checked)}
        />
        Show acknowledged
      </label>
      <p>
        Acknowledging a loan clears its current alerts for you today. Changes
        can bring them back.
      </p>
      {!rows.length && <p>No open alerts.</p>}
      {rows.map((c, i) => (
        <div key={c.id} className="box">
          {(i === 0 || !!rows[i - 1].escalated !== !!c.escalated) && (
            <h3>{c.escalated ? "Escalated" : "Other alerts"}</h3>
          )}
          <button className="row w-full" onClick={() => t.details(c)}>
            <b>
              {c.id} · {c.city}
            </b>
            <ChevronRight />
          </button>
          <p>{alertsFor(c).join(" · ")}</p>
          <small>
            {t.owner(c.owner)} · {next(c)}
          </small>
          {!c.acknowledged && t.data.allowed.includes("ack") ? (
            <button
              className="textAction mt-2"
              onClick={() => t.api({ op: "ack", id: c.id })}
            >
              Acknowledge today
            </button>
          ) : (
            c.acknowledged && <small>Acknowledged</small>
          )}
        </div>
      ))}
    </>
  );
}
const keys = [
  "id",
  "city",
  "amount",
  "dpd",
  "delays",
  "cibil",
  "ratio",
  "broken",
  "months",
];
const fieldNames = [
  "Loan ID",
  "City",
  "Amount (₹)",
  "Days past due",
  "Past delays",
  "CIBIL score",
  "Outstanding ratio",
  "Broken promises",
  "Age in months",
];
export function Import({ t }: { t: Tools }) {
  const [rows, set] = useState<string[][]>([]),
    [map, assign] = useState<number[]>([]),
    [issues, warn] = useState<string[]>([]),
    [summary, review] = useState<Record<string, number>>();
  const [reviewed, bind] = useState<string>();
  const version = useRef(0);
  const feedback = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (summary || issues.length)
      feedback.current?.scrollIntoView({ block: "nearest" });
  }, [summary, issues]);
  async function read(file?: File) {
    const load = ++version.current;
    bind(undefined);
    set([]);
    review(undefined);
    warn([]);
    if (!file) return;
    if (file.size > 1400000) {
      warn(["File exceeds 1.4 MB"]);
      return;
    }
    try {
      const { parse } = await import("csv-parse/browser/esm/sync");
      const r: string[][] = parse(await file.text(), {
        skip_empty_lines: true,
        trim: true,
        bom: true,
      });
      if (load !== version.current) return;
      if (r.length < 2 || r.length > 10001) throw Error();
      set(r);
      assign(keys.map((k) => r[0].indexOf(k)));
    } catch {
      if (load !== version.current) return;
      warn(["Use a consistent CSV with headers and 1–10,000 rows."]);
    }
  }
  const csv = () =>
    [
      keys.join(),
      ...rows
        .slice(1)
        .map((r) =>
          map.map((i) => '"' + (r[i] || "").replaceAll('"', '""') + '"').join(),
        ),
    ].join("\n");
  return (
    <div className="stack">
      <p>
        Synthetic data only. Required columns are id, city and amount. Up to
        10,000 rows and 1.4 MB. Use whole rupees, a ratio from 0 to 1 and age in
        months. Leave unknown factors blank.
      </p>
      <button
        className="textAction"
        onClick={() =>
          exportFile(
            "kaya.csv",
            keys.join() + "\nDEMO-123,Pune,42000,78,3,540,0.8,1,19",
          )
        }
      >
        Download template
      </button>
      <label className="importFile">
        Loan file (.csv)
        <input
          type="file"
          accept=".csv"
          disabled={t.busy}
          onChange={(e) => read(e.target.files?.[0])}
        />
      </label>
      {rows.length > 0 && (
        <>
          <h2>
            Map columns · {rows.length - 1} {rows.length === 2 ? "row" : "rows"}
          </h2>
          <small>
            Optional scoring fields supplied on every row ·{" "}
            {
              map
                .slice(3)
                .filter(
                  (i) => i >= 0 && rows.slice(1).every((r) => r[i]?.trim()),
                ).length
            }{" "}
            of {keys.length - 3}. Product and arrears are unavailable from this
            template. To correct an existing city, open its case overview.
          </small>
          {keys.map((k, i) => (
            <label className="mapping" key={k}>
              {fieldNames[i]}
              {i < 3 ? " *" : ""}
              <Picker
                searchable
                disabled={t.busy}
                aria-label={"Column for " + fieldNames[i]}
                value={map[i]}
                onChange={(e) => {
                  assign(map.map((v, j) => (j === i ? +e.target.value : v)));
                  review(undefined);
                  warn([]);
                }}
              >
                <option value={-1}>Missing</option>
                {rows[0].map((h, j) => (
                  <option key={j} value={j}>
                    {h}
                  </option>
                ))}
              </Picker>
            </label>
          ))}
          {t.remote && rows.length > 1001 && (
            <small>
              {rows.length - 1} loans · {Math.ceil((rows.length - 1) / 1000)}{" "}
              batches. The full file is validated and saved together.
            </small>
          )}
          <button
            disabled={t.busy || map.slice(0, 3).includes(-1)}
            className="btn"
            onClick={async () => {
              const fields = map.filter((i) => i >= 0);
              if (new Set(fields).size !== fields.length) {
                warn(["Map each column only once"]);
                return;
              }
              const d = await t.api({ op: "inspect", csv: csv() });
              if (d) {
                const result = JSON.parse(d.result);
                bind(result.reviewed);
                warn(result.errors);
                review(result.summary);
              }
            }}
          >
            Validate import
          </button>
        </>
      )}
      {(!!issues.length || summary) && (
        <div className="stack importResult" aria-live="polite" ref={feedback}>
          {!!issues.length && (
            <div className="warning" role="alert">
              {issues.slice(0, 5).map((s) => (
                <p key={s}>{s}</p>
              ))}
              <button
                onClick={() => exportFile("issues.txt", issues.join("\n"))}
              >
                Download{" "}
                {issues.length === 1 ? "error" : issues.length + " errors"}
              </button>
            </div>
          )}
          {summary && !issues.length && (
            <>
              <h2>Import preview</h2>
              <div className="info">
                {Object.entries(summary).map(([k, n]) => (
                  <div key={k} className="row">
                    {k === "Missing" ? "Missing scoring data" : k}
                    <b>{n}</b>
                  </div>
                ))}
              </div>
              <button
                className="primary"
                disabled={!!issues.length || t.busy}
                onClick={async () => {
                  const d = await t.api({ op: "import", reviewed, csv: csv() });
                  if (d) {
                    t.nav("Cases");
                    t.say(d.result);
                  }
                }}
              >
                Confirm import
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
