import { Picker } from "@/components/ui/Picker";
import { useState } from "react";
import { type Tools, type Loan, rupee } from "./domain";
import { Languages, ShieldCheck } from "lucide-react";
const scenarios = [
  [
    "I’ve already paid",
    "Payment match requested",
    "Dispute",
    "Check the bank reference against the lender ledger. Never record a payment from a message.",
  ],
  [
    "I lost my job",
    "Hardship reported",
    "Hardship",
    "Pause contact and refer this case to a hardship reviewer. No offer has been made.",
  ],
  [
    "This is the wrong number",
    "Contact identity disputed",
    "Dispute",
    "Stop contact and verify the contact record without disclosing loan information.",
  ],
  [
    "I can pay on Friday",
    "Possible commitment",
    "",
    "Confirm the amount and exact date with the borrower before recording a promise.",
  ],
] as const;
const copy = [
  [
    "Account assistance",
    "Outstanding",
    "I need help",
    "Please contact the grievance officer",
  ],
  ["खाता सहायता", "बकाया रकम", "मुझे सहायता चाहिए", "शिकायत अधिकारी से संपर्क करें"],
  [
    "खाते सहाय्य",
    "थकबाकी",
    "मला मदत हवी आहे",
    "तक्रार निवारण अधिकाऱ्याशी संपर्क साधा",
  ],
];
export function Assistance({ t, c }: { t: Tools; c: Loan }) {
  const [selection, choose] = useState(0),
    [language, set] = useState(0);
  const [title, balance, help, gro] = copy[language],
    [, subject, kind, explain] = scenarios[selection];
  return (
    <details className="assistance">
      <summary>
        <Languages size={17} /> Borrower assistance · simulation
      </summary>
      <p>
        Verified borrower view · synthetic account only. No messages or payment
        requests leave this workspace.
      </p>
      <Picker
        className="btn"
        aria-label="Borrower language"
        value={language}
        onChange={(e) => set(+e.target.value)}
      >
        <option value={0}>English</option>
        <option value={1}>हिन्दी</option>
        <option value={2}>मराठी</option>
      </Picker>
      <div className="assistphone" lang={["en", "hi", "mr"][language]}>
        <small>Deccan Finance · {title}</small>
        <h2>
          {balance} · {rupee(c.amount)}
        </h2>
        {c.arrears != null && (
          <p>
            {["Arrears", "बकाया किस्तें", "थकबाकी"][language]} {rupee(c.arrears)}
          </p>
        )}
        <b>{help}</b>
        <small>{gro} · gro@example.invalid</small>
      </div>
      <label>
        Simulated inbound reply
        <Picker
          className="btn"
          aria-label="Scenario"
          value={selection}
          onChange={(e) => choose(+e.target.value)}
        >
          {scenarios.map(([s], i) => (
            <option value={i} key={s}>
              {s}
            </option>
          ))}
        </Picker>
      </label>
      <h3>{subject}</h3>
      <p>{explain}</p>
      {c.contactHold ? (
        <p className="safe">
          <ShieldCheck />
          Contact is already blocked.
        </p>
      ) : kind && t.data.allowed.includes("hold") ? (
        <button
          className="primary"
          onClick={() =>
            t.preview({
              items: [
                {
                  id: c.id,
                  type: "hold",
                  reason: kind,
                  version: c.version,
                  note: subject + " · synthetic inbound scenario",
                },
              ],
            })
          }
        >
          Preview {kind.toLowerCase()} hold
        </button>
      ) : null}
    </details>
  );
}
