import test from "node:test";
import assert from "node:assert/strict";
import { infer } from "../cloud/worker.mjs";
import { checkedReport } from "../cloud/reports.mjs";
import { seed, users } from "../api/data.mjs";
import { snapshot } from "../api/engine.mjs";
const reply = (name, args) =>
  Response.json({
    choices: [
      {
        message: {
          tool_calls: [{ function: { name, arguments: JSON.stringify(args) } }],
        },
      },
    ],
  });
const calc = {
  subject: "caller",
  metric: "performance",
  period: "last month",
  group: "agent",
  plot: "Bars",
};
for (const i of [0, 1, 4, 6]) {
  const role = users[i].role;
  test(role + " · native tools, masked history and scope checks", async () => {
    const state = snapshot(seed("2026-12-15"), users[i]);
    const history = [
      {
        question: "compare telecallers Ravi 9930123412",
        answer: "net collections or promises kept?",
        subject: "caller",
        group: "agent",
        clarification: "team",
      },
    ];
    const out = await infer(
      "all three",
      role,
      "test",
      async (_, opts) => {
        const b = JSON.parse(opts.body);
        assert(
          !opts.body.includes("9930123412") &&
            !opts.body.toLowerCase().includes("ravi"),
        );
        assert.equal(b.messages.at(-1).content, "all three");
        assert.deepEqual(JSON.parse(b.messages[1].content).history[0].slice(-2), ["agent", "team"]);
        assert.match(b.messages[1].content, /telecallers/);
        assert.match(b.messages[1].content, /promises kept/);
        assert(!b.tools.some((t) => t.function.name === "approve"));
        if (role === "executive")
          assert(!b.tools.some((t) => t.function.name === "preview"));
        return reply("calculate", calc);
      },
      state.allowed,
      { history, version: 2 },
    );
    assert.equal(
      out.intent,
      ["manager", "executive"].includes(role) ? "calculate" : "unavailable",
    );
    const cases = state.cases.map((c) => ({ ...c, id: crypto.randomUUID() }));
    const sync = async (refs) =>
      refs
        ? cases.filter((c) => refs.includes(c.id))
        : { user: state.user, users: state.users };
    const refs = cases.map((c) => [c.id, c.version]);
    const spec = {
      metric: "outstanding",
      op: "sum",
      group: "city",
      from: "",
      to: "",
      plot: "Table",
    };
    const [r] = await checkedReport({ refs, spec }, sync);
    assert.equal(
      r.values.reduce((a, [n]) => a + n, 0),
      cases.reduce((a, c) => a + c.amount, 0),
    );
    for (const bad of [[crypto.randomUUID(), 1], [refs[0][0], -1], refs[0]])
      await assert.rejects(
        checkedReport({ refs: refs.concat([bad]), spec }, sync),
      );
    const action = await infer(
      "allocate pending cases",
      role,
      "test",
      async () => reply("preview", { action: "allocate" }),
      [],
      { version: 2 },
    );
    assert.equal(action.intent, "unavailable");
    const performance = checkedReport(
      {
        refs,
        spec: {
          ...spec,
          group: "agent",
          metric: "collections",
          from: "2026-11-01",
          to: "2026-11-30",
          allTeamMetrics: true,
        },
      },
      sync,
    );
    if (role === "field" || role === "caller")
      await assert.rejects(performance, /Restricted/);
    else assert.equal((await performance).length, 3);
  });
}
test("no silent 204, arbitrary mutations or generated calculated figures", async () => {
  for (const send of [
    async () => reply("approve", {}),
    async () => reply("respond", { mode: "help", message: "123 cases" }),
    async () =>
      new Response(null, { status: 429, headers: { "Retry-After": "45" } }),
  ]) {
    const out = await infer("show my cases", "manager", "test", send, null, {
      version: 2,
    });
    assert.equal(out.intent, "unavailable");
    if (out.reason === "http_429") assert.equal(out.retry, 45);
  }
});
test("a chart preference is optional but an unknown style is invalid", async () => {
  const { plot, ...required } = calc;
  for (const args of [required, { ...required, plot: "unsafe" }]) {
    const out = await infer(
      "compare telecallers",
      "manager",
      "test",
      async (_, opts) => {
        const schema = JSON.parse(opts.body).tools.find(
          (t) => t.function.name === "calculate",
        ).function.parameters;
        assert(!schema.required.includes("plot"));
        return reply("calculate", args);
      },
      null,
      { version: 2 },
    );
    assert.equal(out.intent, args.plot ? "unavailable" : "calculate");
  }
});
test("snapshot metrics cannot invent a prior month's balance", async () => {
  const plan = await infer(
    "which city has highest arrears",
    "executive",
    "test",
    async () =>
      reply("calculate", {
        ...calc,
        group: "city",
        subject: "portfolio",
        metric: "arrears",
      }),
    [],
    { version: 2 },
  );
  assert.equal(plan.period, "current");
});
