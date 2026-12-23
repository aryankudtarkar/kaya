import { test } from "node:test";
import assert from "node:assert/strict";
import { detectTurn, infer, handle, safeTokens } from "../cloud/worker.mjs";
test("model gets only allowlisted terms, fallback cannot emit unauthorised tools", async () => {
  const prompt = "show overdue cases Ravi KL-123 9988776655 test@example.org";
  assert.equal(safeTokens(prompt), "show overdue cases");
  let count = 0;
  const out = await infer(prompt, "field", "fake", async (url, o) => {
    const b = JSON.parse(o.body);
    assert.equal(b.messages[1].content, "show overdue cases");
    count++;
    return Response.json({
      choices: [
        { message: { content: count === 1 ? "allocation" : "summary" } },
      ],
    });
  });
  assert.equal(out.model, "qwen/qwen3.8-27b");
  assert.equal(out.intent, "summary");
});
test("edge refuses anonymous requests and passes only scoped RPC arguments", async () => {
  const path = "https://demo.test/api/workspace";
  assert.equal((await handle(new Request(path), {})).status, 401);
  const tenant = crypto.randomUUID();
  const res = await handle(
    new Request(path, {
      method: "POST",
      headers: {
        origin: "https://demo.test",
        authorization: "Bearer fake",
        "Content-type": "application/json",
      },
      body: JSON.stringify({ tenant, role: "executive", user: "other" }),
    }),
    {},
    { url: "https://local.test", publishableKey: "test" },
    async (url, o) => {
      assert.equal(o.headers.Authorization, "Bearer fake");
      assert.deepEqual(JSON.parse(o.body), { tenant, page_start: 0 });
      return Response.json({ total: 0 });
    },
  );
  assert.equal(res.status, 200);
});
test("ordered tools reject unknown steps and delegated permission changes", async () => {
  const send = async () =>
    Response.json({
      choices: [{ message: { content: '["promise","follow"]' } }],
    });
  assert.deepEqual(
    (await infer("promise callback", "caller", "fixture", send)).steps,
    ["promise", "follow"],
  );
  assert.equal(
    (await infer("promise callback", "caller", "fixture", send, ["promise"]))
      .intent,
    "unsupported",
  );
  assert.equal(
    (await infer("promise callback", "executive", "fixture", send)).intent,
    "unsupported",
  );
});
test("read plans have closed parameters, period selected by request, no identifiers sent", async () => {
  let tries = 0;
  const answer = await infer(
    "collection trend 12 months Priya KL-12345",
    "caller",
    "fixture",
    async (_, req) => {
      assert.equal(
        JSON.parse(req.body).messages[1].content,
        "collection trend",
      );
      return Response.json({
        choices: [
          {
            message: {
              content: JSON.stringify(
                ++tries === 1
                  ? { query: "trend", tenant: "another", months: 3 }
                  : { query: "trend" },
              ),
            },
          },
        ],
      });
    },
  );
  assert.equal(tries, 2);
  assert.equal(answer.intent, "trend");
  assert.equal(answer.months, 12);
});

