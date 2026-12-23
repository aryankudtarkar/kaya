import { useState, useRef } from "react";
import { type Item, type Tools, type Plan, labels, rupee } from "./domain";
export function Proposal({
  criteria,
  scope,
  t,
  items,
  prior,
  version,
  edit,
  review,
  reject,
  plan,
  active,
}: {
  t: Tools;
  scope: Tools["data"]["cases"];
  items: Item[];
  prior?: Item[];
  version: number;
  edit: () => void;
  criteria?: string;
  review: () => void;
  reject: () => void;
  plan?: Plan;
  active: boolean;
}) {
  const details = useRef<HTMLDetailsElement>(null);
  const [search, find] = useState(""),
    [limit, more] = useState(15);
  const name = (a: Item) =>
    [
      labels[a.type],
      a.owner != null ? t.owner(a.owner) : "",
      a.date,
      a.at,
      a.amount ? rupee(a.amount) : "",
      a.result,
      a.note,
    ]
      .filter(Boolean)
      .join(" · ");
  const key = (a: Item) => a.id + "/" + a.type;
  const old = new Map(prior?.map((a) => [key(a), a]));
  const index = new Map(t.data.cases.map((c) => [c.id, c]));
  const removed =
    prior?.filter((a) => !items.some((i) => key(i) === key(a))) ?? [];
  const unchanged = items.filter(
    (a) => old.has(key(a)) && name(old.get(key(a))!) === name(a),
  ).length;
  const staleItems = items.filter(
    (a) =>
      a.version !== index.get(a.id)?.version ||
      !t.data.allowed.includes(a.type),
  );
  const stale = staleItems.length > 0;
  const waiting = scope.filter((c) => c.owner == null).length;
  const matches = [...items, ...removed].filter((a) =>
    (a.id + " " + name(a)).toLowerCase().includes(search.toLowerCase()),
  );
  const allocation = items.every((a) => a.type === "allocate");
  const counts = new Map<number, number>();
  for (const i of items)
    if (i.owner != null) counts.set(i.owner, (counts.get(i.owner) ?? 0) + 1);
  const valid = plan?.status === "Pending";
  const l2 = !!(plan?.needsReview && plan.mine);
  return (
    <article className="draftCard" aria-label="Proposed changes">
      <div className="row wrap">
        <strong>
          {allocation ? "Allocation" : "Action"} proposal · v{version}
        </strong>
        <small>{plan?.status ?? (active ? "Draft" : "Previous draft")}</small>
      </div>
      <p>
        {criteria} · {new Set(items.map((a) => a.id)).size} affected cases
      </p>
      {allocation && (
        <p>
          {waiting} unassigned · {items.length} proposed ·{" "}
          {waiting - items.length} left unassigned · {scope.length - waiting}{" "}
          already assigned
        </p>
      )}
      {prior && (
        <p>
          {items.length - unchanged} new or revised · {unchanged} unchanged ·{" "}
          {removed.length} removed
        </p>
      )}
      {allocation && (
        <div className="dataMatrix">
          <table>
            <thead>
              <tr>
                <th>Agent</th>
                <th>Current</th>
                <th>Proposed</th>
                <th>Change</th>
              </tr>
            </thead>
            <tbody>
              {Array.from(counts, ([id, n]) => {
                const load = t.data.cases.filter((c) => c.owner === id).length;
                return (
                  <tr key={id}>
                    <th>
                      <button
                        onClick={() => {
                          find(t.owner(id));
                          more(15);
                          const d = details.current;
                          if (d) {
                            d.open = true;
                            d.querySelector("input")?.focus();
                          }
                        }}
                      >
                        {t.owner(id)}
                      </button>
                    </th>
                    <td>{load}</td>
                    <td>{load + n}</td>
                    <td>+{n}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <details ref={details} open={items.length < 4}>
        <summary>
          {prior ? "Compare versions" : "Inspect changes"} · {items.length}{" "}
          actions
        </summary>
        <input
          type="search"
          aria-label="Find change"
          value={search}
          onChange={(e) => find(e.target.value)}
          placeholder="Search cases or owners"
        />
        {matches.slice(0, limit).map((a) => {
          const before = old.get(key(a)),
            c = index.get(a.id);
          return (
            <div className="changeRow" key={key(a)}>
              <b>
                {a.id} · {c?.city}
              </b>
              <span>
                {before
                  ? "Previous · " + name(before)
                  : allocation
                    ? "Owner · " +
                      (c?.owner != null ? t.owner(c.owner) : "Unassigned")
                    : "New entry"}
              </span>
              <strong>
                {removed.includes(a) ? "− Removed" : "+ " + name(a)}
              </strong>
            </div>
          );
        })}
        {matches.length > limit && (
          <button onClick={() => more(limit + 30)}>More changes</button>
        )}
      </details>
      {stale && active && (
        <p role="alert">
          Access or case data changed. Prepare a fresh proposal.{" "}
          {staleItems.map((i) => i.id).join(", ")}
        </p>
      )}
      {active && (
        <div className="pills">
          <button
            className="primary"
            disabled={stale || t.busy || l2}
            onClick={review}
          >
            {l2
              ? "Awaiting L2 review"
              : valid
                ? "Confirm " + items.length + " actions"
                : t.data.user.level === 1
                  ? "Submit for review"
                  : "Check proposal"}
          </button>
          <button className="btn" disabled={t.busy || stale} onClick={edit}>
            Edit
          </button>
          <button
            className="btn"
            disabled={t.busy}
            aria-label="Reject proposal"
            onClick={reject}
          >
            Reject
          </button>
        </div>
      )}
      {active && (
        <small>
          {valid
            ? "Server checks passed. Confirm to apply after a final check."
            : "Check eligibility and review changes before approving."}
        </small>
      )}
    </article>
  );
}
