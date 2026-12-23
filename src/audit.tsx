import { revealInView } from "./motion";
import { Picker } from "@/components/ui/Picker";
import { Filters } from "@/components/ui/Filters";
import { useState, useEffect } from "react";
import {
  Search,
  Download,
  ChevronRight,
  ShieldCheck,
  ShieldAlert,
  GitBranch,
  Clock3,
  GitMerge,
  Layers,
} from "lucide-react";
import {
  EventRow,
  Tools,
  stamp,
  labels,
  roles,
  rupee,
  exportFile,
  Change,
} from "./domain";
const legacy = (e: EventRow): EventRow => {
  if (e.status) return e;
  const [stage, kind] = e.text.split(" ");
  return {
    ...e,
    status: stage === "Approved" || stage === "Imported" ? "Applied" : stage,
    type:
      stage === "Imported"
        ? "import"
        : kind === "allocate"
          ? "allocate"
          : undefined,
    source: "Legacy",
    role: "",
    policy: "Unrecorded",
  };
};
const title = (e: EventRow) =>
  (
    ({
      allocate: "Case allocation",
      hold: "Collection hold",
      release: "Hold resolution",
      promise: "Promise to pay",
      call: "Call outcome",
      link: "Payment link",
      visit: "Field visit",
      note: "Agent note",
      follow: "Follow-up",
      roles: "Role permissions",
      import: "CSV import",
      investigate: "Dispute review",
      ack: "Alert acknowledged",
      resolve: "Task completed",
    }) as Record<string, string>
  )[e.type || ""] || e.text;
const localDay = (n: number) =>
  new Date(n + 19800000).toISOString().slice(0, 10);
