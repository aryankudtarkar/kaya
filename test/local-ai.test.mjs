import { test } from "node:test";
import assert from "node:assert/strict";
import { usage } from "../api/local-ai.mjs";
test("Groq metering keeps reasoning and cache within billed totals", () => {
  const u = {
    prompt_tokens: 18,
    completion_tokens: 11,
    total_tokens: 29,
    prompt_tokens_details: { cached_tokens: 5 },
    completion_tokens_details: { reasoning_tokens: 4 },
  };
  const meta = { id: "request", model: "test" };
  const answer = {
    ...meta,
    input: 18,
    output: 11,
    total: 29,
    cached: 5,
    reasoning: 4,
  };
  assert.deepEqual(usage(JSON.stringify({ ...meta, usage: u }), false), answer);
  assert.deepEqual(
    usage(
      "data: {}\n\ndata: " +
        JSON.stringify({ ...meta, x_groq: { usage: u } }) +
        "\n\ndata: [DONE]\n",
      true,
    ),
    answer,
  );
  assert.deepEqual(usage('{"error":"limited"}', false), {});
});
import { infer } from "../cloud/worker.mjs";
test("restricted manager cannot plan an allocation or forward a raw address", async () => {
  let count = 0;
  const result = await infer(
    "Assign cases to test.person@example.invalid 9876543210",
    "manager",
    "fixture",
    async (_, options) => {
      count++;
      const body = JSON.parse(options.body);
      assert.doesNotMatch(
        JSON.stringify(body.messages),
        /example|9876543210|test.person|allocation/,
      );
      return Response.json({
        choices: [{ message: { content: "allocation" } }],
      });
    },
    [],
  );
  assert.equal(count, 0, "blocked writes must not reach Groq");
  assert.equal(result.intent, "unsupported");
});
