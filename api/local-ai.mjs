import { detectTurn, infer, narrate } from "../cloud/worker.mjs";
import { appendFileSync, mkdirSync } from "node:fs";
import { usage, providerError } from "../cloud/worker.mjs";
export { usage };
export async function localAI(input, state, res, ref) {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw Error("Missing Groq credential");
  const stage = input.op;
  const log = (row) => {
    mkdirSync(".local", { recursive: true });
    try {
      appendFileSync(
        ".local/groq.jsonl",
        JSON.stringify({
          at: Date.now(),
          ref,
          stage,
          role: state.user.role,
          ...row,
        }) + "\n",
        { mode: 0o600 },
      );
    } catch {
      console.warn("Local AI usage log unavailable");
    }
  };
  const send = async (url, options) => {
    const { model, stream } = JSON.parse(options.body);
    const start = Date.now();
    let r;
    try {
      r = await fetch(url, options);
    } catch (e) {
      log({ model, status: 0, ms: Date.now() - start });
      throw e;
    }
    const copy = r.clone();
    copy
      .text()
      .then((body) => {
        let details = {};
        try {
          details = r.ok ? usage(body, stream) : { error: providerError(body) };
        } catch {}
        log({
          model,
          status: r.status,
          ms: Date.now() - start,
          retryAfter: r.headers.get("retry-after") ?? undefined,
          remainingRequests:
            r.headers.get("x-ratelimit-remaining-requests") ?? undefined,
          ...details,
        });
      })
      .catch(() => log({ model, status: r.status, ms: Date.now() - start }));
    return r;
  };
  send.rateScope = fetch;
  if (stage === "turn") {
    const turn = await detectTurn(input, key, send);
    log({ route: turn.decision });
    return res.end(JSON.stringify(turn));
  }
  if (stage === "intent") {
    const result = await infer(
      input.prompt,
      state.user.role,
      key,
      send,
      state.allowed,
      input.context,
    );
    log({ route: result.intent, selected: result.model });
    return res.end(JSON.stringify(result));
  }
  const answer = await narrate(input, state.user.role, key, send);
  res.statusCode = answer.status;
  if (answer.headers.has("X-Kaya-Limit")) res.setHeader("X-Kaya-Limit", "1");
  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  if (answer.body) for await (const chunk of answer.body) res.write(chunk);
  res.end();
}