export function Changes({
  changes,
  owner,
}: {
  changes: Change[];
  owner: Tools["owner"];
}) {
  const value = (key: string, v: string | number | null) =>
    key === "Owner" ? owner(v === null ? null : Number(v)) : (v ?? "—");
  return (
    <div className="delta">
      {changes.map((d) => (
        <div key={d.field}>
          <span>{d.field}</span>
          <s>{value(d.field, d.before)}</s>
          <span>→</span>
          <b>{value(d.field, d.after)}</b>
        </div>
      ))}
    </div>
  );
}
function EventHeading({ event: e }: { event: EventRow }) {
  return (
    <>
      <b>
        {title(e)} · {e.status || "Outcome unknown"}
      </b>
      <small>
        {e.actor || "Unknown actor"} · {stamp(e.time)} IST
      </small>
    </>
  );
}
export function HistoryList({
  events,
  t,
  grouped,
}: {
  events: EventRow[];
  t: Tools;
  grouped?: boolean;
}) {
  if (grouped && events.length) {
    const groups = new Map<string, EventRow[]>();
    events.forEach((e, i) => {
      const key = e.plan || e.uid || String(i);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(e);
    });
    return (
      <>
        {[...groups].map(([key, list]) => (
          <article key={key}>
            <EventHeading event={legacy(list[0])} />
            {t.data.plans.some((p) => p.id === key) && (
              <button className="textAction" onClick={() => t.showPlan(key)}>
                View proposal
              </button>
            )}
            <details>
              <summary>{list.length} recorded events</summary>
              <HistoryList events={list} t={t} />
            </details>
          </article>
        ))}
      </>
    );
  }
  return (
    <div className="history">
      {events.length === 0 && <p className="quiet">No recorded events yet.</p>}
      {events.slice(0, 100).map((l, i) => {
        const e = legacy(l);
        return (
          <details key={e.uid || i}>
            <summary>
              <span>
                <EventHeading event={e} />
              </span>
            </summary>
            <p>
              {e.reason || e.text} {e.amount ? rupee(e.amount) : ""}{" "}
              {e.result !== e.reason && e.result} {e.date} {e.at}
            </p>
            <Changes changes={e.changes || []} owner={t.owner} />
            <small>
              {e.source} · {e.policy} · {e.plan?.slice(0, 8)}
            </small>
          </details>
        );
      })}
    </div>
  );
}
export function Explorer({ t }: { t: Tools }) {
  const { logs, user, plans } = t.data;
  const personal = ["caller", "field"].includes(user.role);
  const [q, search] = useState(""),
    [who, actor] = useState(""),
    [status, setStatus] = useState(""),
    [kind, setKind] = useState(""),
    [from, start] = useState(""),
    [to, end] = useState(""),
    [source, origin] = useState(""),
    [selected, select] = useState(""),
    [max, show] = useState(30);
  const entries = logs
    .map(legacy)
    .filter(
      (e) =>
        !personal ||
        (e.actorId != null ? e.actorId === user.id : e.actor === user.name),
    );
  const groups = new Map<string, EventRow[]>();
  entries.forEach((e, i) => {
    const k = e.plan || e.batch || e.uid || String(e.seq ?? i);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(e);
  });
  const results = Array.from(
    groups,
    ([key, group]) =>
      [
        key,
        group.filter(
          (e) =>
            (!who || e.actor === who) &&
            (!kind || e.type === kind) &&
            (!source || e.source === source) &&
            (!status || e.status === status) &&
            (!from || localDay(e.time) >= from) &&
            (!to || localDay(e.time) <= to) &&
            [
              e.actor,
              e.id,
              e.text,
              e.plan,
              e.policy,
              e.role,
              e.city,
              e.reason,
              e.uid,
              e.hash,
            ]
              .join(" ")
              .toLowerCase()
              .includes(q.toLowerCase().trim()),
        ),
      ] as const,
  ).filter(([, rows]) => rows.length);
  useEffect(() => {
    if (!(q || who || kind || status || from || to || source || selected))
      return;
    const timer = setTimeout(
      () => {
        const selectedVisible = results.some(([key]) => key === selected);
        const shown = new Set(
          results
            .filter(([id]) => !selectedVisible || id === selected)
            .flatMap(([, events]) => events.map((e) => e.id)),
        );
        t.track?.(
          personal ? "My activity" : "Audit explorer",
          "Filtered",
          { kind, status, from, to, source, actorFilter: !!who, search: !!q },
          t.data.cases.filter((c) => shown.has(c.id)),
        );
      },
      q ? 350 : 0,
    );
    return () => clearTimeout(timer);
  }, [q, who, kind, status, from, to, source, selected]);
  const choices = (key: "actor" | "type" | "status" | "source") =>
    Array.from(
      new Set(entries.map((e) => e[key]).filter(Boolean) as string[]),
    ).sort();
  const menu = (
    key: "actor" | "type" | "status" | "source",
    name: string,
    value: string,
    set: (s: string) => void,
  ) => (
    <Picker
      aria-label={name}
      value={value}
      onChange={(e) => set(e.target.value)}
    >
      <option value="">{name}</option>
      {choices(key).map((k) => (
        <option key={k} value={k}>
          {key === "type" ? labels[k] || k : k}
        </option>
      ))}
    </Picker>
  );
  const reset = () => {
    search("");
    actor("");
    setStatus("");
    setKind("");
    start("");
    end("");
    origin("");
    select("");
  };
  const id = results.find(([k]) => k === selected)?.[0] || results[0]?.[0],
    group = groups.get(id) || [],
    latest = group[0];
  const distinct = (rows: EventRow[]) =>
    new Set(rows.map((e) => e.id).filter(Boolean)).size;
  const summary = (rows: EventRow[]) => {
    const e = rows[0];
    const n = distinct(rows),
      applied = distinct(rows.filter((e) => e.status === "Applied"));
    return n === 0
      ? e.text
      : n === 1
        ? rows[0].id +
          " · " +
          (e.status === "Applied"
            ? e.result || e.text || "Changes recorded"
            : "No case changes")
        : n + (e.plan ? " proposed" : " cases") + " · " + applied + " changed";
  };
  const plan = plans.find((p) => p.id === id);
  const [focus, setFocus] = useState("");
  const storageKey =
    "kaya-audit-view-" + (t.remote ? "pilot" : "demo") + "-" + user.id;
  const [saved, save] = useState(() => sessionStorage.getItem(storageKey));
  function restore() {
    if (!saved) return;
    const v = JSON.parse(saved);
    actor(v.who);
    setKind(v.kind);
    setStatus(v.status);
    start(v.from);
    end(v.to);
    origin(v.source);
    search("");
  }

  const matching = group
    .filter((e) => e.id?.toLowerCase().includes((focus || q).toLowerCase()))
    .map((e) => e.id);
  const targets = Array.from(
    new Set(group.map((e) => e.id).filter(Boolean) as string[]),
  );
  const current =
    focus && targets.includes(focus) ? focus : matching[0] || targets[0];
  const item = t.data.cases.find((c) => c.id === current);
  return (
    <>
      {entries.length > 0 &&
        !["caller", "field"].includes(t.data.user.role) && (
          <div className="auditStats" aria-label="Filtered history">
            <div>
              <span>Operations</span>
              <b>{results.length}</b>
            </div>
            <div>
              <span>Cases affected</span>
              <b>
                {distinct(
                  results.flatMap(([, rows]) =>
                    rows.filter((e) => e.status === "Applied"),
                  ),
                )}
              </b>
            </div>
            <div>
              <span>Blocked attempts</span>
              <b>
                {
                  results.filter(([, rows]) =>
                    rows.some((e) => e.status === "Blocked"),
                  ).length
                }
              </b>
            </div>
            <div>
              <span>Actors</span>
              <b>
                {
                  new Set(
                    results.flatMap(([, rows]) =>
                      rows.map((e) => e.actorId ?? e.actor),
                    ),
                  ).size
                }
              </b>
            </div>
          </div>
        )}
      <div className={personal ? "toolbar dates personal" : "toolbar dates"}>
        <label>
          <Search />
          <input
            aria-label="Search history"
            placeholder="Search history"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <Filters
          values={{ who, kind, status, source, from, to }}
          apply={(v) => {
            actor(v.who);
            setKind(v.kind);
            setStatus(v.status);
            origin(v.source);
            start(v.from);
            end(v.to);
            select("");
          }}
        >
          {(v, set) => (
            <>
              {!personal &&
                menu("actor", "All actors", v.who, (who) => set({ who }))}
              {menu("type", "All actions", v.kind, (kind) => set({ kind }))}
              {menu("status", "All outcomes", v.status, (status) =>
                set({ status }),
              )}
              {menu("source", "All sources", v.source, (source) =>
                set({ source }),
              )}
              <div className="daterange">
                <span>From</span>
                <input
                  type="date"
                  aria-label="From"
                  value={v.from}
                  onChange={(e) => set({ from: e.target.value })}
                />
                <span>Through</span>
                <input
                  type="date"
                  aria-label="Through"
                  value={v.to}
                  onChange={(e) => set({ to: e.target.value })}
                />
              </div>
            </>
          )}
        </Filters>
        <div className="pills">
          <button className="textAction" onClick={reset}>
            Reset
          </button>
          <button
            disabled={!!(from && to && from > to)}
            className="btn"
            onClick={() => {
              const v = JSON.stringify({ who, kind, status, from, to, source });
              sessionStorage.setItem(storageKey, v);
              save(v);
            }}
          >
            Save filters
          </button>
          {saved && (
            <button className="textAction" onClick={restore}>
              Restore filters
            </button>
          )}
        </div>
      </div>
      {from && to && from > to && (
        <p className="warning" role="alert">
          Through must be on or after From.
        </p>
      )}
      <div className="investigate">
        <article className="flush">
          <div className="row pad">
            <h2>
              {results.length}{" "}
              {results.length === 1 ? "operation" : "operations"}
            </h2>
            {!personal && (
              <button
                className="btn"
                disabled={!results.length}
                onClick={() =>
                  exportFile(
                    "kaya-investigation.json",
                    JSON.stringify(
                      {
                        generatedAt: new Date().toISOString(),
                        scope: t.remote
                          ? "Loaded workspace history only"
                          : "Visible synthetic history",
                        eventsLoaded: logs.length,
                        policy: t.data.policy,
                        filters: {
                          who,
                          searchApplied: Boolean(q),
                          status,
                          source,
                          kind,
                          from,
                          to,
                        },
                        operations: results.map(([id, rows]) => ({
                          id,
                          summary: summary(rows),
                          events: rows.map((e) => ({
                            id: e.id,
                            uid: e.uid,
                            seq: e.seq,
                            hash: e.hash,
                            actorId: e.actorId,
                            role: e.role,
                            time: e.time,
                            plan: e.plan,
                            type: e.type || "Legacy record",
                            status: e.status,
                            source: e.source,
                            policy: e.policy,
                            replaces: e.replaces,
                            amount: e.amount,
                            date: e.date,
                            at: e.at,
                            changes: e.changes
                              ?.filter((d) =>
                                [
                                  "Owner",
                                  "Hold",
                                  "Version",
                                  "Promises",
                                  "Next follow-up",
                                  "Review status",
                                  "Link requests",
                                ].includes(d.field),
                              )
                              .map(({ field, before, after }) => ({
                                field,
                                before,
                                after,
                              })),
                          })),
                        })),
                      },
                      null,
                      2,
                    ),
                  )
                }
              >
                <Download />
                Export groups
              </button>
            )}
          </div>
          {results.slice(0, max).map(([key, rows], i) => {
            const e = rows[0],
              Icon =
                e.status === "Blocked"
                  ? ShieldAlert
                  : e.status === "Applied"
                    ? ShieldCheck
                    : e.status === "Proposed"
                      ? Clock3
                      : GitBranch;
            return (
              <div key={key}>
                {(!i ||
                  localDay(e.time) !== localDay(results[i - 1][1][0].time)) && (
                  <div className="datebar">{localDay(e.time)} · IST</div>
                )}
                <button
                  className={"eventline " + (id === key ? "chosen" : "")}
                  onClick={() => {
                    select(key);
                    setFocus("");
                    if (window.innerWidth < 900)
                      requestAnimationFrame(() =>
                        revealInView(document.querySelector("#inspect")),
                      );
                  }}
                >
                  <span
                    className={
                      "tile " +
                      (e.status === "Applied"
                        ? "t1"
                        : e.status === "Blocked"
                          ? "t3"
                          : "")
                    }
                  >
                    <Icon />
                  </span>
                  <div>
                    <EventHeading event={e} />
                    <p>{summary(rows)}</p>{" "}
                  </div>
                  <ChevronRight />
                </button>
              </div>
            );
          })}
          {!results.length && (
            <div className="empty">
              <Layers />
              <h2>
                {entries.length
                  ? "No matching operations"
                  : "No activity recorded yet"}
              </h2>
              <p>
                {entries.length
                  ? "Change the filters or reset your search."
                  : "Approved changes, proposals and policy decisions appear here."}
              </p>
            </div>
          )}
          {max < results.length && (
            <button className="entry textAction" onClick={() => show(max + 30)}>
              Load more
            </button>
          )}
        </article>
        {latest && (
          <article id="inspect" className="stack">
            <div className="row">
              <span className="eyebrow">OPERATION DETAILS</span>
              <span
                className={
                  "tag " +
                  (latest.status === "Applied"
                    ? "Digital"
                    : latest.status === "Proposed"
                      ? "Call"
                      : "Review")
                }
              >
                {latest.status}
              </span>
            </div>
            <h1>{title(latest)}</h1>
            <p>{summary(group)}</p>
            {results.find(([key]) => key === id)?.[1].length !==
              group.length && (
              <small>
                Showing the full operation for context, including events outside
                your filters.
              </small>
            )}
            <div className="info">
              {[
                ["Actor", latest.actor || "Unknown actor"],
                [
                  "Role",
                  roles[latest.role || ""] || latest.role || "Unrecorded",
                ],
                ["Source", latest.source],
                ["Policy", latest.policy],
                ["Recorded", stamp(latest.time) + " IST"],
              ].map(([k, v]) => (
                <div className="row" key={k}>
                  {k}
                  <b>{v}</b>
                </div>
              ))}
            </div>
            <details>
              <summary>Operation reference</summary>
              <p>{id}</p>
            </details>
            {latest.reason ? (
              <blockquote>{latest.reason}</blockquote>
            ) : (
              <small>
                {latest.type === "ack"
                  ? "Acknowledgement · no reason required"
                  : "No reason supplied"}
              </small>
            )}
            {plan && (
              <button className="textAction" onClick={() => t.showPlan(id)}>
                <GitMerge />
                Inspect proposal <ChevronRight />
              </button>
            )}
            {plan?.replaces && (
              <button
                className="textAction"
                onClick={() => {
                  reset();
                  select(plan.replaces!);
                }}
              >
                Open earlier version
              </button>
            )}
            {targets.length > 0 && (
              <>
                <div className="row">
                  <h2>Case evidence</h2>
                  {item && (
                    <button
                      className="textAction"
                      onClick={() => t.details(item)}
                    >
                      Open case <ChevronRight />
                    </button>
                  )}
                </div>
                <Picker
                  aria-label="Inspect loan"
                  value={current}
                  onChange={(e) => setFocus(e.target.value)}
                >
                  {targets.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </Picker>
              </>
            )}
            <HistoryList
              t={t}
              events={group.filter((e) => e.id === current || !e.id)}
            />
            {latest.hash && (
              <details>
                <summary>Evidence fingerprint · #{latest.seq}</summary>
                <code>{latest.hash}</code>
              </details>
            )}
          </article>
        )}
      </div>
    </>
  );
}
