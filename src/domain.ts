export type User = {
  id: number;
  name: string;
  role: string;
  alias?: string;
  level?: number;
  allow?: string[];
};
export const receiptLabel = (p: Loan["payments"][number], remote?: boolean) =>
  p.reversal ? "Reversal" : remote ? "Receipt" : "Synthetic receipt";
export type Loan = {
  id: string;
  city: string;
  amount: number;
  dpd: number | null;
  route: string;
  owner: number | null;
  score: number | null;
  bucket: string;
  hold: string | null;
  missing: string[];
  blocked?: Record<string, string | null>;
  contributions?: Record<string, { points: number; weight: number }>;
  version: number;
  borrower?: string;
  product?: string;
  opened?: string;
  arrears?: number;
  principal?: number;
  interest?: number;
  fees?: number;
  calls?: number;
  nudges?: number;
  week?: number;
  lastContact?: number;
  contactHold?: string;
  outcome?: string;
  escalated?: boolean;
  acknowledged?: boolean;
  events: {
    time: number;
    type: string;
    date?: string;
    result?: string;
    by?: number;
  }[];
  task?: { date: string; at: string; status: string };
  issue?: {
    opened: string;
    status: string;
    owner: number;
    reason: string;
    resolution?: string;
  };
  open?: boolean | null;
  agreement?: boolean | null;
  awaiting?: boolean | null;
  coverage?: string[] | null;
  coverageThrough?: string;
  payments: {
    date: string;
    amount: number;
    receipt?: string;
    reversal?: string;
  }[];
  promises: {
    grace: string;
    paid: number;
    due: string;
    amount: number;
    status: string;
  }[];
};
export type Item = {
  id: string;
  version: number;
  type: string;
  owner?: number;
  note?: string;
  reason?: string;
  date?: string;
  amount?: number;
  result?: string;
  at?: string;
};
export type Change = {
  field: string;
  before: string | number | null;
  after: string | number | null;
};
export type EventRow = {
  id: string | null;
  uid?: string;
  batch?: string;
  seq?: number;
  hash?: string;
  actor: string;
  actorId?: number;
  role?: string;
  time: number;
  text: string;
  plan?: string;
  type?: string;
  status?: string;
  reason?: string;
  source?: string;
  policy?: string;
  city?: string;
  changes?: Change[];
  replaces?: string;
  amount?: number;
  date?: string;
  at?: string;
  result?: string;
};
export type Plan = {
  needsReview?: boolean;
  mine?: boolean;
  id: string;
  items: Item[];
  status: string;
  created: number;
  source?: string;
  reason?: string;
  replaces?: string;
  transitions?: { changes: Change[] }[];
};
export type State = {
  synthetic?: boolean;
  portfolio?: {
    amount: number;
    count: number;
    held: number;
    unassigned: number;
  };
  user: User;
  users: User[];
  allowed: string[];
  cases: Loan[];
  plans: Plan[];
  logs: EventRow[];
  result: string;
  policy: string;
  error?: string;
};
export type Tools = {
  detectTurn?: (
    prompt: string,
    previous?: string,
  ) => Promise<{ decision: "WAIT" | "READ" | "REVIEW"; unavailable?: boolean }>;
  speech?: (audio: string, language: string) => Promise<{ text: string }>;
  trail?: import("./context").View[];
  track?: (
    screen: string,
    action: string,
    filters: import("./context").View["filters"],
    rows: Loan[],
  ) => void;

  remote: boolean;
  reports?: (
    spec: import("./analysis").Analysis,
    refs: [string, number][],
  ) => Promise<import("./analysis").Report[]>;
  intent?: (
    prompt: string,
    context?: object,
  ) => Promise<{
    ref?: number;
    metric?: string;
    group?: string;
    prose?: string;
    reason?: string;
    retry?: number;
    subject?: "caller" | "field" | "agent" | "portfolio";
    period?: string;
    plot?: "Bars" | "Lines" | "Table" | "Heatmap";
    action?: string;
    intent: string;
    clarify?: boolean;
    steps?: string[];
    months?: number;
    model: string;
  }>;
  data: State;
  details: (c: Loan) => void;
  nav: (name: string, filter?: string) => void;
  preview: (body: object) => Promise<void>;
  api: (body: object) => Promise<State | undefined>;
  say: (s: string) => void;
  owner: (id: number | null) => string;
  busy: boolean;
  showPlan: (id: string) => void;
  open: (name: string) => void;
};
export const rupee = (n: number) => "₹" + n.toLocaleString("en-IN");
export const money = (n: number) =>
  n >= 1e7
    ? "₹" + (n / 1e7).toFixed(2) + " Cr"
    : n >= 1e5
      ? "₹" + (n / 1e5).toFixed(2) + " L"
      : rupee(n);
export const day = (i = 0) =>
  new Date(Date.now() + 19800000 - i * 86400000).toISOString().slice(0, 10);
export function displayDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const d = new Date(value + "T00:00:00Z");
  return Number.isFinite(d.valueOf())
    ? d.toLocaleDateString("en-IN", {
        dateStyle: "medium",
        timeZone: "Asia/Kolkata",
      })
    : value;
}
export const stamp = (n: number) =>
  new Date(n).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
export const initials = (s: string) =>
  s
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((t) => t[0])
    .join("");
