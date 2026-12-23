import { useState } from "react";
import { ChevronRight, ArrowLeft, ArrowRight } from "lucide-react";
import { day, rupee, total, type Loan, type Tools } from "./domain";
import { findings, distribute, batchLimit } from "./advisor";
export function Signals({ t, rows }: { t: Tools; rows: Loan[] }) {
  const [hidden, hide] = useState<string[]>([]),
    [index, select] = useState(0),
    [expanded, expand] = useState(
      () => window.innerWidth > 760 && t.data.user.role === "manager",
    );
  const executive = t.data.user.role === "executive";
  const persona = (
    {
      caller: "Call priorities",
      manager: "Kaya insights",
      field: "Visit priorities",
      executive: "Portfolio risks",
    } as Record<string, string>
  )[t.data.user.role];
  const list = findings(rows, day()).filter((f) => !hidden.includes(f.key));
  const pos = Math.min(index, list.length - 1),
    f = list[pos];
  if (!f)
    return hidden.length ? (
      <button className="btn" onClick={() => hide([])}>
        Restore dismissed findings
      </button>
    ) : null;
  const c = f.c,
    manager = t.data.allowed.includes("investigate");
  const group = list.filter((x) => x.kind === f.kind);
  const eligible = group.filter(
    (x) => x.c.hold && x.c.issue?.status !== "Investigating",
  );
  const canInvestigate =
    f.kind === "investigate" && manager && eligible.includes(f);
  const assignments =
    f.kind === "allocate" && t.data.allowed.includes("allocate")
      ? distribute(
          group.map((x) => x.c),
          t.data.cases,
          t.data.users,
        )
      : [];
  const action =
    f.kind === "investigate" && !manager ? "Keep outreach paused" : f.action;
  return (
    <div role="region" className="signals" aria-label="Kaya recommendations">
      <header>
        <button onClick={() => expand(!expanded)} aria-expanded={expanded}>
          {persona} <span>{list.length}</span>
        </button>
        <div>
          <button
            disabled={pos === 0}
            aria-label="Previous finding"
            onClick={() => {
              expand(true);
              select(pos - 1);
            }}
          >
            <ArrowLeft size={15} />
          </button>
          <small>
            {pos + 1} / {list.length}
          </small>
          <button
            aria-label="Next finding"
            disabled={pos === list.length - 1}
            onClick={() => {
              expand(true);
              select(pos + 1);
            }}
          >
            <ArrowRight size={15} />
          </button>
        </div>
      </header>
      {!expanded && (
        <button className="brief" onClick={() => expand(true)}>
          <b>{f.title}</b>
          <span>
            {executive
              ? group.length +
                " cases · " +
                rupee(total(group.map((x) => x.c.amount)))
              : c.city + " · " + rupee(c.amount)}
          </span>
          <ChevronRight size={16} />
        </button>
      )}
      {expanded && (
        <div className="finding" aria-live="polite">
          <div>
            <small>
              {c.city} · {rupee(c.amount)} outstanding
            </small>
            <h3>{f.title}</h3>
            <p>{f.fact}</p>
            <button className="signalref" onClick={() => t.details(c)}>
              Case {c.id}
              <ChevronRight size={14} />
            </button>
          </div>
          <div>
            <small>
              {executive ? "Exposure in this view" : "Suggested next step"}
            </small>
            <h3>
              {executive
                ? rupee(total(group.map((x) => x.c.amount))) +
                  " across " +
                  group.length +
                  " cases"
                : action}
            </h3>
            <div className="signalbuttons">
              {canInvestigate ? (
                <button
                  className="primary"
                  onClick={() =>
                    t.preview({
                      items: [
                        {
                          type: "investigate",
                          id: c.id,
                          version: c.version,
                          note:
                            "Review " +
                            c.hold +
                            " evidence. Retain the contact block.",
                        },
                      ],
                    })
                  }
                >
                  Preview investigation
                </button>
              ) : assignments.length ? (
                <button
                  className="primary"
                  onClick={() =>
                    t.preview({ items: assignments.slice(0, batchLimit) })
                  }
                >
                  Review{" "}
                  {assignments.length > batchLimit ? batchLimit + " of " : ""}
                  {assignments.length} assignments
                </button>
              ) : (
                <button className="primary" onClick={() => t.details(c)}>
                  View evidence
                </button>
              )}
              <button className="btn" onClick={() => t.open("Kaya AI")}>
                Ask about this list
              </button>
              <button
                className="signalref"
                onClick={() => hide([...hidden, f.key])}
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
