import { Administration } from "./administration";
import { Picker } from "@/components/ui/Picker";
import { Assistance } from "./assistance";
import { useState } from "react";
import {
  ArrowLeft,
  ShieldAlert,
  ShieldCheck,
  ChevronRight,
} from "lucide-react";
import {
  Tools,
  Loan,
  Item,
  labels,
  day,
  displayDate,
  scheduled,
  rupee,
  stamp,
  next,
  roles,
  receiptLabel,
} from "./domain";
import { HistoryList } from "./audit";
const visitResults = [
  "Met borrower",
  "Unavailable",
  "Address incorrect",
  "Refused payment",
  "Hardship reported",
  "Other",
];
const callResults = [
  "Reached borrower",
  "No answer",
  "Busy",
  "Callback requested",
  "Wrong number",
  "Hardship reported",
];
export function Contact({ c, caller }: { c: Loan; caller: boolean }) {
  const why = c.blocked?.[caller ? "call" : "link"];
  return (
    <div className={"contact " + (why ? "restricted" : "")}>
      <b>
        {why ? <ShieldAlert /> : <ShieldCheck />}
        {why || "Contact window open"}
      </b>
      {c.calls == null || c.nudges == null || c.week == null ? (
        <p>Contact counts unavailable</p>
      ) : (
        <p>
          {c.calls}/2 calls today · {c.nudges}/1 nudge today · {c.week}/3 this
          week
        </p>
      )}
      <small>
        {c.lastContact
          ? "Last interaction " + stamp(c.lastContact) + " IST"
          : c.lastContact == null
            ? "Contact history unavailable"
            : "No recorded contact"}{" "}
        · 08:00–19:00 IST
      </small>
    </div>
  );
}
export function ActionForm({
  c,
  t,
  initial = "",
}: {
  c: Loan;
  t: Tools;
  initial?: string;
}) {
  const [action, act] = useState(initial),
    [promise, include] = useState(false),
    [callback, schedule] = useState(false),
    [result, outcome] = useState("");
  const opts = t.data.allowed.filter(
    (a) =>
      [
        "visit",
        "call",
        "allocate",
        "note",
        "hold",
        "release",
        "promise",
        "link",
        "follow",
        "resolve",
        "investigate",
      ].includes(a) &&
      (!["release", "investigate"].includes(a) || c.hold) &&
      !(a === "hold" && c.hold) &&
      (a !== "resolve" || scheduled(c)),
  );
  const interaction = ["visit", "call"].includes(action);
  const base = { id: c.id, version: c.version };
  const promiseInputs = (
    <div className="pair">
      <label>
        Promise amount (₹)
        <input name="amount" type="number" min="1" max={c.amount} required />
      </label>
      <label>
        Due date
        <input
          name="due"
          type="date"
          min={day()}
          defaultValue={day(-1)}
          required
        />
      </label>
    </div>
  );
  const followInputs = (
    <div className="pair">
      <label>
        Follow-up date
        <input
          type="date"
          name="follow"
          min={day()}
          defaultValue={day(-1)}
          required
        />
      </label>
      <label>
        Time (IST)
        <input
          name="at"
          type="time"
          min="08:00"
          max="18:59"
          defaultValue="10:00"
          required
        />
      </label>
    </div>
  );
  return (
    <div className="stack">
      <div className="pills">
        {opts.map((a) => (
          <button
            className={
              action === a || (!action && (a === "visit" || a === "call"))
                ? "primary"
                : "btn"
            }
            aria-pressed={action === a}
            key={a}
            disabled={!!c.blocked?.[a] || (a === "follow" && !!c.contactHold)}
            title={c.blocked?.[a] || ""}
            onClick={(e) => {
              act(a);
              const formHost = e.currentTarget.parentElement?.parentElement;
              requestAnimationFrame(() =>
                formHost?.querySelector<HTMLElement>("form.editform")?.focus(),
              );
              include(false);
              schedule(false);
              outcome("");
            }}
          >
            {labels[a]}
          </button>
        ))}
      </div>
      {opts.some(
        (a) => c.blocked?.[a] || (a === "follow" && c.contactHold),
      ) && (
        <details>
          <summary>Why are some actions unavailable?</summary>
          {opts.map((a) => {
            const reason =
              c.blocked?.[a] ||
              (a === "follow" && c.contactHold ? "Outreach is paused" : null);
            return reason ? (
              <p key={a}>
                <b>{labels[a]}</b> · {reason}
              </p>
            ) : null;
          })}
        </details>
      )}
      {opts.includes(action) && (
        <form
          className="editform"
          tabIndex={-1}
          aria-label={labels[action]}
          key={action}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget),
              get = (k: string) => String(f.get(k) || "").trim();
            const item: Item = { ...base, type: action, note: get("note") };
            if (action === "allocate") item.owner = Number(get("owner"));
            if (action === "hold") item.reason = get("reason");
            if (interaction) item.result = result;
            if (action === "visit") item.date = get("date");
            const items: Item[] =
              action === "promise" || action === "follow" ? [] : [item];
            if (action === "promise" || promise)
              items.push({
                ...base,
                type: "promise",
                date: get("due"),
                amount: Number(get("amount")),
                note: interaction ? "" : item.note,
              });
            if (action === "follow" || callback)
              items.push({
                ...base,
                type: "follow",
                date: get("follow"),
                at: get("at"),
                note: interaction ? "" : item.note,
              });
            if (result === "Hardship reported" && !c.hold)
              items.push({
                ...base,
                type: "hold",
                reason: "Hardship",
                note: item.note,
              });
            t.preview({ items, ...(initial ? { origin: "ask" } : {}) });
          }}
        >
          {interaction && (
            <>
              <label>
                Outcome
                <Picker
                  required
                  aria-label="Outcome"
                  name="result"
                  value={result}
                  onChange={(e) => {
                    const s = e.target.value;
                    outcome(s);
                    schedule(s === "Callback requested");
                    include(false);
                  }}
                >
                  <option value="">Select outcome</option>
                  {(action === "call" ? callResults : visitResults).map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </Picker>
              </label>
              {action === "visit" && (
                <label>
                  Visit date
                  <input
                    type="date"
                    name="date"
                    max={day()}
                    required
                    defaultValue={day()}
                  />
                </label>
              )}
              {result === "Hardship reported" ? (
                <p className="warning">
                  The preview will include a hardship hold unless this case is
                  already on hold.
                </p>
              ) : (
                <>
                  {opts.includes("promise") && (
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={promise}
                        onChange={(e) => include(e.target.checked)}
                      />
                      Record a promise
                    </label>
                  )}
                  {opts.includes("follow") && !c.contactHold && (
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={callback}
                        onChange={(e) => schedule(e.target.checked)}
                      />
                      Schedule a follow-up
                    </label>
                  )}
                </>
              )}
            </>
          )}
          {(action === "promise" || promise) && promiseInputs}
          {(action === "follow" || callback) && followInputs}
          {action === "allocate" && (
            <label>
              New owner
              <Picker searchable aria-label="New owner" required name="owner">
                {t.data.users
                  .filter(
                    (u) =>
                      ["caller", "field"].includes(u.role) && u.id !== c.owner,
                  )
                  .sort(
                    (a, b) =>
                      Number(
                        b.role === (c.route === "Call" ? "caller" : "field"),
                      ) -
                      Number(
                        a.role === (c.route === "Call" ? "caller" : "field"),
                      ),
                  )
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} · {roles[u.role]}
                    </option>
                  ))}
              </Picker>
            </label>
          )}
          {action === "hold" && (
            <label>
              Reason
              <Picker aria-label="Reason" name="reason">
                <option>Dispute</option>
                <option>Hardship</option>
              </Picker>
            </label>
          )}
          {(action === "link" || (action === "call" && t.data.synthetic)) && (
            <p>Simulation only. No call or message will be sent.</p>
          )}
          <label>
            {action === "allocate"
              ? "Override reason, if applicable"
              : action === "release"
                ? "Resolution"
                : "Notes"}
            <textarea
              name="note"
              placeholder="Exclude personal details"
              required={[
                "note",
                "call",
                "release",
                "investigate",
                "hold",
              ].includes(action)}
              maxLength={500}
            />
          </label>
          <button className="primary w-full" disabled={t.busy}>
            Preview action <ChevronRight />
          </button>
        </form>
      )}
    </div>
  );
}
export function CasePage({
  t,
  c,
  back,
}: {
  t: Tools;
  c: Loan;
  back: () => void;
}) {
  const [tab, select] = useState("Overview");
  const related = c.borrower
    ? t.data.cases.filter((d) => d.id !== c.id && c.borrower === d.borrower)
    : [];
  const details = Object.entries({
    "Balance outstanding": rupee(c.amount),
    "Total overdue": c.arrears != null ? rupee(c.arrears) : "Not supplied",
    "Overdue principal":
      c.principal != null ? rupee(c.principal) : "Not supplied",
    "Interest overdue": c.interest != null ? rupee(c.interest) : "Not supplied",
    Charges: c.fees != null ? rupee(c.fees) : "Not supplied",
    "Days past due": c.dpd ?? "Unknown",
    Classification: c.bucket,
    Channel: c.route,
    Owner: t.owner(c.owner),
    Product: c.product || "Not supplied",
    Opened: c.opened || "Unknown",
    "Borrower reference": c.borrower || "Unavailable",
  });
  return (
    <div className="stack">
      <div className="row wrap">
        <button className="textAction" onClick={back}>
          <ArrowLeft />
          Back to worklist
        </button>
        <button className="btn caseAsk" onClick={() => t.open("Kaya AI")}>
          Ask about this case
        </button>
      </div>
      <div className="row casehead">
        <div>
          <h1>
            {c.id} · {c.city}
          </h1>
          <p className="quiet">
            {[c.product, (c.dpd ?? "Unknown") + " DPD", c.bucket]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div className="amount">
          <small>Outstanding</small>
          {rupee(c.amount)}
        </div>
      </div>
      {!t.remote && c.coverageThrough && (
        <small>
          Opening history · synthetic portfolio through{" "}
          {displayDate(c.coverageThrough)}. Earlier receipts and promises are
          separate from workspace actions.
        </small>
      )}
      <div className="tabs">
        {["Overview", "Activity", "Promises", "Payments", "Audit"].map((k) => (
          <button
            className={tab === k ? "current" : ""}
            key={k}
            onClick={() => {
              select(k);
              t.track?.("Case", "Opened tab", { tab: k }, [c]);
            }}
          >
            {k === "Activity"
              ? "Applied actions · " +
                t.data.logs.filter(
                  (e) =>
                    e.id === c.id &&
                    ["Applied", "Approved"].includes(
                      e.status || e.text.split(" ")[0],
                    ),
                ).length
              : k === "Audit"
                ? "All decisions · " +
                  t.data.logs.filter((e) => e.id === c.id).length
                : k}
          </button>
        ))}
      </div>
      <div className={tab === "Overview" ? "split case-work" : "split"}>
        <article className="stack">
          {tab === "Overview" && (
            <>
              <h2>Loan details</h2>
              {c.contactHold && (
                <div className="warning">
                  {c.contactHold} · Outreach paused. Verify the resolution
                  before resuming.
                </div>
              )}
              <div className="info">
                {details.map(([k, v]) => (
                  <div className="row" key={k}>
                    {k}
                    <b>{v}</b>
                  </div>
                ))}
              </div>
              {related.map((d) => (
                <button
                  key={d.id}
                  className="textAction"
                  onClick={() => t.details(d)}
                >
                  Linked loan · {d.id}
                  <ChevronRight />
                </button>
              ))}
              <div className="row">
                <h2>Priority score</h2>
                <b>{c.score ?? "—"} / 100</b>
              </div>
              {Object.entries(c.contributions || {}).map(([key, v]) => (
                <div className="measure" key={key}>
                  <span>
                    {
                      (
                        {
                          dpd: "Days past due",
                          months: "Account age",
                          delays: "Past delays",
                          ratio: "Outstanding ratio",
                          broken: "Broken promises",
                        } as Record<string, string>
                      )[key]
                    }
                  </span>
                  <progress max={v.weight} value={v.points} />
                  <b>
                    {v.points} / {v.weight}
                  </b>
                </div>
              ))}
              <small>
                Provisional scale · Bureau inputs protected.{" "}
                {c.missing.length
                  ? "Excluded and rescaled for " + c.missing.join(", ")
                  : "All factors present."}
              </small>
              {t.data.allowed.includes("import") && (
                <Administration t={t} loan={c} key={c.id + c.version} />
              )}
              {c.issue && (
                <blockquote>
                  {c.issue.status} · {c.issue.reason}
                  <br />
                  {c.issue.resolution ||
                    "Opened " + c.issue.opened + " · " + t.owner(c.issue.owner)}
                </blockquote>
              )}
              <h2>Recent activity</h2>
              <HistoryList
                t={t}
                events={t.data.logs.filter((e) => e.id === c.id).slice(0, 3)}
              />
            </>
          )}
          {tab === "Activity" && (
            <HistoryList
              t={t}
              events={t.data.logs.filter(
                (e) =>
                  e.id === c.id &&
                  ["Applied", "Approved"].includes(
                    e.status || e.text.split(" ")[0],
                  ),
              )}
            />
          )}
          {tab === "Audit" && (
            <HistoryList
              grouped
              t={t}
              events={t.data.logs.filter((e) => e.id === c.id)}
            />
          )}
          {tab === "Promises" &&
            (c.promises.length ? (
              c.promises.map((p, i) => (
                <div key={i} className="box">
                  <b>
                    {rupee(p.amount)} · {p.status}
                  </b>
                  <p>
                    Due {p.due} · Grace through {p.grace}
                  </p>
                  <small>
                    Received {rupee(p.paid)} · Remaining{" "}
                    {rupee(p.amount - p.paid)}
                  </small>
                </div>
              ))
            ) : (
              <p>No promises recorded.</p>
            ))}
          {tab === "Payments" &&
            (c.payments.length ? (
              c.payments
                .slice()
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((p, i) => (
                  <div className="row" key={i}>
                    {p.date} · {receiptLabel(p, t.remote)}{" "}
                    <b>{rupee(p.amount)}</b>
                  </div>
                ))
            ) : (
              <p>No receipts recorded.</p>
            ))}
        </article>
        <div className="stack">
          <article className="stack">
            <span className="eyebrow">NEXT ACTION</span>
            <h2>{next(c)}</h2>
            <Contact c={c} caller={t.data.user.role === "caller"} />
            <ActionForm key={c.version} t={t} c={c} />
          </article>
          {!t.remote && (
            <article>
              <Assistance key={c.id} t={t} c={c} />
            </article>
          )}
          <article>
            <h2>Latest outcome</h2>
            <p className="quiet">{c.outcome || "No outcome recorded yet."}</p>
          </article>
        </div>
      </div>
    </div>
  );
}
