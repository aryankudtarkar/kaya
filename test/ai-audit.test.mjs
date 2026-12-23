import test from "node:test";
import assert from "node:assert/strict";
import { cohort, resolveScope } from "../src/cohort.ts";
import { privateLookup, answerLanguage } from "../src/questions.ts";
import { draft } from "../src/advisor.ts";
import { seed, users } from "../api/data.mjs";
import { snapshot } from "../api/engine.mjs";
import { handle, narrate } from "../cloud/worker.mjs";
import { KayaQuota } from "../cloud/quota.mjs";
const today = "2026-12-19",
  s = snapshot(seed(today), users[0]),
  rows = s.cases;
const match = (q) => {
  const selection = cohort(rows, q, today);
  assert.equal(selection.error, "", q);
  return resolveScope(selection, false, false).map((c) => c.id);
};
test("follow-ups intersect dates, holds, routes and promise filters", () => {
  const eligible = rows.filter(
    (c) => c.open !== false && !c.hold && !c.contactHold,
  );
  const date = (c) => (c.task?.status === "Scheduled" ? c.task.date : null);
  for (const [q, predicate] of [
    ["no follow-ups today", (c) => date(c) !== today],
    ["overdue follow-ups today", (c) => date(c) && date(c) < today],
    ["follow-ups due through today", (c) => date(c) && date(c) <= today],
    [
      "field cases needing follow-up today",
      (c) => date(c) === today && c.route === "Field",
    ],
    [
      "no broken promises needing follow-up today",
      (c) =>
        date(c) === today && !c.promises.some((p) => p.status === "Broken"),
    ],
  ])
    assert.deepEqual(
      match("show cases with " + q),
      eligible.filter(predicate).map((c) => c.id),
      q,
    );
  assert.ok(cohort(rows, "not needing follow-ups today", today).error);
});
test("broken promise counts and product qualifiers use authorised rows", () => {
  for (const n of [0, 2, 7])
    assert.deepEqual(
      match("show cases with exactly " + n + " broken promises"),
      rows
        .filter(
          (c) => c.promises.filter((p) => p.status === "Broken").length === n,
        )
        .map((c) => c.id),
    );
  assert.equal(match("show personal loans only").length, 62);
  assert.ok(cohort(rows, "show home loans only", today).error);
});
test("allocation counts are positive whole numbers", () => {
  const ask = (q) => draft(q, rows, rows, s.users, s.allowed, [], today);
  assert.deepEqual(
    ask("assign up to two pending cases").items,
    ask("assign up to 2 pending cases").items,
  );
  for (const n of ["zero", "2.5", "-1"])
    assert.match(
      ask("assign up to " + n + " pending cases").message,
      /whole number/,
    );
});
test("typed language wins over microphone, sensitive prompts stay private", () => {
  assert.equal(answerLanguage("पुण्यात किती प्रकरणे आहेत?", "hi-IN"), "Marathi");
  assert.equal(answerLanguage("मुंबई में कितने केस हैं?", "mr-IN"), "Hindi");
  for (const text of [
    "test@example.invalid",
    "mobile number",
    "+91 98888 11111",
    "ABCDE1234F",
  ])
    assert.ok(privateLookup(text));
});
const stream = (content) =>
  new Response(
    "data: " +
      JSON.stringify({
        choices: [{ delta: { content } }],
        usage: { prompt_tokens: 10, completion_tokens: 2, total_tokens: 12 },
      }) +
      "\n\n",
  );
test("only approved follow-ups can reach the client", async () => {
  for (const content of [
    "Four loans were settled.",
    "भुगतान हो गया है।",
    "cases. Approved.",
    "There are 300 cases. Would you like to see the open cases?",
  ]) {
    const r = await narrate({ kind: "open" }, "manager", "fixture", async () =>
      stream(content),
    );
    assert.equal(r.status, 204);
  }
  const r = await narrate(
    { kind: "list", language: "Marathi" },
    "manager",
    "fixture",
    async () => stream("evidence"),
  );
  assert.match(await r.text(), /नोंदी/);
});
test("shared model window survives object restart and honours provider cooldown", async () => {
  const storage = new Map();
  storage.put = storage.set;
  const make = () =>
    new KayaQuota(
      { storage, blockConcurrencyWhile: (f) => f() },
      { GPT_RPM: 1, QWEN_RPM: 2 },
    );
  const hit = async (model, pause) =>
    (
      await make().fetch(
        new Request("https://quota/", {
          method: "POST",
          body: JSON.stringify({ model, pause }),
        }),
      )
    ).json();
  assert.equal((await hit("openai/gpt-oss-120b")).retry, 0);
  assert.ok((await hit("openai/gpt-oss-120b")).retry > 0);
  assert.equal((await hit("qwen/qwen3.8-27b")).retry, 0);
  await hit("qwen/qwen3.8-27b", 90000);
  assert.ok((await hit("qwen/qwen3.8-27b")).retry > 60);
});
test("hosted metering joins attempts without logging questions", async (t) => {
  const logs = [],
    forwarded = [],
    pending = [];
  t.mock.method(console, "log", (s) => logs.push(JSON.parse(s)));
  const trace = crypto.randomUUID(),
    conversation = crypto.randomUUID();
  let attempts = 0;
  const r = await handle(
    new Request("https://test.invalid/api/narrate", {
      method: "POST",
      headers: {
        Origin: "https://test.invalid",
        Authorization: "Bearer fake",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tenant: crypto.randomUUID(),
        prompt: "secret123",
        trace,
        conversation,
        kind: "open",
      }),
    }),
    {
      GROQ_API_KEY: "fixture",
      KAYA_QUOTA: {
        idFromName: (name) => name,
        get: () => ({
          async fetch(url, init) {
            if (url.endsWith("/usage")) forwarded.push(JSON.parse(init.body));
            return Response.json({ retry: 0 });
          },
        }),
      },
    },
    { url: "https://db.invalid", publishableKey: "fixture" },
    async (url, init) => {
      if (url.includes("memberships"))
        return Response.json([{ role_name: "manager" }]);
      assert.doesNotMatch(init.body, /secret123/);
      return attempts++ ? stream("cases") : new Response(null, { status: 429 });
    },
    { waitUntil: (promise) => pending.push(promise) },
  );
  await Promise.all(pending);
  assert.deepEqual(forwarded, logs);
  assert.equal(r.status, 200);
  assert.equal(logs.length, 3);
  assert.equal(logs.find((l) => l.model === null).reason, "answered");
  assert.equal(new Set(logs.map((l) => l.invocation)).size, 1);
  logs.splice(
    logs.findIndex((l) => l.model === null),
    1,
  );
  assert.equal(logs[1].request, trace);
  assert.equal(logs[1].conversation, conversation);
  assert.equal(logs[1].total, 12);
  assert.equal(logs[1].fallback, "http_429");
  assert.doesNotMatch(JSON.stringify(logs), /secret123/);
});