export const channels = ["Digital", "Call", "Field", "Review"];
export const colors = ["#196d67", "#43bbae", "#ffac62", "#c9cedd"];
export const labels: Record<string, string> = {
  follow: "Schedule follow-up",
  resolve: "Complete task",
  investigate: "Investigate hold",
  ack: "Acknowledge",
  roles: "Edit permissions",
  import: "Import",
  escalate: "Escalation",
  allocate: "Assign case",
  promise: "Record promise",
  note: "Add note",
  visit: "Log visit",
  call: "Log call",
  link: "Simulate payment link",
  hold: "Apply hold",
  release: "Resolve hold",
};
export const roles: Record<string, string> = {
  field: "Field agent",
  caller: "Telecaller",
  executive: "Executive",
  manager: "Manager",
};
export const total = (a: number[]) => a.reduce((x, y) => x + y, 0);
export const urgent = (c: Loan) =>
  c.open !== false &&
  c.bucket !== "NPA" &&
  c.dpd !== null &&
  c.dpd >= 76 &&
  c.dpd <= 90;
export const ready = (c: Loan) =>
  c.open !== false &&
  c.owner === null &&
  !c.hold &&
  !c.contactHold &&
  ["Call", "Field"].includes(c.route);
export const due = (c: Loan) =>
  c.open !== false &&
  c.promises.some((p) => p.due === day() && p.status !== "Kept");
export const broken = (c: Loan) =>
  c.promises.some((p) => p.status === "Broken");
export const scheduled = (c: Loan) =>
  c.open !== false && c.task?.status === "Scheduled";
export const next = (c: Loan) =>
  c.open === false
    ? "Closed"
    : c.contactHold
      ? "Review " + c.contactHold.toLowerCase()
      : c.escalated
        ? "Manager escalation"
        : c.route === "Review"
          ? "Verify missing data"
          : scheduled(c)
            ? displayDate(c.task!.date) + " · " + c.task!.at
            : due(c)
              ? "Confirm promise"
              : broken(c)
                ? "Review broken promise"
                : ready(c)
                  ? "Assign " + c.route.toLowerCase() + " agent"
                  : c.route === "Digital"
                    ? "Check nudge eligibility"
                    : c.route === "Call"
                      ? "Call borrower"
                      : "Plan visit";
export const alertsFor = (c: Loan) =>
  c.open === false
    ? []
    : [
        c.escalated ? "Repeat break escalated" : "",
        urgent(c) ? "Approaching NPA" : "",
        c.route === "Review" ? "Missing data" : "",
        broken(c) ? "Broken promise" : "",
        due(c) ? "Promise due today" : "",
        c.hold ? "Active " + c.hold.toLowerCase() : "",
        scheduled(c) && c.task!.date <= day() ? "Follow-up due" : "",
      ].filter(Boolean);
export const matchRoute = (c: Loan, r: string) =>
  !r ||
  r === "All" ||
  (c.owner != null && r === "Owner " + c.owner) ||
  [c.route, c.city, c.bucket, c.product, c.id].includes(r) ||
  (r === "Unassigned" && ready(c)) ||
  (r === "Near NPA" && urgent(c)) ||
  (r === "Broken" && broken(c)) ||
  (r === "Due today" && due(c)) ||
  (r === "On hold" && !!(c.contactHold || c.hold)) ||
  (r === "Escalated" && c.escalated) ||
  (r === "Scheduled" && scheduled(c));
export const exportFile = (name: string, body: string) => {
  const url = URL.createObjectURL(new Blob([body], { type: "text/plain" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export function caseScope(
  rows: Loan[],
  { city, channel, status }: { city: string; channel: string; status: string },
) {
  const pool = rows.filter(
    (c) => (!city || c.city === city) && (!channel || channel === c.route),
  );
  return { pool, matches: pool.filter((c) => matchRoute(c, status)) };
}

// Read-only Ask queries intersect the same predicates as the case table.
export const omission =
  /\b(?:exclude|excluding|except|without)\s+(?:all\s+)?(?:the\s+)?(near npa|npas?|held|on hold|holds?|broken|field|digital|call|unassigned)\b/g;
export function readScope(rows: Loan[], text: string) {
  const tests: ((c: Loan) => boolean)[] = [];
  for (const [, field] of text.matchAll(omission)) {
    const rejected = new Set(
      readScope(
        rows,
        field === "hold" ? "on hold" : field === "call" ? "call queue" : field,
      ),
    );
    tests.push((c) => !rejected.has(c));
  }
  text = text.replace(omission, "");
  if (/\bfield\b/.test(text)) tests.push((c) => c.route === "Field");
  if (/\bcall (queue|cases|route)\b/.test(text))
    tests.push((c) => c.route === "Call");
  if (/\bdigital\b/.test(text)) tests.push((c) => c.route === "Digital");
  if (/broken|तुटले/.test(text)) tests.push(broken);
  if (/unassigned|ready to assign/.test(text)) tests.push(ready);
  if (/near npa|approaching npa|at risk of npa/.test(text)) tests.push(urgent);
  else if (/\bnpas?\b/.test(text)) tests.push((c) => c.bucket === "NPA");
  if (/missing inputs|missing data|manager review/.test(text))
    tests.push((c) => c.route === "Review");
  if (/held|on hold|holds/.test(text))
    tests.push((c) => matchRoute(c, "On hold"));
  if (/due today/.test(text)) tests.push(due);
  return rows.filter((c) => tests.every((test) => test(c)));
}