test("sync forwards only the lender, case references and scoped cursors", async () => {
  const tenant = crypto.randomUUID(),
    refs = [crypto.randomUUID()];
  const fields = {
    tenant,
    refs,
    prior_scope: "prior",
    after_id: 100,
    known: "current",
  };
  const res = await handle(
    new Request("https://demo.test/api/sync", {
      method: "POST",
      headers: {
        origin: "https://demo.test",
        authorization: "Bearer fake",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ...fields, role: "manager", actor: "other" }),
    }),
    {},
    { url: "https://db.test", publishableKey: "demo" },
    async (url, options) => {
      assert.match(url, /rpc\/kaya_sync$/);
      assert.deepEqual(JSON.parse(options.body), fields);
      return Response.json([]);
    },
  );
  assert.equal(res.status, 200);
});
test("a throttled model stays paused across requests, with bounded fallback", async () => {
  const calls = [];
  const send = async (_, options) => {
    const { model } = JSON.parse(options.body);
    calls.push(model);
    return model.startsWith("openai/")
      ? new Response(null, { status: 429, headers: { "Retry-After": "30" } })
      : Response.json({ choices: [{ message: { content: "summary" } }] });
  };
  for (let n = 0; n < 2; n++)
    assert.equal(
      (await infer("show cases", "manager", "fixture", send)).intent,
      "summary",
    );
  assert.deepEqual(calls, [
    "openai/gpt-oss-120b",
    "qwen/qwen3.8-27b",
    "qwen/qwen3.8-27b",
  ]);
});
test("action requests cannot become unrelated fallback reads", async () => {
  let calls = 0;
  for (const [prompt, role, expected] of [
    ["Assign pending cases to agents", "manager", "allocation"],
    ["Assign pending cases to agents", "executive", "unsupported"],
    ["Record a promise", "caller", "promise"],
    ["Log a field visit", "field", "visit"],
    ["Do not assign these", "manager", "unsupported"],
    ["Log a field visit", "caller", "unsupported"],
  ]) {
    const plan = await infer(
      prompt,
      role,
      "fake",
      async () => {
        calls++;
      },
      null,
      {},
    );
    assert.equal(plan.intent, expected);
    assert.equal(plan.clarify, true);
  }
  assert.equal(calls, 0);
});
test("plain open count needs no model quota", async () => {
  let fetched = false;
  const plan = await infer(
    "How many cases are open?",
    "executive",
    "fixture",
    async () => {
      fetched = true;
    },
    [],
    {},
  );
  assert.deepEqual(plan, { intent: "open", model: "local" });
  assert.equal(fetched, false);
});
test("demo AI, sync and chats use the profile checked by Postgres", async () => {
  const tenant = crypto.randomUUID();
  for (const path of ["intent", "sync", "chats"]) {
    let calls = 0;
    const response = await handle(
      new Request("https://demo.test/api/" + path, {
        method: "POST",
        headers: {
          Origin: "https://demo.test",
          Authorization: "Bearer test",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          tenant,
          profile: 7,
          role: "manager",
          prompt: "Assign pending cases",
          context: { version: 2 },
          operation: "list",
        }),
      }),
      {},
      { url: "https://db.test", publishableKey: "public" },
      async (url, opts) => {
        calls++;
        assert.equal(opts.headers["x-kaya-profile"], "7");
        assert.equal(
          url,
          "https://db.test/rest/v1/rpc/kaya_" +
            (path === "intent" ? "demo_context" : path),
        );
        assert.equal(JSON.parse(opts.body).tenant, tenant);
        return Response.json([{ role_name: "field" }]);
      },
    );
    assert.equal(response.status, 200);
    assert.equal(calls, 1);
    if (path === "intent")
      assert.equal((await response.json()).reason, "configuration");
  }
});

test("voice checks membership, limits audio and sends only mono WAV to Whisper", async () => {
  const audio = Buffer.alloc(16000).toString("base64");
  let calls = 0,
    allowed = false;
  const run = (overrides = {}) =>
    handle(
      new Request("https://demo.test/api/speech", {
        method: "POST",
        headers: {
          origin: "https://demo.test",
          authorization: "Bearer demo",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          tenant: crypto.randomUUID(),
          profile: 7,
          language: "mr",
          audio,
          ...overrides,
        }),
      }),
      { GROQ_API_KEY: "mock" },
      { url: "https://local.test", publishableKey: "test" },
      async (url, opts) => {
        if (url.includes("kaya_demo_context")) {
          assert.equal(opts.headers["x-kaya-profile"], "7");
          return Response.json(allowed ? [{ role_name: "field" }] : []);
        }
        calls++;
        assert.equal(opts.body.get("model"), "whisper-large-v3");
        assert.equal(opts.body.get("language"), "mr");
        assert.deepEqual(
          [...opts.body.keys()],
          ["file", "model", "language", "prompt"],
        );
        const wav = Buffer.from(await opts.body.get("file").arrayBuffer());
        assert.equal(wav.readUInt32LE(24), 16000);
        assert.equal(wav.readUInt32LE(40), 16000);
        assert.equal(wav.readUInt16LE(22), 1);
        return Response.json({ text: " नमस्कार " });
      },
    );
  assert.equal((await run()).status, 403);
  allowed = true;
  assert.equal((await run({ language: "fr" })).status, 400);
  assert.equal((await run({ audio: "AAAA" })).status, 400);
  assert.deepEqual(await (await run()).json(), { text: "नमस्कार" });
  assert.equal(calls, 1);
});