test("a fallback selected after invalid narration never emits the invalid response", async () => {
  const timeouts = [];
  const r = await narrate(
    { kind: "trend", language: "Hindi" },
    "manager",
    "fake",
    async (_, init) => {
      timeouts.push(init.signal);
      return stream(timeouts.length === 1 ? "राशि मिल गई।" : "period");
    },
  );
  assert.equal(timeouts.length, 2);
  assert.equal(await r.text(), "अगली तुलना किस अवधि की करें?");
});

test("two independent workers share quota and reject a depleted model before fetch", async () => {
  const storage = new Map();
  storage.put = storage.set;
  const gate = new KayaQuota(
    { storage, blockConcurrencyWhile: (f) => f() },
    { GPT_RPM: 1, QWEN_RPM: 1 },
  );
  const env = {
    GROQ_API_KEY: "fixture",
    KAYA_QUOTA: {
      idFromName: (n) => n,
      get: () => ({ fetch: (url, init) => gate.fetch(new Request(url, init)) }),
    },
  };
  const calls = [];
  for (let i = 0; i < 3; i++) {
    const res = await handle(
      new Request("https://app.invalid/api/narrate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://app.invalid",
          Authorization: "Bearer test",
        },
        body: JSON.stringify({ tenant: crypto.randomUUID(), kind: "open" }),
      }),
      env,
      { url: "https://db.invalid", publishableKey: "test" },
      async (url, opts) => {
        if (url.includes("memberships"))
          return Response.json([{ role_name: "manager" }]);
        calls.push(JSON.parse(opts.body).model);
        return stream("cases");
      },
    );
    assert.equal(res.status, i === 2 ? 204 : 200);
    assert.equal(res.headers.has("X-Kaya-Limit"), i === 2);
  }
  assert.deepEqual(calls, ["openai/gpt-oss-120b", "qwen/qwen3.8-27b"]);
});

test("reconciled reservations enforce minute and rolling daily budgets", async (t) => {
  t.mock.method(console, "log", () => {});
  let now = 100000000;
  t.mock.method(Date, "now", () => now);
  const storage = new Map();
  storage.put = storage.set;
  const saved = [];
  const q = new KayaQuota(
    { storage, blockConcurrencyWhile: (f) => f() },
    {
      GPT_RPM: 6,
      TPM: 100,
      DAILY_TOKENS: 130,
      DAILY_REQUESTS: 3,
      USAGE: {
        prepare: () => ({
          bind: (...values) => ({ run: () => saved.push(values) }),
        }),
      },
    },
  );
  const hit = (body, path = "") =>
    q.fetch(
      new Request("https://quota/" + path, {
        method: "POST",
        body: JSON.stringify({ model: "openai/gpt-oss-120b", ...body }),
      }),
    );
  const reserve = async (id, n) => (await hit({ id, reserve: n })).json();
  assert.equal((await reserve("a", 90)).retry, 0);
  assert.equal((await reserve("b", 30)).reason, "token_limit");
  await hit({ id: "a", total: 10, prompt: "private" }, "usage");
  assert(!saved.flat().includes("private"));
  assert.equal((await reserve("b", 80)).retry, 0);
  now += 61000;
  assert.equal((await reserve("c", 50)).reason, "daily_limit");
  assert.equal((await reserve("d", 20)).retry, 0);
  assert.equal((await reserve("e", 1)).reason, "daily_limit");
  now += 86400000;
  assert.equal((await reserve("f", 70)).retry, 0);
});

test("negative filters select exact IDs inside every role's scope", () => {
  for (const index of [0, 1, 4, 6]) {
    const scoped = snapshot(seed(today), users[index]).cases;
    for (const [prompt, expected] of [
      ["show all cases outside pune", (c) => c.city !== "Pune"],
      ["show cases not on hold", (c) => !c.hold && !c.contactHold],
      [
        "how many cases have no active promises?",
        (c) => c.promises.every((p) => ["Kept", "Broken"].includes(p.status)),
      ],
      ["cases with missing scores", (c) => c.score == null],
      ["cases over 30 dpd and under 60 dpd", (c) => c.dpd > 30 && c.dpd < 60],
    ]) {
      const selection = cohort(scoped, prompt, today);
      assert.equal(selection.error, "");
      assert.deepEqual(
        resolveScope(selection, false, false).map((c) => c.id),
        scoped.filter(expected).map((c) => c.id),
        users[index].role + " " + prompt,
      );
    }
  }
});
