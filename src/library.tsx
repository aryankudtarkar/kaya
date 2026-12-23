import {
  autoUpdate,
  flip,
  offset,
  shift,
  useFloating,
  useDismiss,
  useClick,
  useInteractions,
  FloatingFocusManager,
  FloatingPortal,
} from "@floating-ui/react";
import { clickedBackdrop } from "./motion";
import { createPortal } from "react-dom";
import { useEffect, useState, useRef, type ReactNode } from "react";
import {
  Search,
  Pin,
  Archive,
  Trash2,
  Pencil,
  Ellipsis,
  History,
} from "lucide-react";
import { privateLookup } from "./questions";
import { createPacker, unpack } from "./selections";
import type { Thread } from "./conversation";
import type { State } from "./domain";
import type { View } from "./context";
export type Library = (
  op: "list" | "save" | "delete",
  id?: string,
  payload?: object,
) => Promise<any>;
type Stored = {
  id: string;
  title: string;
  archived?: boolean;
  pinned?: boolean;
  at: number;
  pin?: Thread["pin"];
  turns: Omit<Thread["turns"][number], "snapshot">[];
  versions: Record<string, number>;
};
function safeTurn(t: Stored["turns"][number]) {
  return (
    !privateLookup(t.prompt) &&
    !privateLookup(t.request || "") &&
    !privateLookup(t.pending || "")
  );
}
export function useLibrary(
  data: State | undefined,
  remote: boolean,
  service: Library | undefined,
  warn: (s: string) => void,
) {
  const scope = JSON.stringify([data?.user.id, data?.user.role, data?.allowed]);
  const [entries, set] = useState<Stored[]>([]),
    [active, activate] = useState(""),
    [owner, own] = useState("");
  const [pack] = useState(createPacker);
  const queue = useRef(Promise.resolve());
  const pending = useRef(new Map<string, Stored>());
  const prior = useRef<{ source: Thread["turns"]; entry: Stored } | null>(null);
  const key = (remote ? "kaya.chats." : "kaya.demo.v4.chats.") + scope;
  const allowed = new Set(data?.cases.map((c) => c.id));
  const visible =
    scope === owner
      ? entries.filter((e) =>
          Object.keys(e.versions).every((id) => allowed.has(id)),
        )
      : [];
  useEffect(() => {
    let live = true;
    prior.current = null;
    activate("");
    set([]);
    own(scope);
    if (!data) return;
    (async () => {
      try {
        const records = remote
          ? await service!("list")
          : JSON.parse(localStorage.getItem(key) || "[]");
        if (live && Array.isArray(records)) {
          const loaded = records
            .filter((r) => r?.versions && Array.isArray(r.turns))
            .map(unpack)
            .map((entry: Stored) => ({
              ...entry,
              title: privateLookup(entry.title)
                ? "Private conversation"
                : entry.title,
              turns: entry.turns.filter(safeTurn),
            }))
            .filter((entry: Stored) => entry.turns.length);
          set((old) => [
            ...old,
            ...loaded.filter((r) => !old.some((o) => o.id === r.id)),
          ]);
        }
      } catch {
        if (live)
          warn(
            "Conversation history unavailable. Check your connection and database setup.",
          );
      }
    })();
    return () => {
      live = false;
    };
  }, [scope]);
  function put(item: Stored, remove = false) {
    if (privateLookup(item.title))
      item = { ...item, title: "Private conversation" };
    const job = key + item.id;
    pending.current.set(job, item);
    const update = (old: Stored[], entry = item) => [
      ...(remove ? [] : [entry]),
      ...old.filter((e) => e.id !== item.id),
    ];
    set(update);
    queue.current = queue.current
      .then(async () => {
        if (pending.current.get(job) !== item) return;
        pending.current.delete(job);
        if (remote)
          await service!(
            remove ? "delete" : "save",
            item.id,
            remove ? undefined : pack(item),
          );
        else
          localStorage.setItem(
            key,
            JSON.stringify(
              update(
                JSON.parse(localStorage.getItem(key) || "[]"),
                remove ? item : pack(item),
              ),
            ),
          );
      })
      .catch(() =>
        warn(
          "Could not sync conversation history. Changes remain in this window.",
        ),
      );
  }
  function store(thread: Thread) {
    const source = thread.turns.filter(safeTurn);
    if (!source.length || source.at(-1) !== thread.turns.at(-1)) return;
    const id = source[0].key;
    const existing = visible.find((e) => e.id === id);
    const prev = prior.current;
    // Immutable turns keep their original baseline. Only later changes need overrides.
    const reuse =
      prev &&
      prev.entry.id === id &&
      prev.entry.pin === thread.pin &&
      prev.source.length <= source.length &&
      prev.source.every(
        (t, i) =>
          source[i] === t ||
          (i === source.length - 1 && source[i].snapshot === t.snapshot),
      )
        ? prev
        : null;
    const versions: Record<string, number> = reuse
      ? { ...reuse.entry.versions }
      : Object.create(null);
    if (!reuse && thread.pin) {
      const pins = new Set(thread.pin.ids);
      for (const c of data?.cases || [])
        if (pins.has(c.id)) versions[c.id] = c.version;
    }
    const turns: Stored["turns"] = [];
    for (const [index, t] of source.entries()) {
      const cached = reuse?.entry.turns[index];
      if (cached && reuse?.source[index] === t) {
        turns.push(cached);
        continue;
      }
      const { snapshot, ...turn } = t;
      const versionOverrides: Record<string, number> = Object.create(null);
      if (!cached) {
        for (const c of snapshot) {
          if (!allowed.has(c.id)) return;
          if (!Object.hasOwn(versions, c.id)) versions[c.id] = c.version;
          else if (versions[c.id] !== c.version)
            versionOverrides[c.id] = c.version;
        }
      }
      turns.push({
        ...turn,
        versionOverrides: cached?.versionOverrides ?? versionOverrides,
      });
    }
    if (!Object.keys(versions).every((id) => allowed.has(id))) return;
    const entry = {
      ...existing,
      id,
      versions,
      title: existing?.title || source[0].prompt.slice(0, 64),
      at: Date.now(),
      turns,
      pin: thread.pin,
    };
    prior.current = { source, entry };
    activate(id);
    put(entry);
  }
  function load(e: Stored, identity: string): Thread {
    activate(e.id);
    const loans = new Map(data?.cases.map((c) => [c.id, c]));
    return {
      identity,
      pin: e.pin,
      text: "",
      turns: e.turns.map((turn) => ({
        ...turn,
        snapshot: turn.scope.map((id) => ({
          ...loans.get(id)!,
          version: turn.versionOverrides?.[id] ?? e.versions[id],
        })),
        restored: true,
        items: turn.items,
        guided: undefined,
      })),
    };
  }
  return { entries: visible, active, activate, put, store, load };
}
export function HistoryList({
  book,
  resume,
  trail,
  clear,
  reset,
}: {
  book: ReturnType<typeof useLibrary>;
  resume: (e: Stored) => void;
  trail: View[];
  clear: () => void;
  reset: () => void;
}) {
  const [q, search] = useState(""),
    [archived, archive] = useState(false),
    [show, inspect] = useState(false),
    [confirmClear, setConfirmClear] = useState(false);
  const [action, setAction] = useState<{ id: string; remove: boolean }>();
  const entry = book.entries.find((e) => e.id === action?.id);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (entry && action && !dialog.current?.open) dialog.current?.showModal();
  }, [action, entry]);
  const list = book.entries
    .filter(
      (e) =>
        !!e.archived === archived &&
        [e.title, ...e.turns.map((t) => t.prompt)]
          .join(" ")
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    )
    .sort((a, b) => b.at - a.at);
  return (
    <div className="library">
      {action &&
        entry &&
        createPortal(
          <dialog
            ref={dialog}
            className="chatDialog"
            aria-labelledby="chatHeading"
            onClose={() => setAction(undefined)}
            onClick={(e) => {
              if (clickedBackdrop(e)) dialog.current?.close();
            }}
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (action.remove) {
                  book.put(entry, true);
                  if (book.active === entry.id) reset();
                } else {
                  const title = String(
                    new FormData(e.currentTarget).get("title") || "",
                  ).trim();
                  if (!title) return;
                  book.put({ ...entry, title });
                }
                dialog.current?.close();
              }}
            >
              <h2 id="chatHeading">
                {action.remove ? "Delete conversation?" : "Rename conversation"}
              </h2>
              {action.remove ? (
                <p>
                  “{entry.title}” will be deleted. Recorded case decisions stay
                  in the audit trail.
                </p>
              ) : (
                <label>
                  Conversation title
                  <input
                    name="title"
                    required
                    maxLength={90}
                    pattern=".*\S.*"
                    defaultValue={entry.title}
                    onFocus={(e) => e.currentTarget.select()}
                  />
                </label>
              )}
              <div>
                <button
                  className="btn"
                  type="button"
                  onClick={() => dialog.current?.close()}
                >
                  Cancel
                </button>
                <button className="primary" data-remove={action.remove}>
                  {action.remove ? "Delete" : "Save"}
                </button>
              </div>
            </form>
          </dialog>,
          document.body,
        )}

      <label>
        <Search />
        <input
          type="search"
          aria-label="Search conversations"
          placeholder="Search conversations"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      {[true, false].map((pin) => {
        const rows = list.filter((e) => !!e.pinned === pin);
        return (
          rows.length > 0 && (
            <div key={String(pin)}>
              <small>{pin ? "Pinned" : archived ? "Archived" : "Recent"}</small>
              {rows.map((e) => (
                <div key={e.id}>
                  <div
                    className={
                      "chatRow " + (book.active === e.id ? "chosen" : "")
                    }
                  >
                    <button
                      title={e.title}
                      aria-current={book.active === e.id ? "true" : undefined}
                      onClick={() => resume(e)}
                    >
                      {e.title}
                    </button>
                    <ChatActions title={e.title}>
                      <button
                        onClick={() => {
                          book.put({ ...e, pinned: !pin });
                        }}
                      >
                        <Pin />
                        {pin ? "Unpin" : "Pin"}
                      </button>
                      <button
                        onClick={() => setAction({ id: e.id, remove: false })}
                      >
                        <Pencil />
                        Rename
                      </button>
                      <button
                        onClick={() => {
                          book.put({ ...e, archived: !archived });
                        }}
                      >
                        <Archive />
                        {archived ? "Restore" : "Archive"}
                      </button>
                      <button
                        onClick={() => setAction({ id: e.id, remove: true })}
                      >
                        <Trash2 />
                        Delete
                      </button>
                    </ChatActions>
                  </div>
                </div>
              ))}
            </div>
          )
        );
      })}
      {!list.length && (
        <p>
          {q
            ? "No matching conversations"
            : archived
              ? "Nothing archived"
              : "Your conversations will appear here."}
        </p>
      )}
      <button onClick={() => archive(!archived)}>
        <Archive />
        {archived ? "Back to recent" : "Archived chats"}
      </button>
      <button
        aria-expanded={show}
        onClick={() => {
          inspect(!show);
          setConfirmClear(false);
        }}
      >
        <History />
        Recent activity · {trail.length}
      </button>
      {show && (
        <>
          {!trail.length && <p>No recent activity</p>}
          {trail
            .slice()
            .reverse()
            .map((v) => (
              <details className="trailEvent" key={v.at}>
                <summary>
                  <span>
                    <b>{v.screen}</b>
                    <small>
                      {v.action} · {v.ids.length}{" "}
                      {v.ids.length === 1 ? "case" : "cases"}
                    </small>
                  </span>
                </summary>
                <p>Source · {v.tool.replaceAll("_", " ")}</p>
                <small>
                  {Object.entries(v.filters)
                    .filter(([, v]) => v !== "" && v !== false)
                    .map(([k, v]) => k + " " + v)
                    .join(" · ")}
                </small>
              </details>
            ))}
          {!!trail.length && (
            <details
              className="trailOptions"
              onToggle={(e) => {
                if (!e.currentTarget.open) setConfirmClear(false);
              }}
            >
              <summary>Activity options</summary>
              {confirmClear ? (
                <>
                  <p>
                    Clear this session’s activity? Saved chats and audit records
                    stay intact.
                  </p>
                  <button
                    onClick={() => {
                      clear();
                      setConfirmClear(false);
                    }}
                  >
                    Confirm clearing
                  </button>
                  <button onClick={() => setConfirmClear(false)}>Cancel</button>
                </>
              ) : (
                <button onClick={() => setConfirmClear(true)}>
                  Clear activity
                </button>
              )}
            </details>
          )}
        </>
      )}
    </div>
  );
}

function ChatActions({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const { refs, context, floatingStyles } = useFloating({
    open,
    onOpenChange: setOpen,
    placement: "bottom-end",
    middleware: [offset(6), flip(), shift({ padding: 10 })],
    whileElementsMounted: autoUpdate,
  });
  const { getReferenceProps, getFloatingProps } = useInteractions([
    useClick(context),
    useDismiss(context, { ancestorScroll: true }),
  ]);
  return (
    <>
      <button
        className="chatMenuTrigger"
        ref={refs.setReference}
        aria-label={"Manage " + title}
        aria-expanded={open}
        {...getReferenceProps()}
      >
        <Ellipsis />
      </button>
      {open && (
        <FloatingPortal>
          <FloatingFocusManager context={context} modal={false}>
            <div
              ref={refs.setFloating}
              style={floatingStyles}
              className="chatControls"
              role="group"
              aria-label="Conversation actions"
              {...getFloatingProps({ onClick: () => setOpen(false) })}
            >
              {children}
            </div>
          </FloatingFocusManager>
        </FloatingPortal>
      )}
    </>
  );
}
