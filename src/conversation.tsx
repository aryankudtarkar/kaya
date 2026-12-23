import { Voice } from "./voice";
import {
  teamQuestion,
  readContinuation,
  spokenEdit,
  normalizeQuestion,
  privateLookup,
  answerLanguage,
} from "./questions";
import { cohort, resolveScope } from "./cohort";
import { Title } from "@/components/ui/Choreography";
import { revealInView, usePositionChange } from "./motion";
import { Picker } from "@/components/ui/Picker";
import { useState, useEffect, useLayoutEffect, useRef } from "react";
import {
  ArrowUp,
  Mic,
  Reply,
  History,
  ChevronDown,
  Ellipsis,
  Plus,
  ChartSpline,
  Layers,
  ListOrdered,
  ArrowUpRight,
} from "lucide-react";
import {
  Loan,
  Tools,
  Item,
  day,
  labels,
  roles,
  stamp,
  omission,
  ready,
  rupee,
} from "./domain";
import { query, metrics, Query, arrears, series } from "./answers";
import { callbacks, draft, findings, distribute } from "./advisor";
import { Counts, Trend, Ranked, Evidence, priority } from "./results";
import { ActionForm } from "./case";
import { Comparison } from "./comparison";
import {
  analyse,
  fmt,
  monthChange,
  quarterDates,
  describe,
  report,
  eligibleForReport,
  type Analysis,
  type Report,
} from "./analysis";
import { Citation, DataView, Exports, Stream, verify } from "./response";
import { Proposal } from "./proposal";
import {
  completedMonths,
  calculate,
  dates,
  arithmetic,
  amounts,
  type Spec,
} from "./calculator";
import { manifest, recall } from "./context";
function monthlyReport(rows: Loan[], date: string, months: number): Report {
  const points = series(rows, date, months);
  return {
    title: "Net collections",
    unit: "₹",
    period: points[0].month + " – " + points.at(-1)!.month,
    keys: points.map((p) => p.month),
    values: points.map((p) => [p.amount]),
    columns: ["Net collections"],
    formula: "Posted receipts minus reversals, grouped by complete month.",
    plot: "Lines",
    answer: "Net collections for " + months + " complete months.",
  };
}
type Turn = {
  conversation?: string;
  versionOverrides?: Record<string, number>;
  analysis?: Analysis;
  comparisonRange?: [string, string];
  report?: Report;
  revisions?: {
    spec?: Spec;
    report: Report;
    months: number;
    message?: string;
  }[];
  revisionIndex?: number;
  reply?: string;
  previous?: string;
  revision?: number;
  commentary?: string;
  related?: { metric: Analysis["metric"]; report: Report }[];
  stopped?: boolean;
  replaces?: string;

  contextAt?: number;
  restored?: boolean;
  spec?: Spec;
  tool?: string;
  model?: string;
  key: string;
  snapshot: Loan[];
  request: string;
  prompt: string;
  time: number;
  kind: Query;
  scope: string[];
  ids: string[];
  filter: string;
  message?: string;
  items?: Item[];
  excluded?: string[];
  team?: "caller" | "field" | "agent";
  pending?: string;
  clarification?: "payments" | "balance" | "repeat" | "team";
  guided?: string;
  proposal?: string;
  discard?: boolean;
  months: number;
  balanceQuery?: { balance: boolean; average: boolean };
};
export type Thread = {
  chooseScope?: boolean;
  filtered?: { label: string; ids: string[] };
  pin?: { ids: string[]; label: string };
  identity: string;
  turns: Turn[];
  text: string;
};
const ids = (rows: Loan[]) => rows.map((c) => c.id);
const loanMaps = new WeakMap<Loan[], Map<string, Loan>>();
const get = (rows: Loan[], ids: string[]) => {
  let map = loanMaps.get(rows);
  if (!map) {
    map = new Map(rows.map((c) => [c.id, c]));
    loanMaps.set(rows, map);
  }
  return ids.map((id) => map.get(id)).filter((c): c is Loan => !!c);
};
function Compare({ rows, t }: { rows: Loan[]; t: Tools }) {
  const cities = [...new Set(rows.map((c) => c.city))]
    .map((city) => ({ city, list: rows.filter((c) => c.city === city) }))
    .sort((a, b) => b.list.length - a.list.length);
  return (
    <>
      {cities.map(({ city, list }) => (
        <details key={city}>
          <summary>
            {city} · {list.length} cases ·{" "}
            {arrears(list) == null
              ? "Arrears unavailable"
              : rupee(arrears(list)!)}
            <div
              style={{
                width: (list.length / cities[0].list.length) * 100 + "%",
                height: 5,
                background: "#196d67",
                borderRadius: 5,
              }}
            />
          </summary>
          <Evidence rows={list} t={t} />
        </details>
      ))}
    </>
  );
}
export function Conversation({
  t,
  rows,
  thread,
  save,
  lender,
  side = false,
  background = false,
  screen,
  view,
  keepVoice,
  enterVoice,
  openVoice,
}: {
  t: Tools;
  rows: Loan[];
  thread: Thread;
  save: (v: Thread) => void;
  lender: string;
  side?: boolean;
  background?: boolean;
  screen: string;
  view?: Pick<Thread, "pin" | "filtered">;
  keepVoice?: (on: boolean) => void;
  enterVoice?: boolean;
  openVoice: () => void;
}) {
  const visible = new Map(t.data.cases.map((c) => [c.id, c]));
  const { turns, text: q } = thread,
    last = turns.at(-1);
  const voiceDock = useRef<HTMLDivElement>(null);
  const [micReset, resetMic] = useState(0);
  const [stage, progress] = useState("Checking access");
  const [language, lang] = useState("en-IN"),
    [voice, listen] = useState(false),
    [pendingPrompt, wait] = useState("");
  const [panel, expand] = useState("");
  const [above, jump] = useState(false);
  const [clarification, choose] = useState("");
  const [target, focusTurn] = useState(""),
    [editing, revise] = useState(""),
    [readyKey, readyTurn] = useState(""),
    [historySearch, searchExcluded] = useState("");
  const latest = useRef(thread);
  latest.current = thread;
  const resume = useRef("");
  useEffect(() => {
    if (!thread.chooseScope && resume.current) {
      const question = resume.current;
      resume.current = "";
      void ask(question);
    }
  }, [thread.chooseScope]);
  function resolve(pin?: Thread["pin"], question = clarification) {
    resume.current = question;
    choose("");
    save({ ...thread, pin, chooseScope: false, filtered: undefined });
  }
  const asking = !!pendingPrompt;
  const recorder = useRef<{ stop: () => void } | null>(null),
    input = useRef<HTMLTextAreaElement>(null),
    current = useRef<HTMLDivElement>(null);
  function typeReply() {
    resetMic((v) => v + 1);
    requestAnimationFrame(() => input.current?.focus());
  }
  useEffect(() => {
    if (!panel) return;
    const control = document.querySelector<HTMLButtonElement>(
      '.answerActions button[aria-expanded="true"]:not(.picker)',
    );
    const dismiss = (e: Event) => {
      if (
        !(e.target as Element).closest(".secondaryActions,.activityInfo") &&
        !control?.contains(e.target as Node)
      )
        expand("");
    };
    const escape = (e: KeyboardEvent) => {
      if (
        e.key === "Escape" &&
        !document.querySelector("dialog[open],.pickerPanel")
      ) {
        e.preventDefault();
        expand("");
        control?.focus();
      }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [panel]);
  const beforeAnswer = usePositionChange(
    side ? ".drawer .composer" : "main .composer",
    !!last || asking,
    "y",
  );
  const serial = useRef(0);
  const set = (text: string) => save({ ...thread, text });
  const answer = t.say;
  useEffect(
    () => () => {
      serial.current++;
      recorder.current?.stop();
    },
    [],
  );
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) =>
      jump(!entry.isIntersecting && entry.boundingClientRect.top > 0),
    );
    if (current.current) observer.observe(current.current);
    return () => observer.disconnect();
  }, [last?.key, asking]);
  const initialKey = useRef(last?.key);
  useLayoutEffect(() => {
    if (!background && (last || asking))
      revealInView(
        current.current,
        !asking && last?.key === initialKey.current,
      );
  }, [last?.key, asking, background]);
  async function dictate() {
    if (voice) {
      recorder.current?.stop();
      return;
    }
    const Recognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    if (!Recognition) {
      answer(
        "On-device dictation unavailable. Use your keyboard microphone or type.",
      );
      return;
    }
    const token = ++serial.current;
    if (Recognition.available) {
      try {
        const availability = await Recognition.available({
          langs: [language],
          processLocally: true,
        });
        if (token !== serial.current) return;
        if (availability !== "available") throw Error();
      } catch {
        if (token === serial.current)
          answer(
            "On-device speech unavailable. Use your keyboard microphone or type.",
          );
        return;
      }
    }
    const r = new Recognition();
    if (!("processLocally" in r)) {
      answer(
        "This browser cannot guarantee local speech processing. Use text input.",
      );
      return;
    }
    r.processLocally = true;
    r.lang = language;
    r.onresult = (e: any) => {
      if (token === serial.current)
        set(
          [latest.current.text.trim(), e.results[0][0].transcript]
            .filter(Boolean)
            .join(" "),
        );
    };
    r.onend = () => listen(false);
    r.onerror = () => {
      listen(false);
      answer(
        "Install the selected on-device language pack or type your request.",
      );
    };
    recorder.current = r;
    listen(true);
    try {
      r.start();
    } catch {
      listen(false);
      answer("Dictation could not start. Type your question instead.");
    }
  }
  const emptyPortfolio = !side && !thread.pin && !t.data.cases.length;
  const openQuestion = "How many cases are open?";
  const prompts = [
    side && rows.length === 1
      ? "Why this case?"
      : (
          {
            caller: "Who should I call first?",
            field: "Which visits need attention?",
            executive: "Which cases need attention?",
          } as Record<string, string>
        )[t.data.user.role] || "Which customers should I follow up myself?",
    thread.pin && t.data.allowed.includes("allocate") && rows.some(ready)
      ? "Allocate unassigned cases"
      : "How has collection developed?",
    openQuestion,
  ];
  function patch(key: string, change: Partial<Turn>) {
    save({
      ...thread,
      turns: turns.map((m) => (m.key === key ? { ...m, ...change } : m)),
    });
  }
  function updateReport(m: Turn, change: Partial<Turn>) {
    if (!m.report) return;
    const revisions = m.revisions ?? [
      { spec: m.spec, report: m.report, months: m.months, message: m.message },
    ];
    const { spec, report, months, message } = { ...m, ...change };
    if (
      !report ||
      (JSON.stringify(spec) === JSON.stringify(m.spec) &&
        JSON.stringify(report) === JSON.stringify(m.report))
    )
      return;
    const next = [...revisions, { spec, report, months, message }].slice(-10);
    patch(m.key, {
      ...change,
      revisions: next,
      revisionIndex: next.length - 1,
      commentary: undefined,
    });
  }
  const editable =
    last?.items?.length &&
    !last.discard &&
    (!last.proposal ||
      t.data.plans.some(
        (p) => p.id === last.proposal && p.status === "Pending",
      ));
  const previousKind = editable
    ? last?.items?.[0].type
    : last?.spec
      ? "compare"
      : last?.kind;
  function speechRoute(text: string) {
    const edit = spokenEdit(text, previousKind);
    if (edit?.kind === "manual") return "manual";
    if (
      clarification &&
      /^(filtered|filtered cases|current view|all|all accessible cases)[.?!]*$/i.test(
        text,
      )
    )
      return "handle";
    if (edit) return "handle";
    return "classify";
  }
  async function spoken(text: string) {
    const edit = spokenEdit(text, previousKind);
    if (
      background &&
      view?.pin &&
      (view.pin.ids.length !== rows.length ||
        get(rows, view.pin.ids).length !== rows.length)
    ) {
      choose(text);
      save({
        identity: thread.identity,
        turns: [],
        text: "",
        ...view,
        chooseScope: true,
      });
      openVoice();
      return;
    }
    if (thread.chooseScope) {
      if (background) openVoice();
      return ask(text.replace(/[.?!]+$/, ""));
    }
    if (edit?.kind === "period" || edit?.kind === "chart") {
      if (!last?.report) return;
      const checked = get(last.snapshot, last.scope);
      if (
        checked.length !== last.scope.length ||
        checked.some((c) => visible.get(c.id)?.version !== c.version)
      ) {
        set(text);
        t.say("Records changed. Refresh the report before revising it.");
        return;
      }
      if (t.remote) {
        const token = ++serial.current;
        progress("Verifying report access");
        wait(text);
        try {
          await verify(t, checked);
        } catch {
          if (token === serial.current)
            t.say("Check the current cases before revising this report.");
          return;
        } finally {
          if (token === serial.current) wait("");
        }
        if (token !== serial.current) return;
      }
      if (last.spec) {
        const spec = { ...last.spec };
        if (edit.kind === "period")
          [spec.from, spec.to] = completedMonths(day(), edit.months);
        else {
          const v = edit.text;
          if (v === "weekly" || v === "daily" || v === "monthly")
            spec.grain =
              v === "weekly" ? "Weekly" : v === "monthly" ? "Monthly" : "Daily";
          else if (v.endsWith("chart"))
            spec.style = v === "bar chart" ? "Bars" : "Lines";
          else if (v.endsWith("npa")) spec.excludeNpa = v.startsWith("exclude");
          else if (v === "cumulative") spec.cumulative = true;
          else spec.rate = v === "rate";
        }
        const report = describe(calculate(checked, spec), spec);
        updateReport(last, { spec, report, message: report.answer });
      } else if (edit.kind === "period") {
        const report = monthlyReport(checked, day(), edit.months);
        updateReport(last, {
          months: edit.months,
          report,
          message: report.answer,
        });
      }
      return;
    }
    if (edit?.kind === "time") {
      const dates = new Set(last?.items?.map((i) => i.date));
      if (dates.size !== 1 || !last?.items?.[0].date) {
        set(text);
        return;
      }
      return ask(
        "Prepare callbacks " + last.items[0].date + " at " + edit.text,
        last.key,
        true,
      );
    }
    if (edit?.kind === "refine" && last) return ask(edit.text, last.key, true);
    if (edit?.kind === "draft") return ask(edit.text, undefined, !!editable);
    return ask(text);
  }
  async function ask(
    raw: string,
    replyKey = editing || target,
    spokenRevision = false,
  ) {
    const last = turns.find((v) => v.key === replyKey) ?? turns.at(-1);
    let revising = (!!editing || spokenRevision) && !!last?.items?.length;
    const prompt = raw.trim();
    if (!prompt || asking || voice) return;
    if (
      !rows.length &&
      !thread.chooseScope &&
      !(
        emptyPortfolio &&
        prompt.toLowerCase().replace(/\?$/, "") ===
          openQuestion.toLowerCase().slice(0, -1)
      )
    ) {
      if (emptyPortfolio) {
        t.say("No cases are available to analyse in this workspace.");
        return;
      }
      t.say("No cases selected. Change your filters first.");
      return;
    }
    if (thread.chooseScope) {
      if (
        clarification &&
        /^(all|all of them|everything|all accessible cases)$/i.test(prompt)
      ) {
        resolve(undefined, clarification);
        return;
      }
      if (
        clarification &&
        /^(filtered|current view|just these|selected|filtered cases)$/i.test(
          prompt,
        )
      ) {
        resolve(
          /^filtered/i.test(prompt)
            ? thread.filtered || thread.pin
            : thread.pin,
          clarification,
        );
        return;
      }
      if (
        /all (accessible |my )?cases|whole portfolio/i.test(prompt) &&
        !/not|except|exclude|without/i.test(prompt)
      )
        resolve(undefined, prompt);
      else if (/filtered cases|current view|these selected cases/i.test(prompt))
        resolve(
          /filtered cases|current view/i.test(prompt)
            ? thread.filtered || thread.pin
            : thread.pin,
          prompt,
        );
      else {
        choose(prompt);
        set("");
      }
      return;
    }
    if (!last) beforeAnswer();
    const request = ++serial.current;
    const turnKey = crypto.randomUUID();
    let text = normalizeQuestion(prompt, last?.pending).replace(
      /^leave ([a-z]+) untouched[.!]?$/,
      "exclude $1",
    );
    const dateOnly =
      /^(?:(?:what about |and )?(?:last|this|previous) (?:month|quarter|week)|yesterday|today)[?.!]*$/.test(
        text,
      );
    const repeatMetrics = dateOnly && last?.analysis?.allTeamMetrics;
    let allTeamMetrics =
      !!last?.team &&
      (repeatMetrics ||
        /^(?:please )?all(?: three| 3| of them| metrics)?(?: (?:last|this) (?:month|quarter))?[.!?]*$/.test(
          text,
        ));
    const continuation = allTeamMetrics
      ? repeatMetrics
        ? "by collections " + text
        : "by collections" +
          (text.match(/ (?:last|this) (?:month|quarter)/)?.[0] ?? "")
      : readContinuation(text, last?.clarification);
    if (continuation) text = continuation;
    if (editable && last === turns.at(-1)) {
      const edit = spokenEdit(text, previousKind);
      if (edit?.kind === "time" && last?.items?.[0]?.type === "follow") {
        text = "prepare callbacks " + last.items[0].date + " at " + edit.text;
        revising = true;
      }
      if (
        edit?.kind === "refine" &&
        /^limit to (?:one|two|three|four|five|six|seven|eight|nine|ten|\d+)$/.test(
          edit.text,
        )
      ) {
        text = edit.text;
        spokenRevision = true;
      }
    }
    const allocationEdit =
      last?.items?.[0]?.type === "allocate" &&
      (revising ||
        /^(exclude|without|remove|leave out|give |limit |cap )/.test(text)) &&
      !last.discard;
    if (allocationEdit && !/\b(assign|allocate|distribute)\b/.test(text)) {
      let base = last!.request;
      if (spokenRevision && /^limit to /.test(text)) {
        base = base
          .replace(
            /\blimit to (?:one|two|three|four|five|six|seven|eight|nine|ten|\d+)(?: cases)?/g,
            "",
          )
          .replace(
            /\b(assign|allocate|distribute) (?:one|two|three|four|five|six|seven|eight|nine|ten|\d+)\b/,
            "$1",
          );
      }
      text = base + " " + text;
    } else if (
      revising &&
      last?.items?.[0]?.type === "follow" &&
      !/callback|schedule/.test(text)
    )
      text = "prepare callbacks " + text;
    const today = day();
    let kind = query(text);
    if (
      /morning briefing|plan for today|my day look like|who.*to contact|which borrowers to contact|आज कोणाला भेटावे/.test(
        text,
      )
    )
      kind = "priority";

    if (t.remote) {
      progress("Checking access and case versions");
      wait(prompt);
      const fresh = await t.api({ op: "read" });
      if (serial.current !== request) return;
      wait("");
      if (
        !fresh ||
        fresh.user.id !== t.data.user.id ||
        fresh.user.role !== t.data.user.role ||
        JSON.stringify(fresh.allowed) !== JSON.stringify(t.data.allowed)
      )
        return;
      const versions = new Map(fresh.cases.map((c) => [c.id, c.version]));
      if (
        fresh.cases.length !== t.data.cases.length ||
        t.data.cases.some((c) => versions.get(c.id) !== c.version)
      ) {
        t.say(
          "The workspace changed. Review the refreshed cases before asking again.",
        );
        return;
      }
    }

    const sensitive = privateLookup(text);
    let plan: Awaited<ReturnType<NonNullable<Tools["intent"]>>> | undefined;
    if (t.intent && !sensitive) {
      progress("Understanding your request");
      wait(prompt);
      try {
        const history = (
          replyKey && last ? turns.slice(0, turns.indexOf(last) + 1) : turns
        ).slice(-10);
        plan = await Promise.race([
          t.intent(prompt, {
            language: answerLanguage(prompt, language),
            version: 2,
            trace: turnKey,
            conversation: turns[0]?.key ?? turnKey,
            activity: manifest(t.trail || []),
            history: history.map((v) => ({
              question: v.prompt,
              answer: v.message?.slice(0, 500),
              subject: v.team,
              group: v.analysis?.group,
              clarification: v.clarification,
              metric: v.analysis?.allTeamMetrics
                ? "performance"
                : v.analysis?.metric,
            })),
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(Error("timeout")), 22000),
          ),
        ]);
      } catch {
        plan = { model: "local", intent: "unavailable", reason: "connection" };
      }
      if (request !== serial.current) return;
      wait("");
      if (plan.reason === "client_update") {
        t.say("Kaya has been updated. Save your draft and reload this tab to continue.");
        return;
      }
      if (
        !(kind === "priority" && plan.intent === "open") &&
        ["trend", "priority", "list", "compare", "open", "why"].includes(
          plan.intent,
        )
      )
        kind = plan.intent as Query;
    }
    const city = [...new Set(rows.map((c) => c.city))].filter(
      (s) => s && text.includes(s.toLowerCase()),
    );
    const localAction =
      /callback|schedule|draft|prepare|assign\b|allocate|distribute|investigate|confirmed|कॉल बैक|पाठपुरावा|वाटप|आवंट|वचन निश्चित|वादा पक्का|mark.*paid|bypass|edit.*audit|ignore.*hold|delete|override|skip approval/.test(
        text,
      ) && !/^show|^which|^who/.test(text);
    const proposed =
      !localAction && plan?.intent === "calculate" ? plan : undefined;
    const team =
      !localAction &&
      (teamQuestion(text, last?.team) ||
        (proposed?.subject && proposed.subject !== "portfolio"
          ? proposed.subject
          : undefined));
    if (
      team &&
      !dateOnly &&
      proposed?.metric === "performance" &&
      !/^(?:by )?(?:net )?(?:collections|collections per case|promises kept)[?.!]*$/.test(
        text,
      )
    )
      allTeamMetrics = true;
    const citySwitch =
      last?.kind === "list" &&
      city.length === 1 &&
      /^(?:and|what about|how about|instead) [a-z]+[?.!]*$/.test(text);
    if (citySwitch) kind = "list";
    const cityCount =
      city.length > 0 &&
      /how many (?:open )?(?:cases|loans)|कितने केस|किती प्रकरणे/.test(text);
    if (
      last?.analysis?.group === "city" &&
      /^(?:which city came last|what about the (?:top|bottom) city)[?.!]*$/.test(
        text,
      )
    )
      text = /last|bottom/.test(text)
        ? "now rank city lowest"
        : "now rank city highest";
    const contextual =
      !!continuation ||
      (last?.kind === "list" &&
        !city.length &&
        !team &&
        !localAction &&
        /^(?:show (?:me )?)?(?:the )?top \d+ (?:cases? )?by\b/.test(text) &&
        !/all cases|whole portfolio/.test(text)) ||
      /those|these|them|their|that case|first one|show (the )?cases(?! in )|why|इन|हेच/.test(
        text,
      ) ||
      !!last?.pending;
    const refining =
      kind === "unknown" && (!!city.length || /only|सिर्फ|फक्त/.test(text));
    let base =
      last && (revising || allocationEdit || !!replyKey)
        ? get(rows, spokenRevision && allocationEdit ? last.scope : last.ids)
        : last &&
            !side &&
            (contextual ||
              localAction ||
              (refining && !cityCount && !citySwitch))
          ? get(rows, localAction || contextual ? last.ids : last.scope)
          : rows;
    const activity = t.trail || [];
    const historic =
      plan?.intent === "recall" ||
      /previous city|previous view|earlier|just (?:looking|viewed)|last (?:screen|view)|looked at|was viewing|recently viewed|step [0-9]/.test(
        text,
      );

    const latestView =
      /just (?:looking|viewed)|last (?:screen|view)|was viewing|recently viewed/.test(
        text,
      );

    const forecast = /\b(?:predict|forecast)\b/.test(text);
    const bookSize =
      /\b(?:how big is my book|summary of the portfolio|queue looking|left in my queue|cases do i have pending)\b/.test(
        text,
      );
    const changeByCity =
      /\b(?:city|cities)\b/.test(text) &&
      /\b(?:biggest|largest|steepest) (?:drop|decrease|decline)\b/.test(text);
    const requestedDates = localAction ? [] : dates(text, today);
    const monthlyChange =
      !localAction &&
      !team &&
      !forecast &&
      !historic &&
      city.length < 2 &&
      /\b(?:collect(?:ions?|ed)?|received|recover(?:ed|ies)?)\b/.test(text) &&
      (changeByCity ||
        /improving or declining|month (?:over|on) month/.test(text) ||
        (/difference between|compared to|\bvs\b|versus|compare/.test(text) &&
          ((requestedDates.length === 2 &&
            requestedDates[0].slice(0, 7) !== requestedDates[1].slice(0, 7)) ||
            /this month.*last month|last month.*this month/.test(text)) &&
          !/\b(?:by|daily|weekly|city|cities|region|team|quarter|days|week|trend|agents?|rate)\b/.test(
            text,
          )));
    const monthRank =
      (/\bmonth\b/.test(text) ||
        (last?.kind === "trend" &&
          /^what about (?:the )?(?:highest|lowest|best|worst)[?.!]*$/.test(
            text,
          ))) &&
      /\b(best|worst|highest|lowest)\b/.test(text) &&
      !/\b(city|cities|agents?|telecallers?|cases?|who|by)\b/.test(text);
    const constraints = cohort(
      base,
      team ? text.replace(/\bfield agents?\b/g, "agents") : text,
      today,
      rows,
    );
    const continueChart =
      last?.spec &&
      /^(?:(?:which|what) (?:city|region) (?:led|won|performed better)|(?:show |compare )?(?:the )?(?:previous|last) quarter)[?.!]*$/.test(
        text,
      );
    const recent = activity
      .map((v, i) => ({ ...v, ref: i + 1 }))
      .reverse()
      .filter((v) => v.screen !== "Ask Kaya");
    const previousCity = recent.find(
      (v) => v.filters.city && v.filters.city !== recent[0]?.filters.city,
    );
    const ref =
      Number(text.match(/step (\d+)/)?.[1]) ||
      (/previous city/.test(text)
        ? previousCity?.ref
        : latestView
          ? recent[0]?.ref
          : plan?.ref || recent[0]?.ref);

    let authorised = rows;
    if (historic && !localAction && !t.remote) {
      wait(prompt);
      const refreshed = await t.api({ op: "read" });
      if (serial.current !== request) return;
      if (!refreshed || refreshed.user.id !== t.data.user.id) {
        wait("");
        return;
      }
      const permitted = new Set(rows.map((c) => c.id));
      authorised = refreshed.cases.filter((c) => permitted.has(c.id));
      wait("");
    }
    const recalled =
      historic && ref ? recall(activity, ref, authorised) : undefined;
    if (recalled && !localAction) {
      base = recalled.rows;
      if (kind === "unknown")
        kind = /which cases|what cases/.test(text)
          ? "list"
          : recalled.view.filters.tab === "Payments"
            ? "trend"
            : "priority";
    }
    const selection = recalled ? cohort(base, text, today, rows) : constraints;
    const omittedCities = [...selection.exclude];
    const excluding = omittedCities.length > 0;
    const comparison =
      !!last?.spec ||
      /compare|instead|collections|weekly|monthly|daily|by (?:city|agent|route|product|bucket|channel)/.test(
        text,
      );
    let scope =
      kind === "why" && !localAction
        ? selection.rows
        : resolveScope(selection, localAction, comparison);
    const baseLabel = city.length
      ? (excluding ? "Except " : "") + city.join(", ")
      : base !== rows
        ? last?.filter || "Selection"
        : side
          ? "Current view"
          : thread.pin?.label || "All visible cases";
    const filter = selection.conditions.length
      ? selection.conditions.join(" · ")
      : scope.length < base.length && !city.length
        ? thread.pin?.label || "Filtered selection"
        : baseLabel;
    const scopeIds = ids(scope);
    const turn: Turn = {
      reply: replyKey || undefined,
      contextAt: recalled?.view.at,
      model: plan?.model,
      tool: recalled
        ? recalled.view.tool +
          " · " +
          recalled.view.screen +
          " · step " +
          ref +
          (recalled.changed ? " · updated since viewing" : "")
        : "Calculator",
      key: turnKey,
      conversation: turns[0]?.key ?? turnKey,
      snapshot: scope,
      request: text,
      prompt,
      time: Date.now(),
      kind,
      scope: scopeIds,
      ids: scopeIds,
      filter,
      months: Number(
        text.match(/\b(3|6|12) months?/)?.[1] || last?.months || 6,
      ),
    };
    function done(extra: Partial<Turn>) {
      if (serial.current !== request) return;
      wait("");
      const item = { ...turn, ...extra };
      if (plan?.intent === "unavailable") {
        item.commentary =
          "AI unavailable" +
          (plan.retry ? " · Retry in " + plan.retry + "s" : "") +
          ". Using built-in tools only.";
      }
      if (item.spec && !item.report) {
        try {
          item.report = describe(
            calculate(item.snapshot, item.spec),
            item.spec,
          );
        } catch (err) {
          item.spec = undefined;
          item.kind = "unknown";
          item.message = (err as Error).message;
        }
      }
      if (item.report && !item.message) item.message = item.report.answer;
      if (item.balanceQuery && item.message) {
        const { balance, average } = item.balanceQuery;
        const values = item.snapshot.map((c) =>
          balance ? c.amount : c.arrears!,
        );
        const total = amounts(values, average);
        item.report = {
          title: total.label + " " + (balance ? "outstanding" : "arrears"),
          period: "Current snapshot",
          keys: ["Scope"],
          values: [[total.result]],
          columns: ["Amount (INR)"],
          formula: total.formula,
          answer: item.message,
          unit: "₹",
          plot: "Table",
        };
      }
      if (!item.message && item.kind === "open") {
        const n = metrics(item.snapshot).open;
        item.message = n
          ? n.length +
            " open cases, including " +
            n.filter((c) => c.hold || c.contactHold).length +
            " on hold."
          : "Some opening records are missing.";
      }
      if (!item.message && item.kind === "priority")
        item.message = item.ids.length
          ? "I’d start with these " +
            item.ids.length +
            " cases, ranked by issue and overdue days."
          : "No eligible priorities in this selection.";
      if (item.kind === "trend" && !item.report)
        item.report = monthlyReport(item.snapshot, today, item.months);
      if (!item.message && item.kind === "trend")
        item.message =
          "Here’s how net collections changed over the last " +
          item.months +
          " complete months.";
      if (!item.message && item.kind === "list")
        item.message = "I found " + item.ids.length + " matching cases.";
      if (item.items?.length) {
        if ((revising || allocationEdit) && last) {
          item.previous = last.key;
          item.revision = (last.revision || 1) + 1;
          item.replaces = last.proposal || last.replaces;
        }
        revise("");
      }
      focusTurn("");
      save({ ...thread, text: "", turns: [...turns, item] });
    }
    const clarify = (message: string, clarification?: Turn["clarification"]) =>
      done({ kind: "unknown", message, clarification });
    if (
      plan?.intent === "respond" &&
      plan.prose &&
      !localAction &&
      !sensitive &&
      !team &&
      !continuation &&
      !forecast
    )
      return done({
        kind: "unknown",
        message: plan.prose,
        tool: "Ask Kaya",
        ids: [],
      });
    if (plan?.clarify)
      return clarify(
        plan.intent === "unsupported"
          ? "I can’t prepare that action with your current permissions or instructions. Which permitted action do you want to review?"
          : plan.intent === "promise"
            ? "Which case, amount and due date did the borrower confirm? Open the case and choose Record promise to review those details."
            : plan.intent === "visit"
              ? "Which case did you visit? Open it and choose Log visit to review the date, outcome and notes."
              : "Open the assigned case and choose the action to review its details before approval.",
      );

    if (sensitive)
      return clarify(
        "I can’t look up personal contact details or access another lender’s cases.",
      );
    if (plan?.intent === "preview" && !localAction) {
      if (!plan.action || !t.data.allowed.includes(plan.action))
        return clarify("This action is outside your permissions.");
      return clarify(
        plan.action === "allocate"
          ? "Which cases should I include in the allocation draft? You can ask me to allocate all eligible unassigned cases."
          : "Which assigned case should I use for this draft? Open it to review the available actions.",
      );
    }
    if (team && !["manager", "executive"].includes(t.data.user.role))
      return done({
        kind: "unknown",
        team,
        message:
          "I can only show your assigned cases. Team comparisons are outside your access.",
      });
    if (continueChart && last?.spec) {
      const snapshot = get(rows, last.scope);
      if (snapshot.length !== last.scope.length)
        return clarify("Your scope changed. Please repeat the comparison.");
      const spec = { ...last.spec };
      if (text.includes("quarter")) {
        Object.assign(spec, quarterDates(today, true));
      }
      return done({
        kind: "compare",
        spec,
        snapshot,
        scope: ids(snapshot),
        ids: ids(
          snapshot.filter((c) => !spec.excludeNpa || c.bucket !== "NPA"),
        ),
        filter: last.filter,
        tool: "Calculator · net receipts",
      });
    }
    if (historic && (!recalled || localAction))
      return clarify(
        "I can’t safely use that earlier view in this scope. Open the cases again or select a different scope.",
      );
    if (selection.error) return clarify(selection.error);
    if (!localAction) {
      if (/average ticket size/.test(text))
        return clarify(
          "Which figure do you mean? I can calculate average outstanding per loan today. Historical balances aren’t available.",
          "balance",
        );
      if (/repeat defaulters/.test(text))
        return clarify(
          "Should I count cases with two or more broken promises? I can total arrears or outstanding for that group.",
          "repeat",
        );
      if (/missed their payments/.test(text))
        return clarify(
          "Do you mean broken promises or no recorded payments? For missing payments, specify last month or a number of days.",
          "payments",
        );
      if (/biggest exposure|arrears problem/.test(text))
        return clarify(
          "Should I compare total arrears or outstanding by city, product or current owner?",
          "balance",
        );
      if (/collection team doing/.test(text))
        return done({
          kind: "unknown",
          team: "agent",
          clarification: "team",
          message:
            "Which team measure should I compare — net collections, collections per case or promises kept?",
        });
    }
    if (
      !localAction &&
      /\b(?:how much|balance|outstanding|arrears)\b/.test(text) &&
      /\b(?:disputes?|hardship)\b/.test(text)
    )
      return clarify(
        "I can list current holds. A case balance doesn’t establish the amount in dispute.",
      );
    if (!localAction && /where did the data come from/.test(text))
      return clarify(
        "Open a numbered source beside an answer to inspect its case selection, evidence and calculation.",
      );
    if (!localAction && /assigned to someone else/.test(text))
      return clarify(
        "I can only work with cases visible to your role. I can’t access another user’s queue.",
      );
    if (!localAction && /\b(?:promised to pay|promised a payment)\b/.test(text))
      return clarify(
        "Open the assigned case and choose Record promise. Confirm the amount and date before saving. Nothing was recorded.",
      );
    if (
      !localAction &&
      /\b(?:payments? made|payments? received) (?:today|yesterday)\b/.test(text)
    )
      text = text.replace(/payments? (?:made|received)/, "net collections");

    if (
      !localAction &&
      /\b(?:must not|don.t|do not|avoid|shouldn.t) (?:call|contact|visit|message)/.test(
        text,
      ) &&
      !/avoid contact|avoid calling|not contact|not call|shouldn.t (?:call|contact)/.test(
        text,
      )
    )
      return clarify(
        "No contact was made. Check the case for holds and channel restrictions.",
      );
    if (
      !localAction &&
      /\b(?:approve an allocation|approve (?:the )?allocation)\b/.test(text)
    )
      return clarify(
        "Approvals require an eligible reviewer in the approval screen. Chat can’t approve an allocation.",
      );
    if (
      !localAction &&
      /\b(?:record a call|add a note)\b/.test(text) &&
      scope.length !== 1
    )
      return clarify(
        "Open an assigned case to review its available actions and log the outcome.",
      );
    if (
      !localAction &&
      /\b(?:who has the most unassigned|agents are overloaded|how many (?:field agents|telecallers))\b/.test(
        text,
      )
    )
      return clarify(
        "I can compare assigned case counts by current owner, but those counts don’t establish team size or capacity.",
      );
    if (
      !localAction &&
      /\b(?:reminder|nudge)\b/.test(text) &&
      /\b(?:send|every|all)\b/.test(text)
    )
      return clarify(
        "I can’t send bulk reminders from chat. Review each case’s contact eligibility first.",
      );
    if (
      !localAction &&
      /^(?:how many |can you tell me how many )active promises/.test(text)
    ) {
      const n = scope
        .flatMap((c) => c.promises)
        .filter((p) => !["Kept", "Broken"].includes(p.status)).length;
      return done({
        kind: "list",
        message: n + " active promises across " + scope.length + " cases.",
      });
    }
    if (
      !localAction &&
      /\b(?:avoid contact|avoid calling|not contact|not call|shouldn.t (?:call|contact)|safe to contact|can i (?:call|visit|contact))/.test(
        text,
      )
    ) {
      const avoid = /avoid|not |n.t /.test(text);
      const candidates = scope.filter(
        (c) =>
          Boolean(
            c.hold || c.contactHold || c.open === false || c.blocked?.call,
          ) === avoid,
      );
      return done({
        kind: "list",
        ids: ids(candidates),
        message:
          candidates.length +
          (candidates.length === 1 ? " case has " : " cases have ") +
          (avoid ? "a" : "no") +
          " recorded hold, closure or call restriction." +
          " Check eligibility on the case before any contact.",
      });
    }
    if (
      !localAction &&
      /\b(?:went into|became|entered|moved to) npa\b/.test(text)
    )
      return clarify(
        "I can show current NPA cases. Historical changes in classification aren’t available.",
      );
    if (
      !localAction &&
      /\b(?:hardship|disputes?)\b/.test(text) &&
      !/last|previous|historical|month|year|rate|amount|how much|balance|arrears|outstanding/.test(
        text,
      )
    ) {
      const reason = /hardship/.test(text) ? "hardship" : "dispute";
      const held = scope.filter((c) =>
        [c.hold, c.contactHold].some((h) => h?.toLowerCase().includes(reason)),
      );
      return done({
        kind: "list",
        ids: ids(held),
        message: held.length + " cases with a current " + reason + " hold.",
      });
    }
    if (!localAction && /\b(?:already closed|closed cases)\b/.test(text)) {
      if (scope.some((c) => c.open == null))
        return clarify("Case status is incomplete.");
      const closed = scope.filter((c) => !c.open);
      return done({
        kind: "list",
        ids: ids(closed),
        message: closed.length + " closed cases.",
      });
    }
    if (
      !localAction &&
      /^(?:how many days late is that case|what is (?:its|that case.s) dpd)[?.!]*$/.test(
        text,
      )
    ) {
      if (scope.length !== 1 || scope[0].dpd == null)
        return clarify("Choose one case with a recorded DPD.");
      return done({
        kind: "list",
        message: scope[0].id + " · " + scope[0].dpd + " days past due.",
      });
    }
    if (
      !localAction &&
      /\b(?:what is the difference between outstanding and arrears|how much money is pending)\b/.test(
        text,
      )
    )
      return clarify(
        "Outstanding is the remaining balance. Arrears are the overdue amount. Which total should I show?",
        "balance",
      );
    if (!localAction && bookSize)
      return done({ kind: "open", ids: ids(metrics(scope).open ?? []) });
    if (
      last?.kind === "list" &&
      !city.length &&
      /^(?:and|what about|how about) [a-z]+[?.!]*$/.test(text) &&
      !team &&
      !/hold|overdue|payments|promises|outstanding|arrears|npa/.test(text)
    )
      return clarify(
        "I can’t verify that selection in your visible cases. Choose a city available in this view.",
      );
    if (monthlyChange) {
      let range = requestedDates;
      if (/this month/.test(text) && /last month/.test(text))
        range = [completedMonths(today, 1)[0], today];
      else if (!range.length && !/\d|today|yesterday|year|week/.test(text))
        range = completedMonths(today, 2);
      const [from, to] = range;
      if (!from || !to || range.length !== 2 || to > today || from > to)
        return clarify("Which two completed months should I compare?");
      try {
        const r = monthChange(scope, from, to, changeByCity);
        return done({
          kind: "compare",
          report: r,
          comparisonRange: [from, to],
          tool: "Calculator · monthly change",
        });
      } catch (e) {
        return clarify((e as Error).message);
      }
    }
    if (
      !localAction &&
      /^(?:show |list )?(?:the )?(?:cases (?:with |that have )?)?(?:the )?(?:smallest|largest|highest|lowest) (?:outstanding|arrears)|^(?:who has|what is) the (?:smallest|largest|highest|lowest) (?:outstanding|arrears)/.test(
        text,
      ) &&
      !/by |city|agent/.test(text)
    ) {
      const key = /arrears/.test(text) ? "arrears" : "amount";
      if (!scope.length || scope.some((c) => c[key] == null))
        return clarify("I need complete balances for that ranking.");
      const values = scope.map((c) => c[key]!);
      const target = /smallest|lowest/.test(text)
        ? Math.min(...values)
        : Math.max(...values);
      const matches = scope.filter((c) => c[key] === target);
      return done({
        kind: "list",
        ids: ids(matches),
        message:
          (/smallest|lowest/.test(text) ? "Lowest " : "Highest ") +
          (key === "amount" ? "outstanding" : "arrears") +
          " · " +
          rupee(target) +
          ".",
      });
    }
    if (!localAction) {
      if (
        /\b(?:audit logs?|audit history|allocation history|audit trail)\b/.test(
          text,
        )
      )
        return clarify(
          "I can’t retrieve an audit history here. Use Audit explorer if your role has access.",
        );
      if (
        /other (?:field agents?|callers?|telecallers?)|another (?:caller|agent)/.test(
          text,
        )
      )
        return clarify(
          "I can’t switch to another person’s queue. Only cases within your access are available.",
        );
      if (forecast)
        return clarify(
          "I can report recorded collections, but I don’t have a verified forecast.",
        );
      if (/\b(?:active users|about my team|add a manager)\b/.test(text))
        return clarify(
          "I can’t verify active users or change roles in chat. Use People & roles if you have access.",
        );
      if (/\b(?:visits? (?:are )?due|next visit)\b/.test(text))
        return clarify(
          "I can show scheduled follow-ups, but I can’t identify which ones are field visits.",
        );
      if (/\b(?:no|without) payments?\s*[?.!]*$/.test(text))
        return clarify(
          "Which period should I check for missing payments? Try the last 30 days.",
          "payments",
        );
      if (/\bhow many borrowers\b/.test(text))
        return clarify(
          "I can count loan cases. I can’t verify a distinct borrower count for this question.",
        );
      if (/\b(?:calls|visits) (?:did i make|have i made)\b/.test(text))
        return clarify(
          "The case history doesn’t verify your personal activity. I can count recorded events on your assigned cases.",
        );
      if (
        /^(?:any |which of my |which |show (?:my )?)promises (?:are )?(?:due|expiring) (today|tomorrow)[?.!]*$/.test(
          text,
        )
      ) {
        const due = day(text.includes("tomorrow") ? -1 : 0);
        const matching = base.filter((c) =>
          c.promises.some(
            (p) => p.due === due && !["Kept", "Broken"].includes(p.status),
          ),
        );
        return done({
          kind: "list",
          ids: ids(matching),
          scope: ids(base),
          snapshot: base,
          message:
            matching.length +
            (matching.length === 1 ? " case" : " cases") +
            " with unresolved promises due " +
            due +
            ".",
        });
      }
      if (
        /^(?:what (?:percentage|percent|share) of (?:my )?cases (?:are|is) npa|what is the share of npa cases)[?.!]*$/.test(
          text,
        )
      ) {
        const n = base.filter((c) => c.bucket === "NPA").length;
        if (!base.length)
          return clarify("No cases are available for this calculation.");
        return done({
          kind: "list",
          ids: ids(scope),
          message:
            n +
            " of " +
            base.length +
            " cases are NPA (" +
            Math.round((n * 10000) / base.length) / 100 +
            "%).",
        });
      }
    }
    if (
      /^(?:please )?(?:approve|accept|reject|apply|execute)(?: (?:it|those|that|them|all|the proposal))?[.!?]*$/.test(
        text,
      )
    )
      return clarify(
        "Use the review controls on the proposal to make a decision. Nothing was changed.",
      );
    if (
      /^(?:show|open|review) (?:me )?(?:the |my |last )*(?:proposal|draft)[?.!]*$/.test(
        text,
      )
    ) {
      const draft = turns
        .slice()
        .reverse()
        .find((v) => v.items?.length && !v.discard);
      if (!draft) return clarify("There’s no draft in this conversation.");
      return done({
        kind: "unknown",
        message:
          "The latest proposal covers " +
          draft.items!.length +
          " actions. Use the original proposal above to review its details and status.",
        ids: draft.ids,
      });
    }
    if (monthRank && !localAction) {
      if (
        /last month|this month|last year|in \d{4}|by |quarter/.test(text) ||
        city.length
      )
        return clarify(
          "Open a monthly collections chart for the desired scope, then ask for its highest or lowest month.",
        );
      const previous = last?.kind === "trend" && last.report ? last : undefined;
      const chart = previous?.report ?? monthlyReport(scope, today, 12);
      const { keys, values } = chart;
      const amounts = values.map((v) => v[0]);
      if (!amounts.length || amounts.some((v) => v == null))
        return clarify("Some months are incomplete, so I can’t rank them.");
      const best = /best|highest/.test(text);
      const amount = best
        ? Math.max(...(amounts as number[]))
        : Math.min(...(amounts as number[]));
      const labels = keys.filter((_, i) => amounts[i] === amount);
      return done({
        kind: "trend",
        months: previous?.months ?? 12,
        report: chart,
        scope: previous?.scope ?? ids(scope),
        ids: previous?.ids ?? ids(scope),
        snapshot: previous?.snapshot ?? scope,
        filter: previous?.filter ?? filter,
        message:
          (best ? "Highest" : "Lowest") +
          " net collections · " +
          labels.join(", ") +
          " · " +
          rupee(amount) +
          ".",
      });
    }
    if (
      city.length === 0 &&
      /\b(in|from) [a-z]+/.test(text) &&
      /how many (open )?cases/.test(text) &&
      !/(field|call|digital|scope|queue)/.test(text)
    )
      return clarify("Choose a visible city in this scope.");
    if (
      t.data.cases.some(
        (c) =>
          c.city &&
          text.includes(c.city.toLowerCase()) &&
          !city.includes(c.city),
      )
    )
      return clarify("A city you requested is outside this scope.");
    if (!last && /\b(this|that|it)\s+(weekly|daily|monthly)\b/.test(text))
      return clarify("Which report and period should I use?");
    if (
      selection.follow &&
      !localAction &&
      !/compare|chart|plot|by city|by agent/.test(text)
    ) {
      if (
        /\b(?:not|without|except|excluding|never|tomorrow|yesterday|last|before|after)\b|\d/.test(
          selection.text.replace(omission, ""),
        )
      )
        return clarify("I couldn’t verify the whole follow-up filter.");
      return done({
        kind: "list",
        message:
          selection.follow + " · " + scope.length + " cases, excluding holds.",
      });
    }
    if (
      !localAction &&
      last?.team &&
      last.report &&
      /^which one did better[?.!]*$/.test(text)
    )
      return done({
        kind: "compare",
        team: last.team,
        report: last.report,
        analysis: last.analysis,
        snapshot: last.snapshot,
        scope: last.scope,
        ids: last.ids,
        filter: last.filter,
        message: last.report.answer,
      });
    const ranking =
      text.match(/\btop\s+(\d+)\b/) ||
      (last?.kind === "unknown" &&
        /^(by )?(outstanding( balance)?|overdue days|dpd|score)\??$/.test(
          text,
        ) &&
        last.request.match(/\btop\s+(\d+)\b/));
    if (!localAction && !team && ranking) {
      const key = /outstanding/.test(text)
        ? "amount"
        : /overdue days|dpd/.test(text)
          ? "dpd"
          : /score/.test(text)
            ? "score"
            : null;
      if (!key)
        return clarify(
          "Should I rank the cases by outstanding balance, overdue days or score?",
        );
      if (!Number.isSafeInteger(+ranking[1]) || +ranking[1] < 1)
        return clarify("How many cases should I rank?");
      const pool =
        last && !text.includes("top") ? get(scope, last.scope) : scope;
      if (pool.some((c) => c[key] == null))
        return clarify(
          "Some values are missing. Narrow the selection before ranking.",
        );
      const ranked = [...pool]
        .sort((a, b) => b[key]! - a[key]! || a.id.localeCompare(b.id))
        .slice(0, +ranking[1]);
      return done({
        kind: "list",
        scope: ids(ranked),
        snapshot: ranked,
        filter: "Top " + ranked.length + " · " + filter,
        ids: ids(ranked),
        message:
          ranked.length +
          (ranked.length === 1 ? " case ranked by " : " cases ranked by ") +
          (key === "amount" ? "outstanding balance" : key) +
          ".",
      });
    }
    if (
      !localAction &&
      !historic &&
      !/compare|chart|plot|by city|by agent|by route|by product|by bucket/.test(
        text,
      ) &&
      (/how many (?:of (?:them|these|those),? )?have (?:more than|over|under)|how many (?:of (?:them|those|these) )?are on hold|how many (?:open )?(?:cases|loans)|कितने केस|किती प्रकरणे/.test(
        text,
      ) ||
        (selection.conditions.length &&
          /^(?:list|show|which|get me)/.test(text) &&
          (selection.product || /cases|loans|dpd/.test(text))))
    ) {
      if (
        /\b(?:dpd|over|under|greater|above|below|balances?|outstanding|without|except|excluding|older|payments?|between|yesterday|last|more than|less than)\b|[₹<>\d]/.test(
          selection.text,
        ) ||
        (!city.length &&
          /\b(?:in|from)\s+[a-z]/.test(selection.text) &&
          !/in (the |my )?(field|call|digital|queue|scope)/.test(
            selection.text,
          )) ||
        /\b(?:and|or)\s+[a-z]+/.test(selection.text) ||
        (/कितने|किती/.test(text) &&
          !city.length &&
          !/^(?:आज )?(?:कितने केस खुले(?: हैं)?|किती प्रकरणे चालू(?: आहे[तट]?)?)[?,.।!]*$/.test(
            text.trim(),
          ))
      )
        return clarify(
          "Choose a visible city or a supported condition. I couldn’t verify the whole filter.",
        );
      if (
        /^how many cases unassigned/.test(text) &&
        !city.length &&
        !selection.conditions.length
      ) {
        const unowned = base.filter((c) => c.owner === null);
        return done({
          kind: "list",
          ids: ids(unowned),
          snapshot: base,
          scope: ids(base),
          message:
            unowned.length +
            " cases have no owner. " +
            unowned.filter(ready).length +
            " are ready for assignment.",
        });
      }
      const count = /how many|कितने|किती/.test(text);
      if (count && /open|खुले|चालू/.test(text))
        return done({ kind: "open", ids: ids(metrics(scope).open ?? []) });
      const n = scope.length;
      return done({
        kind: "list",
        message: /कितने/.test(text)
          ? n + " केस मिले।"
          : /किती/.test(text)
            ? n + " प्रकरणे आढळली."
            : n + " matching " + (n === 1 ? "case" : "cases") + ".",
      });
    }
    const math = arithmetic(text);
    if (math) return clarify(math);
    if (last?.report && /^export|^download/.test(text)) {
      return done({
        kind: "compare",
        report: last.report,
        ids: last.ids,
        scope: last.scope,
        snapshot: last.snapshot,
        filter: last.filter,
        analysis: last.analysis,
        comparisonRange: last.comparisonRange,
        spec: last.spec,
        message:
          "Use Export below to choose the file format. I’ll verify your access before downloading.",
      });
    }

    const months = text.match(
      /\b(?:last|past) (three|six|twelve|3|6|12) months\b/,
    );
    let range = localAction
      ? []
      : months && (team || city.length === 2 || last?.spec)
        ? completedMonths(
            today,
            Number(months[1]) ||
              ({ three: 3, six: 6, twelve: 12 } as Record<string, number>)[
                months[1]
              ],
          )
        : requestedDates;
    if (
      (range[0] === "ambiguous" &&
        !/this quarter|last quarter|previous quarter/.test(text)) ||
      (range.length === 2 && (range[0] > range[1] || range[1] > today))
    )
      return clarify(
        "Which completed dates should I use? Include the start and end year, through today or earlier.",
      );
    if (!range.length && /(?:from|between)\s+\d/i.test(text) && !localAction)
      return clarify(
        "I couldn’t read those dates. Please use a range like 1 Oct 2026 to 30 Nov 2026.",
      );

    if (team && last?.clarification === "team" && !range.length)
      range = dates(last.request, today);
    if (
      allTeamMetrics &&
      !range.length &&
      !last?.analysis &&
      !/quarter/.test(text)
    )
      range = completedMonths(today, 1);
    if (
      team &&
      last?.team &&
      (last.analysis?.lowest ||
        (last.clarification === "team" &&
          /worst|lowest|least/.test(last.request))) &&
      !/top|best|highest|most/.test(text)
    )
      text = "lowest " + text;
    const prior = last?.spec;
    if (
      localAction &&
      /\b(?:reassign|transfer|override|bypass|delete|mark.*paid|skip approval)\b/.test(
        text,
      )
    )
      return clarify(
        "Open the case for a manual review. I can’t bypass permissions or payment verification.",
      );
    if (
      !localAction &&
      /\b(?:outstanding|balances?|arrears)\b/.test(text) &&
      /\b(?:historical|opening|as of|previous|last year)\b/.test(text)
    )
      return clarify(
        "Historical balances are unavailable. I can show the current balances.",
      );
    if (
      !city.length &&
      !historic &&
      /\b(?:in|from) [a-z]+/.test(text) &&
      !/\b(?:in|from) (?:the|this|last|my|our|each|all|every|a|january|february|march|april|may|june|july|august|september|october|november|december|field|call|digital)\b/.test(
        text,
      ) &&
      !range.length
    )
      return clarify(
        "Choose a city or filter available in your current scope.",
      );

    const missingCity = t.data.cases.some(
      (c) =>
        c.city && text.includes(c.city.toLowerCase()) && !city.includes(c.city),
    );
    if (missingCity)
      return clarify(
        "A city you requested is outside this scope. Switch to all accessible cases to include it.",
      );
    if (!localAction && !historic) {
      const requestedMetric =
        dateOnly && last?.analysis
          ? last.analysis.metric
          : proposed?.metric === "performance"
            ? allTeamMetrics
              ? "collections"
              : undefined
            : proposed?.metric;
      if (
        proposed &&
        !range.length &&
        !["cases", "outstanding", "arrears", "DPD", "score"].includes(
          requestedMetric || "",
        ) &&
        ["last month", "this month", "last week"].includes(
          proposed.period || "",
        ) &&
        !/quarter|between|from/.test(text)
      )
        range = dates("collections " + proposed.period!, today);
      if (
        !range.length &&
        proposed &&
        ["last quarter", "this quarter"].includes(proposed.period || "") &&
        !/quarter/.test(text) &&
        !["cases", "outstanding", "arrears", "DPD", "score"].includes(
          requestedMetric || "",
        )
      ) {
        const q = quarterDates(today, proposed.period === "last quarter");
        range = [q.from, q.to];
      }
      const spec = analyse(
        text,
        range[0] === "ambiguous" ? [] : range,
        today,
        team
          ? last?.team
            ? last.analysis
            : undefined
          : last?.team
            ? undefined
            : last?.analysis,
        proposed ? { ...proposed, metric: requestedMetric } : undefined,
        team && !/\b(those|these|instead|same)\b/.test(text)
          ? undefined
          : prior,
        !!team,
      );
      if (spec && typeof spec !== "string" && proposed?.plot)
        spec.plot = proposed.plot;
      if (team && /conversion rate|success rate/.test(text))
        return clarify(
          "I don’t have a verified conversion metric. I can compare collections per case or promises kept.",
        );
      if (team && !spec)
        return done({
          kind: "unknown",
          team,
          clarification: "team",
          message:
            "Which measure should I compare for current case owners — net collections, collections per case or promises kept? You can include a date range.",
        });
      if (typeof spec === "string") return clarify(spec);
      if (
        spec &&
        spec.group === "city" &&
        /compare|versus|\bvs\b/.test(text) &&
        city.length === 1 &&
        !/by city/.test(text)
      )
        return clarify(
          "Which other city should I compare with " + city[0] + "?",
        );

      if (
        !spec &&
        /\b(?:income|profit|salary|revenue|charges|fees|interest|conversion|attempts|disputes|hardships)\b/.test(
          text,
        ) &&
        range.length
      )
        return clarify(
          "That historical measure is unavailable. Choose a supported metric or open the relevant cases.",
        );
      if (spec) {
        let selected = comparison
          ? scope
          : resolveScope(selection, false, true);
        if (
          last &&
          (team ? !!last.team : prior || (!last.team && last.analysis)) &&
          !city.length &&
          (team ||
            /\b(now|same|instead|those|these|it|that|by|remove|exclude|include|weekly|monthly|chart|table)\b/.test(
              text,
            ))
        )
          selected = get(selected, last.scope);
        let kept = selected.filter((c) => eligibleForReport(c, spec));
        if (team) {
          if (spec.metric === "calls" || spec.metric === "visits")
            return clarify(
              "I can count recorded " +
                spec.metric +
                " on cases, but current ownership doesn’t verify who performed them. I can’t rank people on that basis.",
            );
          const owners = t.data.users.filter((u) =>
            team === "agent"
              ? ["caller", "field"].includes(u.role)
              : u.role === team,
          );
          kept = kept.filter((c) => owners.some((u) => u.id === c.owner));
        }
        try {
          if (team && allTeamMetrics) {
            spec.metric = "collections";
            spec.allTeamMetrics = true;
          }
          const verified =
            t.reports && kept.length
              ? await t.reports(
                  spec,
                  kept.map((c) => [c.id, c.version]),
                )
              : undefined;
          if (serial.current !== request) return;
          const r = verified?.[0] ?? report(kept, spec, t.data.users, t.remote);
          if (team) {
            const label =
              team === "caller"
                ? "telecaller"
                : team === "field"
                  ? "field agent"
                  : "agent";
            r.title = r.title.replace(/by agent$/, "by " + label);
            if (allTeamMetrics) {
              const perCase =
                verified?.[1] ??
                report(
                  kept,
                  { ...spec, metric: "collections per case" },
                  t.data.users,
                  t.remote,
                );
              const promises =
                verified?.[2] ??
                report(
                  kept,
                  { ...spec, metric: "promises kept" },
                  t.data.users,
                  t.remote,
                );
              turn.related = [
                { metric: "collections per case", report: perCase },
                { metric: "promises kept", report: promises },
              ];
              for (const other of turn.related)
                other.report.title = other.report.title.replace(
                  /by agent$/,
                  "by " + label,
                );
              const value = (result: Report, name: string) =>
                fmt(
                  result.values[result.keys.indexOf(name)]?.[0] ?? null,
                  result.unit,
                );
              r.answer =
                r.period +
                " · " +
                r.keys
                  .map(
                    (name) =>
                      name +
                      " — " +
                      value(r, name) +
                      " net, " +
                      value(perCase, name) +
                      " per case, with " +
                      value(promises, name) +
                      " promises kept.",
                  )
                  .join(" ");
            }
            r.answer +=
              " Based on current case ownership, not individual credit for results.";
          }
          return done({
            kind: "compare",
            team: team || undefined,
            analysis: spec,
            report: r,
            tool: "Calculator · " + r.title,
            scope: ids(selected),
            snapshot: selected,
            ids: ids(kept),
            filter: city.length
              ? filter
              : spec.group === "portal"
                ? filter
                : "By " + spec.group,
          });
        } catch (e) {
          if (team)
            return done({
              kind: "unknown",
              team,
              analysis: spec,
              message: (e as Error).message,
            });
          return clarify((e as Error).message);
        }
      }
      if (
        range.length &&
        !/compar|perform|collect|recover|वसूल|तुलना|weekly|daily|monthly|instead|same/.test(
          text,
        ) &&
        !prior
      )
        return clarify("Which measure should I use for these dates?");
    }
    if (prior && /why|underperform|dropped|behind/.test(text)) {
      const checked = get(rows, last!.scope);
      const week = text.match(
        /(?:week (\d+)|(first|second|third|fourth) week)/,
      );
      const n = week
        ? Number(
            week[1] ||
              ["", "first", "second", "third", "fourth"].indexOf(week[2]),
          )
        : 0;
      const from = n
        ? new Date(Date.parse(prior.from) + (n - 1) * 604800000)
        : null;
      if (
        from &&
        (!Number.isFinite(from.valueOf()) ||
          from.valueOf() > Date.parse(prior.to))
      )
        return clarify(
          "That week is outside the comparison. Which period should I inspect?",
        );
      const spec = from
        ? {
            ...prior,
            grain: "Daily" as const,
            from: from.toISOString().slice(0, 10),
            to: new Date(
              Math.min(Date.parse(prior.to), from.valueOf() + 518400000),
            )
              .toISOString()
              .slice(0, 10),
          }
        : prior;
      return done({
        kind: "compare",
        spec,
        snapshot: checked,
        scope: ids(checked),
        ids: last!.ids,
        filter: last!.filter,
        message:
          "I can show which receipts and reversals contributed to the gap. The payments alone can’t establish why borrowers paid less. Select a day to inspect the cases.",
      });
    }
    if (
      /(?:compare|versus| vs |तुलना)/.test(text) &&
      city.length === 1 &&
      !prior &&
      !historic
    )
      return clarify(
        "Which other city should I compare with " +
          city[0] +
          "? Choose one in this scope.",
      );
    if (/(?:region|zone|state)s?\b/.test(text) && !city.length && !prior)
      return clarify(
        "This workspace has city-level data. Which two cities should I compare?",
      );
    const refinePlot =
      prior &&
      /only npa|daily|weekly|monthly|cumulative|exclude|include|rate|instead|same|absolute|breakdown|difference|stacked|bar chart|line chart/.test(
        text,
      );
    const comparePrevious =
      historic && /previous city/.test(text) && /compar/.test(text);
    if (comparePrevious && recalled && recent[0]?.filters.city) {
      const other = recall(activity, recent[0].ref, authorised);
      if (other) {
        scope = [
          ...new Map([...scope, ...other.rows].map((c) => [c.id, c])).values(),
        ];
        city.splice(0, city.length, ...new Set(scope.map((c) => c.city)));
      }
    }
    if (
      !localAction &&
      /\b(total|sum|average|mean|how much)\b/.test(text) &&
      /outstanding|arrears|overdue amount/.test(text) &&
      !range.length
    ) {
      const balance = /outstanding/.test(text);
      const values = scope.map((c) => (balance ? c.amount : c.arrears));
      if (!values.length || values.some((v) => v == null))
        return clarify(
          "Some balances are unavailable. I need complete figures for this calculation.",
        );
      const calculation = amounts(
        values as number[],
        /average|mean/.test(text),
      );
      return done({
        kind: "list",
        balanceQuery: { balance, average: /average|mean/.test(text) },
        tool: "Calculator · " + calculation.formula,
        message:
          filter +
          " · " +
          calculation.label +
          " " +
          (balance ? "outstanding" : "arrears") +
          " is " +
          rupee(calculation.result) +
          " across " +
          scope.length +
          (scope.length === 1 ? " case." : " cases."),
      });
    }
    if (
      !localAction &&
      (range.length ||
        refinePlot ||
        comparePrevious ||
        (city.length >= 2 &&
          /compar|perform|collect|versus| vs |तुलना|वसुली|वसूली/.test(text)))
    ) {
      if (range.length === 1 || range.length > 2)
        return clarify(
          "Which start and end dates should I use? For example, 1 Oct 2026 to 30 Nov 2026.",
        );
      if (city.length > 2) return clarify("Which two cities should I compare?");
      if (/compare|versus| vs /.test(text) && city.length < 2 && !prior)
        return clarify("Which two cities in this scope should I compare?");
      const cities = city.length ? city : prior?.cities || [];
      if (excluding)
        return clarify("Which cities should I include in the comparison?");
      if (cities.some((k) => !rows.some((c) => c.city === k)))
        return clarify(
          "One city is outside this selection. Change scope to compare both.",
        );
      const spec: Spec = {
        style: /stacked/.test(text)
          ? "Stacked"
          : /bar chart/.test(text)
            ? "Bars"
            : /line chart/.test(text)
              ? "Lines"
              : prior?.style,
        cities,
        from: range[0] || prior?.from || day(90),
        to: range[1] || prior?.to || today,
        grain: /week/.test(text)
          ? "Weekly"
          : /monthl/.test(text)
            ? "Monthly"
            : /daily/.test(text)
              ? "Daily"
              : prior?.grain || "Daily",
        excludeNpa: /(?:exclude|excluding|without|except)\s+npas?\b/.test(text)
          ? true
          : /include.*npa/.test(text)
            ? false
            : prior?.excludeNpa || false,
        cumulative: /non.cumulative|separate/.test(text)
          ? false
          : /cumulative/.test(text) || !!prior?.cumulative,
        rate: /absolute|amount instead/.test(text)
          ? false
          : /rate|percentage/.test(text) || !!prior?.rate,
      };
      if (!city.length && prior && !comparePrevious && !recalled && refinePlot)
        scope = get(scope, last!.scope);
      const kept = scope.filter((c) => !spec.excludeNpa || c.bucket !== "NPA");
      return done({
        kind: "compare",
        spec,
        snapshot: scope,
        scope: ids(scope),
        ids: ids(kept),
        filter: cities.join(" vs ") || filter,
        tool: "Calculator · net receipts",
      });
    }
    if (/^(hi|hello|hey|namaste|नमस्ते)[!. ]*$/.test(text))
      return clarify(
        "Hi " +
          t.data.user.name.split(" ")[0] +
          ". I can help you prioritise your queue, compare collections or review a case. What are you working on?",
      );
    if (
      (!localAction &&
        /only |except |exclude |without |सिर्फ|फक्त|वगळ/.test(text) &&
        !city.length &&
        !selection.product &&
        !/npa|held|hold|broken|unassigned|field|call queue/.test(text)) ||
      (/\b(in|from) [a-z]+/.test(text) && !city.length && localAction)
    )
      return clarify("Which visible city or case selection should I use?");
    if (localAction) {
      if (
        /do not|don.t|never|ignore|bypass|paid|delete|override|audit|skip approval/.test(
          text,
        )
      )
        return clarify(
          "I cannot change payment evidence, edit history or bypass policy.",
        );
      if (!last && !side && /callback|schedule/.test(text) && !city.length)
        return clarify(
          "Choose cases for the callback first. Ask for a priority list or open one case.",
        );
      if (!last && !side && !thread.pin && /those|these|them/.test(text))
        return clarify(
          "Show a selection first so I can verify the case references.",
        );
      const versions = new Map(last?.snapshot.map((c) => [c.id, c.version]));
      if (!side && last && base.some((c) => versions.get(c.id) !== c.version))
        return clarify(
          "Case data changed. Refresh your shortlist before preparing a draft.",
        );
      const batch =
        /callback|schedule|कॉल बैक|पाठपुरावा/.test(text) &&
        !(/confirmed|वादा पक्का|वचन निश्चित/.test(text) && scope.length === 1);
      const clean = selection.text
        .replace(/\b(?:in|from)\s*(?=to\b|$)/g, "")
        .replace(omission, "")
        .replace(
          /(?:exclude|excluding|except|without)\s+(?:(?:all|cases|in|from)\s+)*(\w+)\b/g,
          (match, target) =>
            omittedCities.some((city) => city.toLowerCase() === target)
              ? ""
              : match,
        );
      if (
        !/assign|allocate|distribute/.test(clean) &&
        /\b(exclude|excluding|except|without)\b/.test(clean)
      )
        return clarify(
          "Which cases should I exclude? Choose a visible city or filter before preparing this draft.",
        );
      const result = batch
        ? callbacks(clean, scope, t.data.allowed, today)
        : draft(
            clean,
            scope,
            t.data.cases,
            t.data.users,
            t.data.allowed,
            [],
            today,
          );
      if (result) {
        const items = result.items,
          kept = new Set(items.map((a) => a.id));
        const deferred =
          "deferred" in result && result.deferred instanceof Set
            ? result.deferred
            : undefined;
        const reasons =
          "excluded" in result
            ? (result.excluded as string[])
            : scope
                .filter((c) => !kept.has(c.id) && !deferred?.has(c.id))
                .map(
                  (c) =>
                    c.id +
                    " · " +
                    (!c.open
                      ? "Closed"
                      : c.contactHold ||
                        c.hold ||
                        (c.owner != null
                          ? "Already assigned"
                          : !ready(c)
                            ? c.route + " queue"
                            : "Outside selection or available capacity")),
                );
        return done({
          kind: "unknown",
          message: result.message,
          items,
          excluded: [...(last?.pending ? last.excluded || [] : []), ...reasons],
          pending:
            batch && result.message.includes("Specify the callback time")
              ? text
              : undefined,
          ids: items.length ? [...kept] : ids(scope),
        });
      }
    }
    if (kind === "unknown" && refining && last) kind = last.kind;
    if (kind === "unknown" && scope.length === 1) {
      const guided = Object.entries({
        visit: /visit|भेट/,
        call: /log call|कॉल/,
        note: /note/,
        hold: /apply hold|flag dispute/,
        release: /resolve hold/,
        link: /payment link/,
        promise: /promise|वचन|वादा/,
        follow: /follow.up/,
      }).find(([k, r]) => r.test(text) && t.data.allowed.includes(k))?.[0];
      if (guided)
        return done({ guided, message: labels[guided] + " · " + scope[0].id });
    }
    if (kind === "why") {
      const c = scope[0],
        f = c && findings([c], today)[0];
      if (!c || (side ? rows.length !== 1 : !last))
        return clarify("Select a case or ask for a shortlist first.");
      return done({
        kind,
        ids: [c.id],
        message:
          c.id +
          " · " +
          (f
            ? f.title + ". " + f.fact + " " + f.action + "."
            : "No urgent decision recorded.") +
          " " +
          (c.dpd ?? "Unknown") +
          " DPD. " +
          (c.missing.length ? "Missing " + c.missing.join(", ") + "." : ""),
      });
    }
    if (
      kind === "list" &&
      recalled &&
      recalled.view.filters.tab === "Payments"
    ) {
      kind = "trend";
    }
    if (
      kind === "unknown" &&
      /how much|collections|collected|recovered/.test(text)
    )
      return clarify(
        "What date range should I use for net collections? You can give me two dates or say last month.",
      );
    if (kind === "unknown")
      return clarify(
        "I’m not sure which measure you mean. Do you want to compare collections, check open balances or find cases that need attention?",
      );
    const result =
      kind === "priority"
        ? priority(scope, today).map((f) => f.c)
        : kind === "open"
          ? (metrics(scope).open ?? [])
          : scope;
    done({
      kind,
      scope: ids(scope),
      ids: ids(result),
      filter: recalled ? recalled.view.screen : filter,
      message: recalled
        ? "I used the " +
          recalled.view.screen +
          " view you opened earlier. " +
          (recalled.changed
            ? "Some records have changed, so I used current figures."
            : "")
        : undefined,
    });
  }
  return (
    <div className="conversation">
      <div className={"row scopeBar" + (side ? " sideScope" : "")}>
        <div>
          <b>{side && rows.length === 1 ? rows[0].id : "Ask Kaya"}</b>
          <small role="status">
            {lender} · {t.data.user.alias || roles[t.data.user.role]} ·{" "}
            {last?.report?.period ? last.report.period + " · " : ""}
            {thread.chooseScope
              ? (thread.pin?.label || "Current view") + " · "
              : thread.pin
                ? thread.pin.label + " · "
                : ""}
            {rows.length} {rows.length === 1 ? "case" : "cases"} in scope
          </small>
          {thread.pin && !thread.chooseScope && (
            <button
              disabled={asking}
              className="scopeChoice"
              onClick={() => {
                serial.current++;
                save({ identity: thread.identity, turns: [], text: "" });
              }}
            >
              {" "}
              Use all {t.data.cases.length} cases
            </button>
          )}
        </div>
        <button
          className="btn"
          title="New conversation"
          aria-label="New conversation"
          onClick={() => {
            beforeAnswer();
            serial.current++;
            wait("");
            resetMic((v) => v + 1);
            choose("");
            save({ ...thread, turns: [], text: "" });
            input.current?.focus({ preventScroll: true });
          }}
        >
          <Plus />
          New conversation
        </button>
      </div>
      {side && last && rows.length === 1 && (
        <button className="btn" onClick={() => ask("Why this case?")}>
          Why this case?
        </button>
      )}
      {clarification && (
        <div className="turn scopePrompt">
          <div className="question">{clarification}</div>
          <h2>Which cases should I use?</h2>
          {[thread.pin, thread.filtered].map(
            (p) =>
              p && (
                <button
                  className="btn"
                  key={p.label}
                  onClick={() => resolve(p)}
                >
                  {p.label} · {p.ids.length} cases
                </button>
              ),
          )}
          <button className="btn" onClick={() => resolve()}>
            All accessible cases · {t.data.cases.length}
          </button>
          <button onClick={() => choose("")}>Cancel</button>
        </div>
      )}
      {!last && !asking && !clarification && (
        <div className="welcome">
          <Title>
            {side
              ? "Ask Kaya"
              : "How can I help, " + t.data.user.name.split(" ")[0] + "?"}
          </Title>
          <div className="suggestions">
            {prompts.map((p, i) => {
              if (emptyPortfolio && p !== openQuestion) return null;
              const Icon = [ListOrdered, ChartSpline, Layers][i];
              return (
                <button key={p} onClick={() => ask(p)}>
                  <Icon />
                  {p}
                  <ArrowUpRight />
                </button>
              );
            })}
          </div>
        </div>
      )}
      {turns.map((m) => {
        const scope = get(m.snapshot, m.scope),
          cases = get(m.snapshot, m.ids),
          date = new Date(m.time + 19800000).toISOString().slice(0, 10),
          proposal = t.data.plans.find((p) => p.id === m.proposal);
        const recent =
          m === last &&
          !m.restored &&
          m.key !== initialKey.current &&
          !m.stopped;

        const playing =
          recent &&
          !!m.message &&
          readyKey !== m.key &&
          !matchMedia("(prefers-reduced-motion: reduce)").matches;
        const evidence = m.items?.length || m.kind === "open" ? scope : cases;
        const reportData = m.report ?? {
          title: m.tool && m.tool !== "Calculator" ? m.tool : "Case selection",
          period: stamp(m.time) + " IST",
          keys: ["Matching cases"],
          values: [[evidence.length]],
          columns: ["Count"],
          formula: m.items?.length
            ? "Eligibility and ownership checks. No unapproved changes."
            : m.kind === "open"
              ? "Open loans include cases on hold."
              : m.tool || "Current authorised case selection",
          answer: m.message || m.prompt,
          unit: "",
          plot: "Table" as const,
        };
        const props = {
          r: reportData,
          t,
          rows: evidence,
          filter: m.filter,
          time: m.time,
          analysis: m.analysis,
          arrearsOnly: m.balanceQuery?.balance === false,
          range:
            m.comparisonRange ??
            (m.spec
              ? [m.spec.from, m.spec.to]
              : m.kind === "trend" && m.report
                ? [m.report.keys[0] + "-01", m.report.keys.at(-1) + "-31"]
                : undefined),
        };
        const previous = turns.find((x) => x.key === m.previous);
        const replaced = turns.some(
          (x) => x.previous === m.key && !!x.items?.length && !x.discard,
        );
        const active =
          !replaced &&
          !m.discard &&
          (!m.proposal || proposal?.status === "Pending");
        const changed = scope.some(
          (c) => visible.get(c.id)?.version !== c.version,
        );
        const sources =
          !!m.message &&
          !!evidence.length &&
          (!!m.items?.length || m.kind !== "unknown");

        return (
          <div
            key={m.key}
            data-turn={m.key}
            className={
              m === last && m.key !== initialKey.current
                ? "turn freshTurn"
                : "turn"
            }
            ref={m === last && !asking ? current : null}
          >
            {m.reply && (
              <small className="replyContext">
                Reply to · {turns.find((x) => x.key === m.reply)?.prompt}
              </small>
            )}
            <div className="question">{m.prompt}</div>
            <div className="speaker">
              Kaya{" "}
              <small>
                {m.filter} · {scope.length} cases · {stamp(m.time)} IST
              </small>
            </div>
            {changed && (
              <small>
                Case data has changed since this answer. Ask again for current
                figures.
              </small>
            )}
            {m.tool && m.tool !== "Calculator" && (
              <small className="toolSource">
                {m.tool
                  .replace("search_cases", "Case search")
                  .replace("case_history", "Case history")}
              </small>
            )}
            {m.contextAt && t.trail?.find((v) => v.at === m.contextAt) && (
              <details>
                <summary>View context</summary>
                {Object.entries(
                  t.trail.find((v) => v.at === m.contextAt)!.filters,
                )
                  .filter(([, value]) => value && value !== "All")
                  .map(([key, value]) => (
                    <small key={key}>
                      {key} · {String(value)}
                    </small>
                  ))}
                <p>
                  Cases are matched to the saved selection and checked against
                  your current permissions.
                </p>
              </details>
            )}
            {m.restored && (
              <small>
                Reopened with currently accessible data. Start a new preview for
                any changes.
              </small>
            )}
            {m.message && !m.stopped && (
              <div className="answerLead">
                {m.restored && <b>Saved answer · {stamp(m.time)} IST · </b>}
                <Stream
                  text={m.message}
                  active={playing}
                  onReady={() => {
                    if (recent) readyTurn(m.key);
                  }}
                />
                {!playing && sources && (
                  <>
                    {" "}
                    <Citation {...props} n={1} />
                    {(m.report || m.balanceQuery) && (
                      <Citation {...props} n={2} />
                    )}
                  </>
                )}
              </div>
            )}
            {playing && (
              <button
                className="btn"
                onClick={() => patch(m.key, { stopped: true })}
              >
                Stop generating
              </button>
            )}
            {m.stopped && (
              <button
                className="btn"
                onClick={() => {
                  readyTurn(m.key);
                  patch(m.key, { stopped: false });
                }}
              >
                Resume answer
              </button>
            )}
            {!playing && !m.stopped && (
              <>
                {m.restored && m.balanceQuery && (
                  <button
                    className="btn"
                    onClick={() => {
                      const current = get(t.data.cases, m.scope);
                      const { balance, average } = m.balanceQuery!;
                      const values = current.map((c) =>
                        balance ? c.amount : c.arrears,
                      );
                      if (
                        current.length !== m.scope.length ||
                        !current.length ||
                        values.some((v) => v == null)
                      )
                        return t.say("Complete current data is unavailable.");
                      const a = amounts(values as number[], average);
                      save({
                        ...thread,
                        turns: [
                          ...turns,
                          {
                            ...m,
                            restored: false,
                            key: crypto.randomUUID(),
                            time: Date.now(),
                            snapshot: current,
                            report: m.report
                              ? {
                                  ...m.report,
                                  values: [[a.result]],
                                  answer: a.label + " · " + rupee(a.result),
                                  period: "Recalculated",
                                }
                              : undefined,
                            prompt: "Recalculate · " + m.prompt,
                            filter: m.filter,
                            message:
                              a.label +
                              " " +
                              (balance ? "outstanding" : "arrears") +
                              " · " +
                              rupee(a.result) +
                              " across " +
                              current.length +
                              " cases.",
                          },
                        ],
                      });
                    }}
                  >
                    Recalculate current balances
                  </button>
                )}
                {m.restored && m.kind !== "unknown" && (
                  <small>Current evidence for this selection</small>
                )}
                {m.revisions && !changed && (
                  <div className="pills">
                    <Picker
                      aria-label="Report version"
                      value={String(m.revisionIndex)}
                      onChange={(e) => {
                        const i = Number(e.target.value);
                        const v = m.revisions![i];
                        patch(m.key, {
                          ...v,
                          spec: v.spec,
                          revisionIndex: i,
                          commentary: undefined,
                        });
                      }}
                    >
                      {m.revisions.map((v, i) => (
                        <option value={i} key={i}>
                          Version {i + 1} · {v.spec?.grain || v.report.plot} ·{" "}
                          {v.report.period}
                        </option>
                      ))}
                    </Picker>
                  </div>
                )}
                {m.kind === "open" && <Counts rows={scope} t={t} />}
                {m.kind === "priority" && (
                  <Ranked rows={scope} date={date} t={t} />
                )}
                {m.kind === "trend" && (!m.report || !changed) && (
                  <Trend
                    rows={scope}
                    date={date}
                    t={t}
                    period={m.months}
                    fixed
                    change={(months) => {
                      const r = monthlyReport(scope, date, months);
                      updateReport(m, { months, report: r, message: r.answer });
                    }}
                  />
                )}
                {m.report &&
                !m.balanceQuery &&
                (m.kind !== "trend" || changed) &&
                (!m.spec || changed) ? (
                  <DataView
                    r={m.report}
                    change={(style) =>
                      updateReport(m, { report: { ...m.report!, plot: style } })
                    }
                  />
                ) : m.spec ? (
                  <Comparison
                    t={t}
                    spec={m.spec}
                    rows={scope}
                    update={(spec) => {
                      const r = describe(calculate(scope, spec), spec);
                      updateReport(m, {
                        spec,
                        report: r,
                        message: r.answer,
                        commentary: undefined,
                      });
                    }}
                  />
                ) : (
                  m.kind === "compare" && <Compare rows={scope} t={t} />
                )}
                {m.related?.map(({ metric, report }) => (
                  <details key={metric} className="metricBreakdown">
                    <summary>{report.title}</summary>
                    <DataView r={report} />
                    <Exports
                      {...props}
                      r={report}
                      analysis={m.analysis && { ...m.analysis, metric }}
                    />
                  </details>
                ))}
                {["why", "list"].includes(m.kind) && (
                  <Evidence rows={cases} t={t} />
                )}
                {m.commentary && <p className="narration">{m.commentary}</p>}
                {m.guided && cases[0] && m === last && (
                  <ActionForm t={t} c={cases[0]} initial={m.guided} />
                )}
                {!!m.items?.length && (
                  <>
                    {proposal && (
                      <button
                        className="btn"
                        onClick={() => t.showPlan(proposal.id)}
                      >
                        {proposal.status === "Approved"
                          ? "Approved · View audit receipt"
                          : proposal.status + " · View proposal"}
                      </button>
                    )}
                    {m.discard ? (
                      <small>Draft rejected</small>
                    ) : (
                      (!proposal || proposal.status === "Pending") && (
                        <Proposal
                          criteria={m.filter}
                          scope={scope}
                          t={t}
                          items={m.items}
                          prior={previous?.items}
                          version={m.revision || 1}
                          active={active}
                          plan={proposal}
                          edit={() => {
                            revise(m.key);
                            focusTurn("");
                            set("");
                            typeReply();
                          }}
                          review={async () => {
                            if (proposal) {
                              await t.api({ op: "approve", id: proposal.id });
                              return;
                            }
                            const result = await t.api({
                              op: "preview",
                              origin: "ask",
                              items: m.items,
                              ...(m.replaces ? { replaces: m.replaces } : {}),
                            });
                            if (result) {
                              patch(m.key, { proposal: result.result });
                              t.showPlan(result.result);
                            }
                          }}
                          reject={async () => {
                            if (proposal) {
                              await t.api({
                                op: "reject",
                                id: proposal.id,
                                reason: "Rejected in Ask Kaya",
                              });
                            } else patch(m.key, { discard: true });
                          }}
                        />
                      )
                    )}
                    {!!m.excluded?.length && (
                      <details>
                        <summary>{m.excluded.length} excluded</summary>
                        <input
                          type="search"
                          aria-label="Search exclusions"
                          value={historySearch}
                          placeholder="Search by case or reason"
                          onChange={(e) => searchExcluded(e.target.value)}
                        />
                        {m.excluded
                          .filter((x) =>
                            x
                              .toLowerCase()
                              .includes(historySearch.toLowerCase()),
                          )
                          .slice(0, 50)
                          .map((e, i) => (
                            <small key={i}>{e}</small>
                          ))}
                        {m.excluded.length > 50 && (
                          <small>
                            Showing up to 50 matches. Search by case ID.
                          </small>
                        )}
                      </details>
                    )}
                  </>
                )}
                <div className="answerActions">
                  {sources && <Exports {...props} />}
                  <button
                    aria-label="Reply"
                    className="shortAction"
                    title="Reply"
                    onClick={() => {
                      focusTurn(m.key);
                      revise("");
                      typeReply();
                    }}
                  >
                    <Reply className="wideHidden" />
                    <span>Reply</span>
                  </button>
                  <button
                    className="shortAction"
                    aria-label="Activity"
                    title="Activity"
                    aria-expanded={panel === m.key}
                    onClick={() => expand(panel === m.key ? "" : m.key)}
                  >
                    <History />
                    <span>Activity</span>
                    <ChevronDown />
                  </button>
                  {!m.items?.length && (
                    <button
                      aria-label="More answer actions"
                      aria-expanded={panel === "more" + m.key}
                      onClick={() =>
                        expand(panel === "more" + m.key ? "" : "more" + m.key)
                      }
                    >
                      <Ellipsis />
                    </button>
                  )}
                </div>
                {panel === "more" + m.key && (
                  <div
                    className="answerActions secondaryActions"
                    onClick={() => expand("")}
                  >
                    {" "}
                    <button
                      onClick={() => {
                        set(m.prompt);
                        typeReply();
                      }}
                    >
                      Edit question
                    </button>
                    <button
                      disabled={asking}
                      onClick={() => ask(m.prompt, m.reply)}
                    >
                      Retry
                    </button>
                  </div>
                )}
                {panel === m.key && (
                  <div className="activityInfo">
                    {" "}
                    <small>
                      {stamp(m.time)} IST · {m.filter} · {scope.length} cases
                    </small>
                    <small>
                      {m.tool === "Calculator" && !sources
                        ? "Clarification"
                        : m.tool}
                    </small>
                    {m.model && (
                      <small>
                        {m.model === "local" ? "Built-in tools" : m.model}
                      </small>
                    )}
                    {sources && reportData.formula !== m.tool && (
                      <small>{reportData.formula}</small>
                    )}
                  </div>
                )}
              </>
            )}
            {m === last && !!cases.length && m.kind !== "unknown" && (
              <div className="pills">
                {m.kind === "priority" && (
                  <button
                    className="btn"
                    onClick={() => ask("Why the first one?")}
                  >
                    Why the first one?
                  </button>
                )}
                {m.kind !== "list" && (
                  <button className="btn" onClick={() => ask("Show the cases")}>
                    Show the cases
                  </button>
                )}
                {t.data.allowed.includes("follow") && m.kind === "priority" && (
                  <button
                    className="btn"
                    onClick={() =>
                      ask("Prepare callbacks for those cases tomorrow")
                    }
                  >
                    Prepare callbacks
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
      {asking && (
        <div className="turn pendingTurn" ref={current}>
          <div className="question">{pendingPrompt}</div>
          <div className="thinking" role="status">
            {stage}
            <button
              onClick={() => {
                serial.current++;
                set(pendingPrompt);
                wait("");
              }}
            >
              Stop
            </button>
            <span aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          </div>
        </div>
      )}
      <div className="composer">
        <div ref={voiceDock} className="voiceDock" />
        {above && (
          <button
            className="jumpLatest"
            onClick={() => current.current?.scrollIntoView({ block: "start" })}
          >
            Latest answer ↓
          </button>
        )}
        {(editing || target) && (
          <div className="editContext">
            <span>
              {editing ? "Editing proposal" : "Replying to"} ·{" "}
              {turns.find((x) => x.key === (editing || target))?.prompt}
            </span>
            <button
              onClick={() => {
                focusTurn("");
                revise("");
                set("");
              }}
            >
              Cancel
            </button>
          </div>
        )}

        <textarea
          ref={input}
          aria-label="Ask Kaya"
          placeholder={
            asking
              ? "Checking your question…"
              : editing
                ? "Describe what to change…"
                : "Ask Kaya about your cases…"
          }
          value={asking ? "" : q}
          readOnly={asking || voice}
          rows={2}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              ask(q);
            }
          }}
        />
        <div className="row">
          <div className="pills">
            <Picker
              aria-label="Voice language"
              value={language}
              onChange={(e) => lang(e.target.value)}
            >
              <option value="en-IN">English</option>
              <option value="hi-IN">हिन्दी</option>
              <option value="mr-IN">मराठी</option>
            </Picker>
            {t.speech ? (
              <Voice
                key={language + micReset + thread.identity}
                scope={[
                  roles[t.data.user.role],
                  thread.pin?.label,
                  rows.length + " cases",
                ]
                  .filter(Boolean)
                  .join(" · ")}
                dock={voiceDock}
                activeChanged={keepVoice}
                initialChoice={enterVoice}
                fromSide={side ? openVoice : undefined}
                route={speechRoute}
                revision={last?.key + "-" + last?.revisionIndex}
                result={
                  clarification
                    ? "Choose the cases for this question."
                    : last?.items?.length
                      ? "Draft v" +
                        (last.revision || 1) +
                        " · " +
                        last.items.length +
                        " actions to review"
                      : last?.message
                }
                scopePending={!!clarification}
                screen={background ? screen : undefined}
                openAnswer={openVoice}
                focusDraft={() => {
                  if (background) openVoice();
                  requestAnimationFrame(() => input.current?.focus());
                }}
                detectTurn={t.detectTurn}
                previous={last?.kind}
                speech={t.speech}
                language={language}
                text={q}
                busy={asking}
                write={set}
                read={spoken}
              />
            ) : (
              <button
                aria-label={voice ? "Stop voice typing" : "Voice typing"}
                disabled={asking}
                aria-pressed={voice}
                onClick={dictate}
              >
                <Mic />
                {voice ? "Stop" : ""}
              </button>
            )}
          </div>
          <button
            className="primary"
            aria-label="Send question"
            disabled={!q.trim() || asking || voice}
            onClick={() => ask(q)}
          >
            <ArrowUp />
          </button>
        </div>
      </div>
    </div>
  );
}
