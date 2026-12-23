import { useState } from "react";
import { Picker } from "./components/ui/Picker";
import { type User, type Loan, type Tools, roles } from "./domain";

// Invitation and restoration require the lender's identity administrator.
// Submitting either request never creates a login or grants permissions.
export function Administration({
  t,
  member,
  loan,
}: {
  t: Tools;
  member?: User;
  loan?: Loan;
}) {
  const [op, setOp] = useState(
    loan ? "correct" : member ? "restore" : "invite",
  );
  const [pending, review] = useState<Record<string, string> | null>(null);
  const title = loan
    ? "Correct city"
    : member
      ? "Manage access"
      : "Request invitation";
  const [open, toggle] = useState(false);
  return (
    <div className="stack">
      <button
        className="textAction"
        aria-expanded={open}
        onClick={() => {
          toggle(!open);
          review(null);
        }}
      >
        {title}
      </button>
      {open && (
        <form
          className="editform"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!pending) {
              review(
                Object.fromEntries(
                  [...new FormData(e.currentTarget)].map(([k, v]) => [
                    k,
                    String(v).trim(),
                  ]),
                ),
              );
              return;
            }
            const d = await t.api({
              ...pending,
              op,
              target: member?.id,
              id: loan?.id,
              version: loan?.version,
            });
            if (d) {
              t.say(d.result);
              review(null);
              toggle(false);
            }
          }}
        >
          {member && (
            <Picker
              aria-label="Access change"
              value={op}
              disabled={!!pending}
              onChange={(e) => setOp(e.target.value)}
            >
              <option value="restore">Request restoration</option>
              <option value="revoke">Revoke membership</option>
            </Picker>
          )}
          {op === "invite" && (
            <>
              <label>
                Staff reference
                <input
                  name="reference"
                  required
                  pattern={"[a-zA-Z0-9_\\-]{3,64}"}
                  maxLength={64}
                  disabled={!!pending}
                />
              </label>
              <label>
                Requested role
                <Picker name="base" disabled={!!pending}>
                  {["field", "caller", "manager"].map((k) => (
                    <option key={k} value={k}>
                      {roles[k]}
                    </option>
                  ))}
                </Picker>
              </label>
            </>
          )}
          {loan && (
            <label>
              New city
              <input
                required
                name="city"
                pattern="[A-Za-z][A-Za-z ]{1,39}"
                maxLength={40}
                disabled={!!pending}
              />
            </label>
          )}
          <label>
            Reason
            <textarea
              name="reason"
              required
              minLength={3}
              maxLength={250}
              disabled={!!pending}
              placeholder="Exclude personal details"
            />
          </label>
          <small>
            {op === "correct"
              ? "Only the city changes. Payment and decision history stays intact."
              : op === "revoke"
                ? "Sign-in access to this lender ends immediately. Existing assignments need reassignment."
                : "The lender administrator must verify and provision access separately. No invitation email is sent here."}
          </small>
          {pending && (
            <>
              <strong>
                {loan
                  ? loan.city + " → " + pending.city
                  : member?.name || pending.reference}{" "}
                · {op === "revoke" ? "Revoke access" : title}
              </strong>
              <button
                type="button"
                className="btn"
                onClick={() => review(null)}
              >
                Edit request
              </button>
            </>
          )}
          <button className="primary" disabled={t.busy}>
            {!pending
              ? "Review request"
              : op === "revoke"
                ? "Confirm revocation"
                : op === "correct"
                  ? "Confirm correction"
                  : "Submit request"}
          </button>
        </form>
      )}
    </div>
  );
}
