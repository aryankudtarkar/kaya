import { Picker } from "@/components/ui/Picker";
import { App } from "./app";
import { State, Loan, Plan, User, EventRow } from "./domain";
import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { createClient, type Session } from "@supabase/supabase-js";
import { ShieldCheck, ArrowRight, LogOut, Eye, EyeOff } from "lucide-react";
import config from "./project.json";
import "@fontsource-variable/inter";

// Browser-safe publishable key only. Identity and access decisions are made in Supabase.
const callback = new URLSearchParams(location.hash.slice(1));
const setup = ["invite", "recovery"].includes(callback.get("type") || "");
const invalid =
  callback.has("error") || new URLSearchParams(location.search).has("error");
if (
  invalid ||
  (!setup &&
    location.hash &&
    !/^#(case|proposal)\/[a-z0-9_-]+$/i.test(location.hash))
)
  history.replaceState({}, "", location.pathname);
const client = createClient(config.url, config.publishableKey, {
  auth: { persistSession: false, detectSessionInUrl: setup && !invalid },
});
type Membership = {
  role_name: string;
  lender_id: string;
  lenders: { name: string; synthetic: boolean };
};
type HostedData = {
  revision: string;
  epoch: string;
  audience: string;
  delta: boolean;
  schedulerWarning: boolean;
  allowed?: string[];
  portfolio?: State["portfolio"];
  users: User[];
  user: User;
  plans: Plan[];
  logs: EventRow[];
  total: number;
  cases: (Loan & { npa: boolean })[];
};
function adapt(c: HostedData["cases"][number], events: Loan["events"]): Loan {
  if (c.promises.some((p) => !p.grace || !p.status))
    throw Error("Promise status unavailable. Refresh the workspace.");
  return {
    ...c,
    events,
    score: c.score ?? null,
    missing: c.missing ?? ["delays", "cibil", "ratio", "broken", "months"],
    route: c.route ?? "Review",
    bucket:
      c.npa || Number(c.dpd) > 90
        ? "NPA"
        : c.dpd === null
          ? "Unknown"
          : c.dpd > 60
            ? "SMA-2"
            : c.dpd > 30
              ? "SMA-1"
              : "SMA-0",
    payments: c.payments ?? [],

    blocked: c.blocked ?? {
      call: "Borrower contact is disabled",
      link: "Borrower contact is disabled",
    },
  };
}
function Queue({ session }: { session: Session }) {
  const preference = "kaya.lender." + session.user.id;
  const [profile, setProfile] = useState<number | null>(null);
  const [profiles, setProfiles] = useState<
    { staff: number; label: string; role_name: string }[]
  >([]);
  const [members, setMembers] = useState<Membership[]>([]),
    [tenant, choose] = useState(""),
    [count, update] = useState(0),
    [error, fail] = useState("");
  async function logout() {
    await client.auth.signOut({ scope: "local" });
    location.replace(location.pathname);
  }
  useEffect(() => {
    let active = true;
    client
      .from("memberships")
      .select("role_name,lender_id,lenders(name,synthetic)")
      .eq("user_id", session.user.id)
      .eq("active", true)
      .returns<Membership[]>()
      .then(({ data, error }) => {
        if (!active) return;
        if (error || !data?.length) {
          fail(
            "No active membership available. Contact your lender administrator.",
          );
          return;
        }
        setMembers(data);
        let saved: string | null = null;
        try {
          saved = localStorage.getItem(preference);
        } catch {}
        choose(
          (
            data.find((m) => m.lender_id === saved) ??
            data.find((m) => !m.lenders.synthetic) ??
            data[0]
          ).lender_id,
        );
      });
    return () => {
      active = false;
    };
  }, [session.user.id]);
  const synthetic =
    members.find((m) => m.lender_id === tenant)?.lenders.synthetic === true;
  const scope = tenant + ":" + (profile ?? "self");
  useEffect(() => {
    let active = true;
    if (synthetic && hosted)
      client.rpc("kaya_demo_profiles", { tenant }).then(({ data, error }) => {
        if (active && !error && data) setProfiles(data);
      });
    return () => {
      active = false;
    };
  }, [tenant, synthetic]);
  async function edge(path: string, fields: object) {
    const response = await fetch("/api/" + path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + session.access_token,
      },
      body: JSON.stringify({ ...fields, tenant, profile }),
    });
    const value = await response.json();
    if (path === "intent" && response.status === 409 && value.reason === "client_update")
      return { intent: "unavailable", reason: "client_update", model: "local" };
    if (!response.ok) throw Error(value.error || "Request failed");
    return value;
  }
  const hosted = location.protocol === "https:";
  const [portfolio, stats] = useState<State["portfolio"]>();
  const [pages, extend] = useState(0);
  const [hasMore, more] = useState(false);
  const cache = useRef<HostedData | null>(null);
  const [missed, warn] = useState(false);
  const current = useRef(scope);
  current.current = scope;
  async function sync(fields: {
    refs?: string[];
    known?: string;
    prior_scope?: string;
    after_id?: number;
  }) {
    if (hosted) return edge("sync", fields);
    const { data, error } = await client.rpc("kaya_sync", {
      tenant,
      ...fields,
    });
    if (error || !data)
      throw Error("Workspace unavailable. Check your access and refresh.");
    return data;
  }
  async function refresh() {
    const previous = cache.current;
    for (let attempt = 0; attempt < 2; attempt++) {
      const head = await sync({
        known: previous?.revision,
        prior_scope: previous?.audience,
        after_id: previous?.logs[0]?.seq,
      });
      if (head.unchanged && previous) return previous;
      const { manifest, ...meta } = head as HostedData & {
        manifest: [string, number][];
      };
      if (meta.delta && previous)
        meta.logs = meta.logs.concat(previous.logs).slice(0, 2000);
      const index = new Map(
        (previous?.epoch === meta.epoch ? previous.cases : []).map((c) => [
          c.id,
          c,
        ]),
      );
      const changed = manifest
        .filter(([id, v]) => index.get(id)?.version !== v)
        .map(([id]) => id);
      for (let i = 0; i < changed.length; i += 1000) {
        const pages = [];
        for (let j = i; j < Math.min(i + 1000, changed.length); j += 250)
          pages.push(sync({ refs: changed.slice(j, j + 250) }));
        for (const c of (await Promise.all(pages)).flat()) index.set(c.id, c);
      }
      if (changed.length && !(await sync({ known: meta.revision })).unchanged)
        continue;
      const cases = manifest.map(([id, v]) => {
        const c = index.get(id);
        if (!c || c.version !== v)
          throw Error("Incomplete snapshot. Refresh before continuing.");
        return c;
      });
      if (cases.length === meta.total) return { ...meta, cases };
    }
    throw Error("Portfolio changed during refresh. Please retry.");
  }
  async function provider(request: Record<string, unknown>): Promise<State> {
    const op = request.op;
    let result = "";
    if (["revoke", "invite", "restore", "correct"].includes(String(op))) {
      if (hosted) result = await edge("admin", { request });
      else {
        const response = await client.rpc("kaya_admin", { tenant, request });
        if (response.error) throw Error(response.error.message);
        result = response.data;
      }
    } else if (op === "roles") {
      const r = hosted
        ? await edge("roles", { request })
        : (await client.rpc("kaya_restrict", { tenant, request })).data;
      if (!r) throw Error("Role changes refused.");
      result = r;
    } else if (op === "inspect" || op === "import") {
      const { parse } = await import("csv-parse/browser/esm/sync");
      const records = parse(String(request.csv), {
        trim: true,
        skip_empty_lines: true,
        bom: true,
      });
      if (records.length > 10001) throw Error("Use up to 10,000 rows per file");
      if (
        records[0]?.length === 10 &&
        String(records[0][9]).toLowerCase() !== "product"
      )
        throw Error("The optional tenth CSV column must be product.");
      const body = {
        op,
        rows: records.slice(1),
        reviewed: request.reviewed,
        requestId: request.requestId,
      };
      const r = hosted
        ? await edge("intake", { request: body })
        : (await client.rpc("kaya_file", { tenant, request: body })).data;
      if (!r) throw Error("Validate the current file again");
      result =
        op === "inspect" ? JSON.stringify(r) : r.rows + " cases imported";
    } else if (op !== "read") {
      if (
        !["preview", "reject", "approve"].includes(String(op)) ||
        request.auto
      )
        throw Error("This action is unavailable.");
      const { data, error } = hosted
        ? { data: await edge("decision", { request }), error: null }
        : await client.rpc("kaya_decide", { tenant, request });
      if (error) throw Error(error.message);
      result =
        op === "preview"
          ? String(data)
          : op === "approve"
            ? "Approved and saved"
            : "Proposal rejected";
    }
    const snapshot = await refresh().catch((error) => {
      if (current.current === scope) {
        cache.current = null;
        stats(undefined);
        update(0);
        warn(false);
        more(false);
      }
      throw error;
    });
    if (current.current !== scope) throw Error("Lender changed");
    cache.current = snapshot;
    warn(snapshot.schedulerWarning);
    const d = { ...snapshot, logs: snapshot.logs.slice() };
    update(d.total);
    stats(d.portfolio);
    let next = d.logs.length === 2000;
    for (let i = 0; i < pages && next; i++) {
      const before_id = d.logs.at(-1)?.seq;
      const rows = hosted
        ? await edge("history", { before_id })
        : (await client.rpc("kaya_history", { tenant, before_id })).data;
      if (!Array.isArray(rows))
        throw Error("Evidence unavailable. Refresh your session.");
      d.logs.push(...rows);
      next = rows.length === 500;
    }
    if (current.current !== scope) throw Error("Lender changed");
    more(next);
    const events = new Map<string, Loan["events"]>();
    for (const e of d.logs) {
      if (!e.id || e.status !== "Applied") continue;
      const list = events.get(e.id) ?? [];
      list.push({
        type: e.type || "",
        date: e.date,
        time: e.time,
        by: e.actorId,
        result: e.result,
      });
      events.set(e.id, list);
    }
    return {
      ...d,
      synthetic,
      cases: d.cases.map((c) => adapt(c, events.get(c.id) ?? [])),
      policy: "IN-01.2026-12",
      result,
      allowed: d.allowed ?? [],
    };
  }

  const tools = (
    <div className="row wrap workspaceStatus">
      {missed && (
        <small role="alert">
          Promise checks overdue. Ask your administrator to verify
          reconciliation.
        </small>
      )}
      <small className="contactNotice">
        {synthetic
          ? "Synthetic demo · No calls or messages sent"
          : "Borrower contact is disabled"}
      </small>
      {portfolio && (
        <small className="portfolioTotals">
          {count} cases · ₹{portfolio.amount.toLocaleString("en-IN")}{" "}
          outstanding · {portfolio.held} held · {portfolio.unassigned}{" "}
          unassigned
        </small>
      )}
      {hasMore && (
        <button className="btn" onClick={() => extend((n) => n + 1)}>
          Load older evidence
        </button>
      )}
      {members.length > 1 && (
        <Picker
          aria-label="Lender"
          className="btn"
          value={tenant}
          onChange={(e) => {
            setProfile(null);
            setProfiles([]);
            cache.current = null;
            warn(false);
            try {
              localStorage.setItem(preference, e.target.value);
            } catch {}
            choose(e.target.value);
            stats(undefined);
            update(0);
            more(false);
            extend(0);
          }}
        >
          {members.map((m) => (
            <option key={m.lender_id} value={m.lender_id}>
              {m.lenders.name}
            </option>
          ))}
        </Picker>
      )}
    </div>
  );
  return tenant ? (
    <App
      key={session.user.id + ":" + scope}
      demo={
        synthetic && profiles.length
          ? {
              profile,
              profiles,
              change: (staff) => {
                cache.current = null;
                stats(undefined);
                warn(false);
                update(0);
                more(false);
                extend(0);
                history.replaceState(null, "", location.pathname);
                setProfile(staff);
              },
            }
          : undefined
      }
      evidencePages={pages}
      provider={provider}
      detectTurn={
        hosted
          ? (prompt, previous) => edge("turn", { prompt, previous })
          : undefined
      }
      speech={
        hosted
          ? (audio, language) => edge("speech", { audio, language })
          : undefined
      }
      library={async (operation, thread_id, payload) => {
        if (profile !== null)
          return edge("chats", { operation, thread_id, payload });
        const { data, error } = await client.rpc("kaya_chats", {
          tenant,
          operation,
          thread_id: thread_id ?? null,
          payload: payload ?? null,
        });
        if (error) throw error;
        return data;
      }}
      reports={
        hosted ? (spec, refs) => edge("report", { spec, refs }) : undefined
      }
      intent={
        hosted
          ? (prompt, context) => edge("intent", {
              prompt,
              context: {
                ...context,
                entry: document.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/workspace-"]')?.getAttribute("src"),
              },
            })
          : undefined
      }
      signOut={logout}
      tenant={members.find((m) => m.lender_id === tenant)?.lenders.name}
      pager={tools}
    />
  ) : (
    <div className="empty">
      {error || "Checking membership…"}
      <button className="btn" onClick={logout}>
        Sign out
      </button>
    </div>
  );
}
function PasswordSetup({ done }: { done: () => void }) {
  const [error, fail] = useState(""),
    [busy, wait] = useState(false);
  return (
    <article className="login">
      <span className="tile">
        <ShieldCheck />
      </span>
      <h1>Set your password</h1>
      <p>Use at least 12 characters for your Kaya account.</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const fields = new FormData(e.currentTarget),
            password = String(fields.get("password"));
          if (password !== fields.get("check")) {
            fail("Passwords do not match.");
            return;
          }
          wait(true);
          try {
            const { error } = await client.auth.updateUser({ password });
            if (error) fail(error.message);
            else done();
          } catch {
            fail("Unable to save. Please retry.");
          } finally {
            wait(false);
          }
        }}
      >
        <label>
          New password
          <input
            type="password"
            name="password"
            minLength={12}
            required
            autoComplete="new-password"
          />
        </label>
        <label>
          Confirm password
          <input
            type="password"
            name="check"
            required
            autoComplete="new-password"
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary w-full" disabled={busy}>
          Save and continue <ArrowRight />
        </button>
      </form>
    </article>
  );
}
function Hosted() {
  const [reveal, show] = useState(false);
  const [activate, change] = useState(setup),
    [reset, recover] = useState(false);

  const [session, set] = useState<Session | null>(null),
    [message, say] = useState(
      invalid ? "Link expired or invalid. Request a password reset." : "",
    ),
    [busy, wait] = useState(false);
  useEffect(() => {
    const { data } = client.auth.onAuthStateChange((event, s) => {
      set(s);
      if (event === "SIGNED_OUT") change(false);
      if (event === "INITIAL_SESSION" && setup && !s)
        say("Activation link unavailable. Request a new password link.");
    });
    return () => data.subscription.unsubscribe();
  }, []);
  if (session && !activate)
    return <Queue key={session.user.id} session={session} />;
  return (
    <>
      {(!session || activate) && (
        <header className="justify-between">
          <div className="brand">
            Kaya <em>AI</em>
          </div>
          {session ? (
            <button
              className="btn"
              onClick={async () => {
                set(null);
                change(false);
                const { error } = await client.auth.signOut({ scope: "local" });
                if (error) location.replace(location.pathname);
              }}
            >
              <LogOut />
              Sign out
            </button>
          ) : (
            <span className="flex items-center gap-2 text-slate-500">
              <ShieldCheck /> Lender access
            </span>
          )}
        </header>
      )}
      {session ? (
        activate ? (
          <PasswordSetup done={() => change(false)} />
        ) : (
          <Queue key={session.user.id} session={session} />
        )
      ) : (
        <div className="signin">
          <div className="art">
            <div className="artcopy">
              <div className="artmark">K</div>
              <h1>
                Collections,
                <br />
                case by case.
              </h1>
              <p>
                One workspace for your team’s decisions, follow-ups and recovery
                history.
              </p>
            </div>
            <svg
              aria-hidden="true"
              viewBox="0 0 600 360"
              preserveAspectRatio="none"
            >
              {Array.from({ length: 38 }, (_, i) => (
                <path
                  key={i}
                  d={`M -30 ${170 + 6 * i} C 150 ${-150 + 12 * i}, 345 ${420 - 9 * i}, 630 ${20 + 10 * i}`}
                  stroke="white"
                  opacity={0.22 + i / 140}
                  fill="none"
                  strokeWidth="1.4"
                />
              ))}
            </svg>
          </div>
          <article className="login">
            <h1>{reset ? "Reset password" : "Sign in to Kaya"}</h1>
            <p>Use the account assigned by your lender.</p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget,
                  fields = new FormData(form);
                say("");
                wait(true);
                try {
                  if (reset) {
                    const { error } = await client.auth.resetPasswordForEmail(
                      String(fields.get("email")).trim(),
                      {
                        redirectTo:
                          location.origin +
                          (location.pathname === "/app"
                            ? "/"
                            : location.pathname),
                      },
                    );
                    say(
                      error
                        ? "Could not request a link. Try again later."
                        : "If this address is registered, check your email for a reset link.",
                    );
                    return;
                  }
                  const { error } = await client.auth.signInWithPassword({
                    email: String(fields.get("email")).trim(),
                    password: String(fields.get("password")),
                  });
                  if (error)
                    say("Sign-in failed. Check your account and try again.");
                  else form.reset();
                } catch {
                  say("Unable to connect. Please try again.");
                } finally {
                  wait(false);
                }
              }}
            >
              <label>
                Work email
                <input
                  required
                  type="email"
                  name="email"
                  autoComplete="username"
                />
              </label>
              {!reset && (
                <label>
                  Password
                  <span className="password">
                    <input
                      required
                      type={reveal ? "text" : "password"}
                      name="password"
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      aria-label={reveal ? "Hide password" : "Show password"}
                      onClick={() => show(!reveal)}
                    >
                      {reveal ? <EyeOff /> : <Eye />}
                    </button>
                  </span>
                </label>
              )}
              {message && <div role="alert">{message}</div>}
              <button className="primary w-full" disabled={busy}>
                {busy ? "Please wait…" : reset ? "Send reset link" : "Sign in"}{" "}
                <ArrowRight />
              </button>
            </form>
            <button
              className="textAction mb-5"
              disabled={busy}
              onClick={() => {
                show(false);
                recover(!reset);
                say("");
              }}
            >
              {reset ? "Back to sign in" : "Forgot password?"}
            </button>
            <small>
              Access is limited to your assigned lender and role. Refreshing
              this page ends your local session.
            </small>
          </article>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<Hosted />);
