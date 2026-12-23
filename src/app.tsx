import { KayaMark } from "./KayaMark";
import { record, type View } from "./context";
import { HistoryList, useLibrary, type Library } from "./library";
import { SquarePen, Ellipsis } from "lucide-react";

import { Title, InkTabs } from "@/components/ui/Choreography";
import { useWorkspaceMotion, dismissPanel, usePositionChange } from "./motion";
import { Picker } from "@/components/ui/Picker";
import { Conversation, Thread } from "./conversation";
import { Overview } from "./results";
import { useEffect, useLayoutEffect, useState, useRef } from "react";
import {
  LayoutDashboard,
  ListChecks,
  Layers,
  Handshake,
  ShieldAlert,
  History,
  CheckCheck,
  Search,
  Bell,
  MessageSquare,
  ChevronRight,
  Users,
  Upload,
  Menu,
  X,
  PanelLeft,
  PanelLeftClose,
  Phone,
  MapPin,
  CalendarClock,
  Wallet,
  GitBranch,
  ShieldCheck,
  ChartColumn,
} from "lucide-react";
import "@fontsource-variable/inter";
import "./style.css";
import "./workspace.css";
import "./ask.css";
import "./studio.css";
import "./controls.css";
import "./motion.css";
import "./workflow.css";
import "./copilot.css";
import {
  State,
  Tools,
  Loan,
  roles,
  initials,
  stamp,
  matchRoute,
  caseScope,
  channels,
  scheduled,
  day,
  alertsFor,
  labels,
} from "./domain";
import { Dashboard } from "./dashboard";
import { CasePage } from "./case";
import { Manager, Field, Caller, callingQueue } from "./desks";
import { Insights, Ledger, Team, CaseTable, caseOrder } from "./queues";
import { Explorer } from "./audit";
import { Review, Alerts, Import } from "./panels";
const home: Record<string, string> = {
  manager: "Operations",
  executive: "Overview",
  field: "Today’s visits",
  caller: "Calling desk",
};
const menus: Record<string, string[]> = {
  manager: [
    "Overview",
    "Allocation",
    "Cases",
    "Team",
    "Approvals",
    "Follow-ups",
    "Promises",
    "Exceptions",
    "Payments",
    "Audit explorer",
  ],
  executive: [
    "Portfolio",
    "Performance",
    "Cases",
    "Promises",
    "Payments",
    "Exceptions",
    "People & roles",
    "Audit explorer",
  ],
  field: [
    "Today’s visits",
    "Cases",
    "Follow-ups",
    "Promises",
    "Approvals",
    "My activity",
  ],
  caller: [
    "Calling desk",
    "Cases",
    "Follow-ups",
    "Promises",
    "Approvals",
    "My activity",
  ],
};
const icons: Record<string, typeof Layers> = {
  Overview: LayoutDashboard,
  "Ask Kaya": MessageSquare,
  Operations: ListChecks,
  Allocation: GitBranch,
  Portfolio: LayoutDashboard,
  Performance: ChartColumn,
  "Today’s visits": MapPin,
  "Calling desk": Phone,
  Team: Users,
  Cases: Layers,
  "Follow-ups": CalendarClock,
  Promises: Handshake,
  Exceptions: ShieldAlert,
  Approvals: CheckCheck,
  Payments: Wallet,
  "People & roles": Users,
  "My activity": History,
  "Audit explorer": ShieldCheck,
};
export function App({
  library,
  detectTurn,
  speech,
  provider,
  evidencePages = 0,
  signOut,
  tenant,
  pager,
  identities = [],
  demo,
  reports,
  intent,
}: {
  detectTurn?: Tools["detectTurn"];
  speech?: Tools["speech"];
  library?: Library;
  evidencePages?: number;
  identities?: string[];
  demo?: {
    profile: number | null;
    profiles: { staff: number; label: string; role_name: string }[];
    change: (staff: number | null) => void;
  };
  reports?: Tools["reports"];
  intent?: Tools["intent"];
  provider?: (request: Record<string, unknown>) => Promise<State>;
  signOut?: () => void;
  tenant?: string;
  pager?: React.ReactNode;
}) {
  const remote = !!provider;
  const [data, set] = useState<State>(),
    [page, go] = useState(""),
    [drawer, open] = useState(""),
    [q, search] = useState(""),
    [route, choose] = useState(""),
    [days, period] = useState(14),
    [mobile, toggle] = useState(false),
    [notice, say] = useState(""),
    [id, pick] = useState(""),
    [plan, review] = useState(""),
    [busy, wait] = useState(false),
    [queue, setQueue] = useState("All"),
    [askQueue, setAskQueue] = useState(false),
    [active, select] = useState(""),
    [online, status] = useState(navigator.onLine);
  const [voiceActive, keepVoice] = useState(false);
  const [voiceEntry, enterVoice] = useState(false);
  useEffect(() => {
    if (voiceEntry) enterVoice(false);
  }, [voiceEntry]);
  const [saved, save] = useState<Thread>(),
    [sideThread, saveSide] = useState<Thread>(),
    [months, setMonths] = useState(12),
    [collapsed, collapse] = useState(false);
  const book = useLibrary(data, remote, library, say);
  const [trail, setTrail] = useState<View[]>([]);
  const [generation, restart] = useState(0),
    [extra, expandTools] = useState(false);

  const scopeKey = JSON.stringify([
    tenant,
    data?.user.id,
    data?.user.role,
    data?.allowed,
  ]);
  useLayoutEffect(() => {
    pendingRequest.current = null;
    keepVoice(false);
    enterVoice(false);
    setTrail([]);
    setQueue("All");
    select("");
    setAskQueue(false);
    saveSide(undefined);
    save(undefined);
  }, [scopeKey]);

  useWorkspaceMotion(id || page, data?.user.id);
  const beforeToggle = usePositionChange("main>section", collapsed, "x");
  const blank = { status: "All", city: "", channel: "", check: [] as string[] };
  const [filters, setFilters] = useState(blank),
    [channel, selectChannel] = useState("All");
  const [sort, order] = useState("Priority"),
    [limit, more] = useState(20);
  const listPosition = useRef(0);
  const ledgers = useRef<Record<string, import("./queues").LedgerState>>({});
  useLayoutEffect(() => {
    ledgers.current = {};
  }, [scopeKey]);
  useEffect(() => {
    const narrow = matchMedia("(max-width: 1000px)");
    let anchor: HTMLElement | undefined,
      offset = 0,
      frame = 0;
    let mobileLayout = narrow.matches;
    function remember() {
      if (mobileLayout !== narrow.matches || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (mobileLayout !== narrow.matches) return;
        const area = mobileLayout
          ? document.querySelector("main>section")
          : document.scrollingElement;
        anchor = undefined;
        if (
          !area ||
          area.scrollHeight - area.clientHeight - area.scrollTop < 48
        )
          return;
        const top =
          document.querySelector(".topLine")?.getBoundingClientRect().bottom ??
          0;
        for (const turn of document.querySelectorAll<HTMLElement>(
          "main>section .conversation [data-turn]",
        )) {
          const rect = turn.getBoundingClientRect();
          if (rect.bottom > top) {
            anchor = turn;
            offset = rect.top;
            break;
          }
        }
      });
    }
    function switchScroll() {
      mobileLayout = narrow.matches;
      if (!mobileLayout) toggle(false);
      const previous = anchor,
        y = offset;
      const section = document.querySelector<HTMLElement>("main>section");
      if (!section) return;
      const source = narrow.matches ? document.scrollingElement : section;
      const target = narrow.matches ? section : document.scrollingElement;
      if (!source || !target) return;
      const top = source.scrollTop;
      source.scrollTop = 0;
      window.scrollTo({ top: 0, behavior: "instant" });
      requestAnimationFrame(() => {
        target.scrollTop = top;
        if (section.querySelector(".conversation"))
          target.scrollTop = previous?.isConnected
            ? target.scrollTop + previous.getBoundingClientRect().top - y
            : target.scrollHeight;
      });
    }
    narrow.addEventListener("change", switchScroll);
    document.addEventListener("scroll", remember, true);
    return () => {
      narrow.removeEventListener("change", switchScroll);
      document.removeEventListener("scroll", remember, true);
      cancelAnimationFrame(frame);
    };
  }, []);
  useEffect(() => {
    if (!mobile) return;
    const trigger = document.activeElement as HTMLElement;
    document.querySelector<HTMLButtonElement>(".closeRail")?.focus();
    return () => {
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [mobile]);
  const restoreList = useRef(false);
  useLayoutEffect(() => {
    if (id || !restoreList.current) return;
    restoreList.current = false;
    scrollArea().scrollTo({ top: listPosition.current, behavior: "instant" });
  }, [id]);
  const pendingRequest = useRef<{ key: string; id: string } | null>(null);
  const lock = useRef(false);
  async function api(input: object) {
    if (
      "op" in input &&
      input.op === "approve" &&
      "id" in input &&
      saved?.turns.some(
        (turn) => turn.replaces === input.id && !turn.discard && !turn.proposal,
      )
    ) {
      say(
        "This proposal has a newer draft. Review the latest changes in Ask Kaya.",
      );
      return;
    }
    const write =
      "op" in input && !["read", "demo", "inspect"].includes(String(input.op));
    if (lock.current) {
      if (write)
        say("A request is in progress. Wait for it to finish and try again.");
      return;
    }
    const key = write ? JSON.stringify([scopeKey, input]) : "";
    if (write && pendingRequest.current?.key !== key)
      pendingRequest.current = { key, id: crypto.randomUUID() };
    lock.current = true;
    wait(true);
    say("");
    try {
      const body = {
        as: data?.user.id,
        requestId: write ? pendingRequest.current!.id : crypto.randomUUID(),
        ...input,
      };
      const d: State = provider
        ? await provider(body)
        : await (
            await fetch("/api", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            })
          ).json();
      if (write) pendingRequest.current = null;
      if (d.cases) {
        const visible = new Set(d.cases.map((x) => x.id));
        if (
          data &&
          (data.user.id !== d.user.id ||
            data.user.role !== d.user.role ||
            JSON.stringify(data.allowed) !== JSON.stringify(d.allowed) ||
            data.cases.some((c) => !visible.has(c.id)))
        ) {
          save(undefined);
          saveSide(undefined);
        }
        if ("op" in input && input.op === "demo") {
          save(undefined);
          saveSide(undefined);
        }
        set(d);
      }
      if (d.error) {
        if (
          d.error === "Membership inactive" &&
          !("op" in input && input.op === "demo")
        )
          set(undefined);
        throw Error(d.error);
      }
      return d;
    } catch (e) {
      if (remote && "op" in input && input.op === "read") {
        save(undefined);
        set(undefined);
      }
      say(
        write && pendingRequest.current
          ? "Status uncertain. Refresh the case before retrying the same request. " +
              (e as Error).message
          : (e as Error).message,
      );
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  useEffect(() => {
    api({ op: "read" });
    function change() {
      status(navigator.onLine);
    }
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || document.querySelector("dialog[open]")) return;
      if (e.key === "Escape") {
        const panel = document.querySelector<HTMLElement>(".drawer");
        if (panel) {
          panel
            .querySelector<HTMLButtonElement>('button[aria-label="Close"]')
            ?.click();
          return;
        }
        open("");
        toggle(false);
        say("");
        if (location.hash.startsWith("#proposal/"))
          history.replaceState({}, "", location.pathname);
      }
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        document.querySelector<HTMLInputElement>("#search")?.focus();
      }
    };
    const hash = () => {
      const [name, value] = location.hash.slice(1).split("/");
      open("");
      pick(name === "case" ? value : "");
      if (name === "proposal") {
        review(value);
        open("Review proposal");
      }
    };
    hash();
    window.addEventListener("keydown", key);
    window.addEventListener("hashchange", hash);
    window.addEventListener("offline", change);
    window.addEventListener("online", change);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("hashchange", hash);
      window.removeEventListener("offline", change);
      window.removeEventListener("online", change);
    };
  }, []);
  useEffect(() => {
    if (evidencePages) api({ op: "read" });
  }, [evidencePages]);
  useEffect(() => {
    if (!drawer) return;
    const previous = document.activeElement as HTMLElement;
    document.querySelector<HTMLButtonElement>(".drawer button")?.focus();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
      previous?.focus({ preventScroll: true });
    };
  }, [drawer]);
  useEffect(() => {
    if (!notice || !data) return;
    const timer = setTimeout(() => say(""), 5500);
    return () => clearTimeout(timer);
  }, [notice, data]);
  useEffect(() => {
    if (!data) return;
    const timer = setInterval(() => {
      if (!document.hidden && (!drawer || remote) && !busy) api({ op: "read" });
    }, 60000);
    return () => clearInterval(timer);
  }, [data, drawer, busy]);
  if (!data)
    return (
      <div className="empty" role="status">
        <b>Kaya · {tenant || "Collections"}</b>
        <p>{notice || "Loading Kaya…"}</p>
        {notice && (
          <p>
            Check your connection. If the problem continues, contact your
            workspace administrator.
          </p>
        )}
        {remote && (
          <button className="btn" onClick={signOut}>
            Sign out
          </button>
        )}
        {notice && (
          <button className="btn" onClick={() => location.reload()}>
            Retry
          </button>
        )}
      </div>
    );
  const { user, cases, users } = data;
  const primary = [home[user.role], "Cases", "Ask Kaya"];
  const identity = JSON.stringify([
    tenant,
    user.id,
    user.role,
    data.allowed,
    cases.map((c) => c.id),
  ]);
  const thread =
    saved?.identity === identity ? saved : { identity, text: "", turns: [] };
  const names = [
    ...primary,
    ...menus[user.role].filter((n) => !primary.includes(n)),
  ].filter((k) => k !== "Allocation" || data.allowed.includes("allocate"));
  const current = names.includes(page)
    ? page
    : ["manager", "executive"].includes(user.role)
      ? "Ask Kaya"
      : home[user.role];
  const agent = ["caller", "field"].includes(user.role);
  const plans = data.plans.map((p) => ({
    ...p,
    status:
      p.status === "Pending" && Date.now() - p.created >= 900000
        ? "Expired"
        : p.status,
  }));
  const c = cases.find((c) => c.id === id),
    proposal = plans.find((p) => p.id === plan);
  const pending = plans.filter((p) => p.status === "Pending").length;
  const alertCount = cases.filter(
    (c) => !c.acknowledged && alertsFor(c).length,
  ).length;
  function scrollArea() {
    return window.matchMedia("(max-width: 1000px)").matches
      ? document.querySelector<HTMLElement>("main > section")!
      : document.scrollingElement!;
  }
  function clearURL() {
    history.replaceState({}, "", location.pathname);
  }
  function start() {
    enterVoice(false);
    restart((n) => n + 1);
    book.activate("");
    save(
      current === "Ask Kaya" && thread.pin
        ? { ...thread, turns: [], text: "" }
        : undefined,
    );
    nav("Ask Kaya");
  }
  function nav(name: string, r = "", preserve = false) {
    if (name === "Allocation" && !data?.allowed.includes("allocate"))
      name = "Cases";
    if (
      name === "Ask Kaya" &&
      current !== "Ask Kaya" &&
      !voiceActive &&
      !preserve
    ) {
      const view = screenSelection();
      if (view)
        save({ identity, text: "", turns: [], chooseScope: !c, ...view });
      else if (["Cases", "Allocation"].includes(current) && thread.pin)
        save(undefined);
    }
    selectChannel("All");
    setAskQueue(false);
    const table = name === "Cases" || name === "Allocation";
    const nextFilters = { ...blank };
    if (table && channels.includes(r)) {
      nextFilters.channel = r;
      r = "";
    } else if (table && r && cases.some((c) => c.city === r)) {
      nextFilters.city = r;
      r = "";
    } else if (
      name === "Cases" &&
      ["On hold", "Broken", "Near NPA", "Due today", "Unassigned"].includes(r)
    ) {
      nextFilters.status = r;
      r = "";
    }
    setFilters(nextFilters);
    order("Priority");
    more(20);
    go(name);
    choose(r);
    search("");
    open("");
    toggle(false);
    pick("");
    say("");
    clearURL();
    scrollArea().scrollTo(0, 0);
  }
  function details(c: Loan) {
    if (!id) listPosition.current = scrollArea().scrollTop;
    pick(c.id);
    open("");
    history.pushState({}, "", "#case/" + c.id);
    scrollArea().scrollTo(0, 0);
  }
  function showPlan(pid: string) {
    review(pid);
    open("Review proposal");
    history.replaceState({}, "", "#proposal/" + pid);
    document.querySelector(".drawer")?.scrollTo(0, 0);
  }
  function dismissDrawer() {
    dismissPanel(document.querySelector<HTMLElement>(".drawer"), close);
  }
  function close() {
    open("");
    say("");
    history.replaceState(
      {},
      "",
      location.pathname + (c ? "#case/" + c.id : ""),
    );
  }
  const t: Tools = {
    remote,
    reports,
    intent,
    detectTurn,
    speech,
    data: { ...data, plans },
    trail,
    track: (screen, action, filters, rows) =>
      setTrail((old) => record(old, screen, action, filters, rows)),
    api,
    nav,
    details,
    showPlan,
    owner: (id) =>
      users.find((u) => u.id === id)?.name ||
      (id == null ? "Unassigned" : "Inactive member"),
    open,
    say,
    busy,
    preview: async (body) => {
      const d = await api({ op: "preview", ...body });
      if (d) showPlan(d.result);
    },
  };
  async function commit(op: string, reason: string) {
    const result = await api({ op, id: plan, reason });
    if (!result) return;
    close();
    t.track?.(
      current,
      op === "approve" ? "Approved" : "Rejected",
      { actions: proposal?.items.length || 0 },
      result.cases.filter((x) => proposal?.items.some((a) => a.id === x.id)),
    );
    say(result.result);
    if (
      op === "approve" &&
      current === "Calling desk" &&
      proposal?.items.some((a) => a.type === "call")
    ) {
      const next = result.cases
        .filter((c) => !c.blocked?.call && c.id !== proposal.items[0].id)
        .sort((a, b) => Number(b.score) - Number(a.score))[0];
      if (next) {
        pick("");
        clearURL();
        select(next.id);
      }
    }
  }
  const receiptWindow =
    current === "Payments" && route === "Last " + days + " days";
  const activePromises = current === "Promises" && route === "Active promises";
  const view = cases.filter(
    (c) =>
      (receiptWindow
        ? c.payments.some((p) => p.date >= day(days - 1) && p.date <= day())
        : activePromises
          ? c.promises.some((p) => !["Broken", "Kept"].includes(p.status))
          : route === "Due"
            ? scheduled(c) && c.task!.date <= day()
            : matchRoute(c, route)) &&
      [c.id, c.city, t.owner(c.owner), c.product, c.bucket, c.borrower]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase().trim()),
  );
  const filteredRows = ["Cases", "Allocation"].includes(current)
    ? caseScope(view, filters).matches
    : view;
  filteredRows.sort(caseOrder(sort));
  const focusRows = filteredRows.filter(
    (x) => !filters.check.length || filters.check.includes(x.id),
  );
  const name = (n: string) =>
    agent && n === "Cases"
      ? "My queue"
      : n === "Performance"
        ? "Exposure"
        : n === "Portfolio"
          ? "Recovery trends"
          : n === "Overview"
            ? "Portfolio snapshot"
            : n;
  const callRows = current === "Calling desk" ? callingQueue(t, queue) : [];
  const shownCall = callRows.find((x) => x.id === active) ?? callRows[0];
  const draftContext = [
    ...thread.turns,
    ...(sideThread?.identity.startsWith(identity) ? sideThread.turns : []),
  ].find((x) => x.proposal === plan);
  const pinIds = new Set(thread.pin?.ids);

  function screenSelection() {
    const list = ["Cases", "Allocation"].includes(current);
    const limited =
      list &&
      !!(
        filters.check.length ||
        filters.city ||
        filters.channel ||
        filters.status !== "All" ||
        route ||
        q.trim()
      );
    const portfolio = current === "Overview" && channel !== "All";
    const latest = trail.at(-1);
    const fromDesk =
      latest &&
      latest.screen === current &&
      [
        "Follow-ups",
        "Promises",
        "Payments",
        "Exceptions",
        "Audit explorer",
        "My activity",
        "Today’s visits",
        "Calling desk",
      ].includes(current) &&
      latest.ids.length < cases.length;
    const selection =
      current === "Calling desk" && !c
        ? queue !== "All"
          ? callRows
          : undefined
        : fromDesk && !c
          ? cases.filter((x) => latest.ids.includes(x.id))
          : c
            ? [c]
            : portfolio
              ? cases.filter((x) => x.route === channel)
              : limited
                ? focusRows
                : undefined;
    if (!selection) return;
    return {
      pin: {
        ids: selection.map((x) => x.id),
        label:
          c?.id ||
          (fromDesk ? current : "") ||
          (portfolio ? channel : "") ||
          (filters.check.length
            ? "Selected cases"
            : [
                filters.channel,
                filters.city,
                filters.status !== "All" ? filters.status : route,
                q.trim() ? "Search results" : "",
              ]
                .filter(Boolean)
                .join(" · ")),
      },
      filtered:
        list && filters.check.length
          ? { label: "Filtered view", ids: filteredRows.map((x) => x.id) }
          : undefined,
    };
  }
  function chat(side = false) {
    const rows = side
      ? c
        ? [c]
        : current === "Calling desk"
          ? askQueue
            ? callRows
            : shownCall
              ? [shownCall]
              : []
          : focusRows
      : thread.pin
        ? cases.filter((x) => pinIds.has(x.id))
        : cases;
    if (side && !rows.length)
      return <p>No cases in this queue. Change the queue filter first.</p>;
    return (
      <>
        <div
          hidden={!side || !!c || current !== "Calling desk"}
          className="pills"
        >
          <button
            className="btn"
            aria-pressed={!askQueue}
            onClick={() => setAskQueue(false)}
          >
            Current case
          </button>
          <button
            className="btn"
            aria-pressed={askQueue}
            onClick={() => setAskQueue(true)}
          >
            Queue · {callRows.length}
          </button>
        </div>
        <Conversation
          key={identity + generation}
          side={side}
          background={!side && (!!id || current !== "Ask Kaya")}
          screen={c ? "Case" : name(current)}
          view={!side && voiceActive ? screenSelection() : undefined}
          keepVoice={side ? undefined : keepVoice}
          enterVoice={!side && voiceEntry}
          openVoice={() => {
            if (side && !voiceActive) {
              const scoped =
                sideThread?.identity ===
                identity + JSON.stringify(rows.map((x) => x.id))
                  ? sideThread
                  : undefined;
              save({
                turns: scoped?.turns || [],
                text: scoped?.text || "",
                identity,
                pin: {
                  label: c?.id || name(current),
                  ids: rows.map((x) => x.id),
                },
              });
              enterVoice(true);
              restart((v) => v + 1);
            }
            nav("Ask Kaya", "", true);
          }}
          t={t}
          rows={rows}
          lender={tenant || "Deccan Finance"}
          thread={
            side
              ? sideThread?.identity ===
                identity + JSON.stringify(rows.map((x) => x.id))
                ? sideThread
                : {
                    identity: identity + JSON.stringify(rows.map((x) => x.id)),
                    text: "",
                    turns: [],
                  }
              : thread
          }
          save={(v) => {
            if (side) {
              saveSide(v);
              return;
            }
            save(v);
            if (v.turns !== thread.turns) {
              if (v.turns.length) book.store(v);
              else book.activate("");
            }
          }}
        />
      </>
    );
  }
  function render() {
    if (id)
      return c ? (
        <CasePage
          key={id}
          t={t}
          c={c}
          back={() => {
            pick("");
            clearURL();
            restoreList.current = true;
          }}
        />
      ) : (
        <article>
          Case unavailable in this workspace.{" "}
          <button className="textAction" onClick={() => nav("Cases")}>
            Back to cases
          </button>
        </article>
      );
    switch (current) {
      case "Overview":
        return (
          <Overview
            scope={channel}
            choose={selectChannel}
            t={t}
            period={months}
            set={setMonths}
          />
        );

      case "Operations":
        return <Manager t={t} />;
      case "Today’s visits":
        return <Field t={t} />;
      case "Calling desk":
        return (
          <Caller
            t={t}
            active={active}
            select={select}
            rows={callRows}
            view={queue}
            filter={(v) => {
              setQueue(v);
              select("");
              setAskQueue(false);
            }}
          />
        );
      case "Audit explorer":
      case "My activity":
        return <Explorer t={t} />;
      case "Cases":
      case "Allocation":
        return (
          <CaseTable
            clearSearch={() => nav(current)}
            sort={sort}
            order={order}
            limit={limit}
            more={more}
            filters={filters}
            setFilters={setFilters}
            key={current + route}
            t={t}
            rows={view}
            allocation={current === "Allocation"}
          />
        );
      case "Promises":
      case "Follow-ups":
      case "Payments":
      case "Exceptions":
        return (
          <Ledger
            key={current + route}
            memory={ledgers.current}
            memoryKey={scopeKey + current + route}
            since={receiptWindow ? day(days - 1) : undefined}
            activeOnly={activePromises}
            page={current}
            rows={view}
            t={t}
          />
        );
      case "Team":
        return (
          <article className="stack">
            <h2>Active assignments</h2>
            {users
              .filter((u) => ["field", "caller"].includes(u.role))
              .map((u) => (
                <button
                  key={u.id}
                  className="attention"
                  onClick={() => {
                    nav("Cases", "Owner " + u.id);
                  }}
                >
                  <span className="avatar">{initials(u.name)}</span>
                  <div>
                    <b>{u.name}</b>
                    <small>{u.alias || roles[u.role]}</small>
                  </div>
                  <b>{cases.filter((c) => c.owner === u.id).length} cases</b>
                  <ChevronRight />
                </button>
              ))}
          </article>
        );
      case "People & roles":
        return <Team t={t} />;
      case "Approvals":
        return (
          <article className="flush">
            <div className="pad">
              <h2>
                {pending} pending {pending === 1 ? "decision" : "decisions"}
              </h2>
            </div>
            {!plans.length && (
              <div className="empty">
                No pending requests from you or awaiting your review.
                <button
                  className="textAction"
                  onClick={() => nav(agent ? "My activity" : "Audit explorer")}
                >
                  View decision history
                </button>
              </div>
            )}
            {plans.map((p) => (
              <button
                key={p.id}
                className="eventline"
                onClick={() => showPlan(p.id)}
              >
                <span className="tile">
                  <GitBranch />
                </span>
                <div>
                  <b>
                    {labels[p.items[0]?.type] || "Proposal"} · {p.items.length}{" "}
                    {p.items.length === 1 ? "action" : "actions"}
                  </b>
                  <small>
                    {stamp(p.created)} IST · {p.source || "Workspace"}
                  </small>
                </div>
                <span
                  className={
                    "tag " + (p.status === "Pending" ? "Field" : "Digital")
                  }
                >
                  {p.status}
                </span>
                <ChevronRight />
              </button>
            ))}
          </article>
        );
      default:
        return (
          <>
            {remote && !cases.length ? (
              <article className="empty">
                <Layers />
                <h1>No cases in this workspace</h1>
                <p>
                  {t.data.allowed.includes("import")
                    ? "Import a loan file to start reviewing cases."
                    : "Cases will appear here when they’re assigned."}
                </p>
              </article>
            ) : remote && current !== "Portfolio" ? (
              <>
                {current === "Overview" && <h1>Overview</h1>}
                <div className="metrics live">
                  {["All", "Near NPA", "On hold", "Review"].map((k) => (
                    <button key={k} onClick={() => nav("Cases", k)}>
                      {k === "All" ? "Accessible cases" : k}
                      <strong>
                        {cases.filter((c) => matchRoute(c, k)).length}
                      </strong>
                    </button>
                  ))}
                </div>
                {current === "Performance" && <Insights t={t} />}
              </>
            ) : (
              <>
                {current === "Portfolio" && (
                  <Dashboard
                    cases={cases}
                    days={days}
                    filter={(r) =>
                      ["Payments", "Promises"].includes(r)
                        ? nav(
                            r,
                            r === "Payments"
                              ? "Last " + days + " days"
                              : "Active promises",
                          )
                        : nav("Cases", r)
                    }
                  />
                )}
                {current === "Performance" ? (
                  <Insights t={t} />
                ) : (
                  <button className="btn" onClick={() => nav("Performance")}>
                    Explore exposure by city, route or product
                  </button>
                )}
              </>
            )}
          </>
        );
    }
  }
  return (
    <div
      className={
        "shell" +
        (drawer === "Kaya AI" ? " consult" : "") +
        (collapsed ? " compactRail" : "") +
        (!id && current === "Ask Kaya" ? " chatting" : "")
      }
    >
      <Observe
        t={t}
        screen={c ? "Case" : current}
        rows={
          c
            ? [c]
            : current === "Overview" && channel !== "All"
              ? cases.filter((x) => x.route === channel)
              : focusRows
        }
        filters={{
          route,
          city: filters.city,
          status: filters.status,
          channel: filters.channel || channel,
          sort,
          selected: filters.check.length,
          limit,
          search: !!q,
          period:
            current === "Portfolio"
              ? days
              : current === "Overview"
                ? months
                : 0,
          drawer,
        }}
      />
      {mobile && <div className="shade" onClick={() => toggle(false)} />}
      <nav
        aria-label="Workspace tools"
        inert={!!drawer}
        className={"rail " + (mobile ? "active" : "")}
      >
        <div className="railHead">
          <strong>Kaya</strong>{" "}
          <button
            title={collapsed ? "Show tool names" : "Collapse tools"}
            className="railToggle"
            aria-label="Toggle sidebar"
            aria-expanded={!collapsed}
            onClick={() => {
              beforeToggle();
              collapse(!collapsed);
            }}
          >
            {collapsed ? <PanelLeft /> : <PanelLeftClose />}
          </button>
          <button
            className="closeRail"
            aria-label="Close navigation"
            onClick={() => toggle(false)}
          >
            <X />
          </button>
        </div>
        <button
          className="createChat"
          title="New conversation"
          aria-label="New conversation"
          onClick={start}
        >
          <SquarePen />
          <span>New conversation</span>
        </button>
        <small className="groupLabel">Workspace</small>
        {names
          .filter((n) => n !== "Ask Kaya")
          .map((n, i) => {
            const secondary = [
              "Payments",
              "Audit explorer",
              "Exceptions",
            ].includes(n);
            if (secondary && !extra && current !== n) return null;
            const I = icons[n];
            return (
              <button
                key={n}
                title={name(n)}
                aria-label={name(n)}
                aria-current={current === n ? "page" : undefined}
                className={(current === n ? "selected " : "") + "workLink"}
                onClick={() => nav(n)}
              >
                <I />
                <span>{name(n)}</span>
                {n === "Approvals" && pending > 0 && <b>{pending}</b>}
              </button>
            );
          })}
        {names.some((n) =>
          ["Payments", "Audit explorer", "Exceptions"].includes(n),
        ) && (
          <button
            onClick={() => expandTools(!extra)}
            aria-label="More tools"
            title="More tools"
            aria-expanded={extra}
          >
            <Ellipsis />
            <span>More tools</span>
            <b aria-hidden="true">{extra ? "−" : "+"}</b>
          </button>
        )}
        <HistoryList
          key={scopeKey}
          book={book}
          reset={start}
          trail={trail}
          clear={() => setTrail([])}
          resume={(entry) => {
            enterVoice(false);
            restart((n) => n + 1);
            nav("Ask Kaya");
            save(book.load(entry, identity));
          }}
        />
      </nav>
      <main inert={!!drawer || mobile}>
        <header className="topLine">
          <button
            className="mobile"
            aria-label="Open navigation"
            onClick={() => toggle(true)}
          >
            <Menu />
          </button>
          <button
            className="wordmark"
            aria-label="Kaya home"
            onClick={() => nav(home[user.role])}
          >
            <KayaMark />
            <span>Kaya</span>
          </button>
          <div className="lenderTitle">
            {tenant || "Deccan Finance"}
            {!remote && <small>Demo</small>}
          </div>
          <InkTabs
            labels={primary.slice(0, 2).map(name)}
            selected={primary.indexOf(current)}
            choose={(i) => nav(primary[i])}
          />
          <label className="search">
            <Search />
            <input
              id="search"
              placeholder={
                current === "Allocation"
                  ? "Search allocation…"
                  : "Search cases…"
              }
              aria-label="Search cases"
              value={q}
              onChange={(e) => {
                if (current === "Allocation" && !id) {
                  search(e.target.value);
                  more(20);
                  return;
                }
                if (current !== "Cases" || id) nav("Cases");
                else setFilters((old) => ({ ...old, check: [] }));
                more(20);
                search(e.target.value);
              }}
            />
            <kbd>⌘ K</kbd>
          </label>
          <button
            className="bell"
            aria-label="Alerts"
            onClick={() => open("Alerts")}
          >
            <Bell />
            {!!alertCount && <i />}
          </button>
          {(id ||
            current === "Cases" ||
            current === "Allocation" ||
            current === "Calling desk" ||
            current === "Today’s visits") && (
            <button
              className="quickAsk"
              disabled={!id && current === "Calling desk" && !callRows.length}
              title={id ? "Ask about this case" : "Ask about this view"}
              aria-label={id ? "Ask about this case" : "Ask about this view"}
              onClick={() =>
                id || current === "Calling desk"
                  ? open("Kaya AI")
                  : nav("Ask Kaya")
              }
            >
              <MessageSquare />
            </button>
          )}
          {remote ? (
            <div className="account">
              {demo ? (
                <Picker
                  aria-label="Demo role"
                  disabled={busy}
                  value={demo.profile ?? "self"}
                  onChange={(e) =>
                    demo.change(
                      e.target.value === "self" ? null : Number(e.target.value),
                    )
                  }
                  display={
                    <>
                      <span className="avatar">{initials(user.name)}</span>
                      <div>
                        {user.name}
                        <small>Demo · {roles[user.role]}</small>
                      </div>
                    </>
                  }
                >
                  <option value="self">Executive · My view</option>
                  {demo.profiles.map((p) => (
                    <option key={p.staff} value={p.staff}>
                      {roles[p.role_name]} · {p.label}
                    </option>
                  ))}
                </Picker>
              ) : (
                <div>
                  {user.name}
                  <small>{roles[user.role]}</small>
                </div>
              )}
              <button className="btn" onClick={signOut}>
                Sign out
              </button>
            </div>
          ) : (
            <>
              <Picker
                display={
                  <>
                    <span className="avatar">{initials(user.name)}</span>
                    <div>
                      {user.name}
                      <small>{user.alias || roles[user.role]}</small>
                    </div>
                  </>
                }
                aria-label="Demo identity"
                value={user.id}
                disabled={busy}
                onChange={async (e) => {
                  const d = await api({ op: "demo", user: +e.target.value });
                  if (d) {
                    select("");
                    nav(
                      ["manager", "executive"].includes(d.user.role)
                        ? "Ask Kaya"
                        : home[d.user.role],
                    );
                  }
                }}
              >
                {identities.map((s, i) => (
                  <option key={i} value={i}>
                    {s}
                  </option>
                ))}
              </Picker>
            </>
          )}
        </header>
        <section key={user.id}>
          <div className="compactContext">
            {tenant || "Deccan Finance"}
            {!remote && " · Demo"}
          </div>
          {pager}
          {!online && (
            <p className="warning" role="alert">
              Offline. Changes require a connection. Keep this tab open to
              retain unsaved entries.
            </p>
          )}
          {!id && !["Overview", "Ask Kaya"].includes(current) && (
            <div
              className={
                "row heading" +
                (current === "Operations" ? " operationHeading" : "")
              }
            >
              <div>
                <Title>
                  {current === "Operations"
                    ? "Operations"
                    : current === "Portfolio"
                      ? "Recovery trends"
                      : name(current)}
                </Title>
              </div>
              <div className="pills">
                {current === "Operations" && (
                  <button className="btn" onClick={() => nav("Overview")}>
                    View portfolio snapshot
                  </button>
                )}
                {current === "Portfolio" && (
                  <Picker
                    aria-label="Recovery period"
                    value={days}
                    onChange={(e) => period(+e.target.value)}
                  >
                    {[7, 14, 30].map((d) => (
                      <option key={d} value={d}>
                        Last {d} days
                      </option>
                    ))}
                  </Picker>
                )}
                {data.allowed.includes("import") &&
                  ["Cases", "Operations", "Allocation"].includes(current) && (
                    <button
                      className="btn"
                      onClick={() => open("Import cases")}
                    >
                      <Upload />
                      Import CSV
                    </button>
                  )}
                {current === "Operations" &&
                  data.allowed.includes("allocate") && (
                    <button
                      className="primary"
                      onClick={() => nav("Allocation")}
                    >
                      <GitBranch />
                      Plan allocation
                    </button>
                  )}
              </div>
            </div>
          )}
          {route && !id && (
            <button
              className="btn mb-4"
              onClick={() => {
                choose("");
                setFilters((old) => ({ ...old, check: [] }));
                more(20);
              }}
            >
              {route.startsWith("Owner ")
                ? t.owner(Number(route.slice(6)))
                : route}
              <X />
            </button>
          )}
          {(current === "Ask Kaya" || voiceActive) && (
            <div hidden={!!id || current !== "Ask Kaya"}>{chat()}</div>
          )}
          {(id || current !== "Ask Kaya") && render()}
        </section>
        <div id="voiceShelf" />
        {(id || current !== "Ask Kaya") && (
          <div className="phoneTabs">
            {primary.map((n) => {
              const Icon = icons[n];
              return (
                <button
                  key={n}
                  aria-current={n === current ? "page" : undefined}
                  onClick={() => nav(n)}
                >
                  <Icon />
                  {n === "Today’s visits"
                    ? "Visits"
                    : n === "Calling desk"
                      ? "Calls"
                      : name(n)}
                </button>
              );
            })}
            <button
              aria-current={!primary.includes(current) ? "page" : undefined}
              aria-expanded={mobile}
              onClick={() => toggle(true)}
            >
              <Menu />
              More
            </button>
          </div>
        )}
      </main>
      {drawer && (
        <div key={drawer} className="shade" onClick={dismissDrawer}>
          <div
            className="drawer"
            role="dialog"
            aria-label={drawer}
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="row">
              <h2>{drawer}</h2>
              <button aria-label="Close" onClick={dismissDrawer}>
                <X />
              </button>
            </div>
            {drawer === "Alerts" && <Alerts t={t} />}
            {drawer === "Kaya AI" && chat(true)}
            {drawer === "Import cases" && <Import t={t} />}
            {drawer === "Review proposal" &&
              (proposal ? (
                <Review
                  context={draftContext}
                  key={proposal.id}
                  t={t}
                  p={proposal}
                  finish={commit}
                />
              ) : (
                <p>Proposal unavailable in this workspace.</p>
              ))}
          </div>
        </div>
      )}
      {notice && (
        <button
          key={notice}
          className="toast"
          aria-live="polite"
          onClick={() => say("")}
        >
          {notice}
          <X />
        </button>
      )}
    </div>
  );
}

function Observe({
  t,
  screen,
  rows,
  filters,
}: {
  t: Tools;
  screen: string;
  rows: Loan[];
  filters: View["filters"];
}) {
  const previous = useRef<
    { screen: string; filters: View["filters"] } | undefined
  >(undefined);
  const key = JSON.stringify([screen, filters, rows.map((c) => c.id)]);
  useEffect(() => {
    const last = previous.current;
    const field = Object.keys(filters).find(
      (k) => last?.filters[k] !== filters[k],
    );
    const action =
      screen !== last?.screen
        ? "Opened"
        : field === "sort"
          ? "Sorted"
          : field === "selected"
            ? "Selected"
            : field === "drawer"
              ? "Panel"
              : "Filtered";
    const log = () => {
      t.track?.(screen, action, filters, rows);
      previous.current = { screen, filters };
    };
    if (filters.search) {
      const timer = setTimeout(log, 400);
      return () => clearTimeout(timer);
    }
    log();
  }, [key]);
  return null;
}