test("semantic voice decisions redact slots, allow only labels and fail closed", async () => {
  const input = {
    prompt: "Compare Ravi 9812345678 Pune and",
    previous: "compare",
  };
  const answer = (label) => async (url, options) => {
    const body = JSON.parse(options.body);
    assert.equal(body.messages[1].content.includes("Ravi"), false);
    assert.doesNotMatch(body.messages[1].content, /ravi|9812345678|pune/i);
    assert.match(body.messages[1].content, /and/);
    return Response.json({ choices: [{ message: { content: label } }] });
  };
  for (const decision of ["READ", "WAIT", "REVIEW"])
    assert.deepEqual(await detectTurn(input, "mock", answer(decision)), {
      decision,
    });
  assert.deepEqual(await detectTurn(input, "mock", answer("approve now")), {
    decision: "REVIEW",
    unavailable: true,
  });
  assert.equal((await detectTurn(input, "")).decision, "REVIEW");
});

test("a non-tool clarification is safe and ends planning without a second model", async () => {
  for (const prompt of [
    "How big is my book?",
    "Can you predict next month's collections?",
  ]) {
    const requests = [];
    const plan = await infer(
      prompt,
      "manager",
      "test",
      async (_, options) => {
        requests.push(JSON.parse(options.body));
        return Response.json({
          choices: [
            {
              message: { content: "Unverified response with private details" },
            },
          ],
        });
      },
      [],
      {},
    );
    assert.equal(requests.length, 1);
    assert.equal(requests[0].tool_choice, "auto");
    assert.deepEqual(plan, {
      intent: "unsupported",
      model: "openai/gpt-oss-120b",
    });
  }
});
test("the last daily slot pauses further calls across inference and narration", async () => {
  const { narrate } = await import("../cloud/worker.mjs");
  const models = [];
  const send = async (_, options) => {
    const { model } = JSON.parse(options.body);
    models.push(model);
    return Response.json(
      { choices: [{ message: { content: "summary" } }] },
      {
        headers: {
          "x-ratelimit-limit-requests": "100",
          "x-ratelimit-remaining-requests": "0",
        },
      },
    );
  };
  await infer("show cases", "manager", "test", send);
  await infer("show cases", "manager", "test", send);
  const r = await narrate({ kind: "list" }, "manager", "test", send);
  assert.equal(r.headers.get("X-Kaya-Limit"), "1");
  assert.deepEqual(models, ["openai/gpt-oss-120b", "qwen/qwen3.8-27b"]);
});
test("provider failures keep only recognised diagnostic codes", async () => {
  const { providerError } = await import("../cloud/worker.mjs");
  assert.equal(
    providerError(
      '{"error":{"code":"tool_use_failed","failed_generation":"private"}}',
    ),
    "tool_use_failed",
  );
  assert.equal(providerError('{"error":{"code":"private"}}'), undefined);
  assert.equal(providerError("not json"), undefined);
});

test("backup Groq secret retries once per model on 401 or outage, never on quota", async () => {
  for (const status of [401, 503, 429, 400]) {
    const keys = [];
    await handle(
      new Request("https://demo.test/api/intent", {
        method: "POST",
        headers: {
          origin: "https://demo.test",
          authorization: "Bearer session",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ tenant: crypto.randomUUID(), prompt: "compare cities", context: { version: 2 } }),
      }),
      { GROQ_API_KEY: "primary", GROQ_API_KEY_FALLBACK: "backup" },
      { url: "https://local.test", publishableKey: "test" },
      async (url, opts) => {
        if (url.startsWith("https://local.test/"))
          return Response.json([{ role_name: "manager" }]);
        keys.push(opts.headers.Authorization);
        return new Response(null, { status });
      },
    );
    const first = ["Bearer primary"];
    if (status === 401 || status === 503) first.push("Bearer backup");
    assert.deepEqual(keys, first.concat(first));
  }
});

test("obsolete chat clients cannot silently invoke an older planner", async () => {
  for (const context of [undefined, {version: 2, entry: "/assets/old.js"}]) {
    const response = await handle(
      new Request("https://demo.test/api/intent", {
        method: "POST",
        headers: { origin: "https://demo.test", authorization: "Bearer session", "Content-Type": "application/json" },
        body: JSON.stringify({tenant: crypto.randomUUID(), prompt: "compare regions", context}),
      }),
      {GROQ_API_KEY: "fixture"},
      {url: "https://local.test", publishableKey: "fixture", entry: "/assets/current.js"},
      async url => {
        assert(url.startsWith("https://local.test/"));
        return Response.json([{role_name:"manager"}]);
      },
    );
    assert.equal(response.status, 409);
    assert.equal((await response.json()).reason, "client_update");
  }
});
