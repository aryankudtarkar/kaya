// Private binding. Rolling windows survive eviction. Legacy timestamps age out normally.
const columns = [
  "id",
  "invocation",
  "request",
  "conversation",
  "stage",
  "model",
  "status",
  "reason",
  "fallback",
  "ms",
  "input",
  "output",
  "total",
  "cached",
  "reasoning",
];
export class KayaQuota {
  constructor(state, env) {
    this.state = state;
    this.env = env;
  }
  async fetch(request) {
    const data = await request.json();
    const { model, pause, id } = data;
    const usage = new URL(request.url).pathname === "/usage";
    const attempt = [
      "whisper-large-v3",
      "openai/gpt-oss-120b",
      "qwen/qwen3.8-27b",
    ].includes(model);
    if (!attempt && !(usage && model === null))
      return new Response(null, { status: 400 });
    if (usage) {
      data.id ??= crypto.randomUUID();
      data.invocation ??= data.request;
      if (
        attempt &&
        id &&
        Number.isSafeInteger(data.total) &&
        data.total >= 0
      ) {
        await this.state.blockConcurrencyWhile(async () => {
          const state = await this.state.storage.get(model);
          const slot = state?.slots?.find((x) => x.id === id);
          if (slot) {
            slot.tokens = data.total;
            await this.state.storage.put(model, state);
          }
        });
      }
      const values = columns.map((k) => data[k] ?? null);
      await this.env.USAGE.prepare(
        `INSERT OR IGNORE INTO ai_usage (${columns.join(",")}) VALUES (${columns.map(() => "?").join(",")})`,
      )
        .bind(...values)
        .run();
      console.log({
        event: "kaya.ai",
        ...Object.fromEntries(columns.map((k, i) => [k, values[i]])),
      });
      return new Response(null, { status: 204 });
    }
    const limits = [
      model === "whisper-large-v3"
        ? 10
        : model.startsWith("openai/")
          ? this.env.GPT_RPM
          : this.env.QWEN_RPM,
      this.env.TPM ?? 8000,
      this.env.DAILY_REQUESTS ?? 100,
      this.env.DAILY_TOKENS ?? 100000,
    ].map(Number);
    if (!limits.every((n) => Number.isSafeInteger(n) && n > 0))
      return new Response(null, { status: 503 });
    const [rpm, tpm, rpd, tpd] = limits;
    const tokens = data.reserve ?? 1;
    if (!Number.isSafeInteger(tokens) || tokens < 1)
      return new Response(null, { status: 400 });
    return this.state.blockConcurrencyWhile(async () => {
      const now = Date.now(),
        state = (await this.state.storage.get(model)) ?? {};
      const slots = (
        state.slots ?? (state.times ?? []).map((at) => ({ at, tokens: 1 }))
      ).filter((s) => s.at > now - 86400000);
      let until = Math.max(state.until || 0, pause ? now + pause : 0);
      let next = until;
      let reason = until > now ? "provider_cooldown" : "shared_limit";
      for (const [window, count, max] of [
        [60000, rpm, tpm],
        [86400000, rpd, tpd],
      ]) {
        const live = slots.filter((s) => s.at > now - window);
        let sum = tokens + live.reduce((n, s) => n + s.tokens, 0);
        for (
          let i = 0;
          i <= live.length && (sum > max || live.length - i >= count);
          i++
        ) {
          const available = (live[i]?.at ?? now) + window;
          if (available > next) {
            next = available;
            reason =
              window === 86400000
                ? "daily_limit"
                : sum > max
                  ? "token_limit"
                  : "shared_limit";
          }
          sum -= live[i]?.tokens ?? 0;
        }
      }
      if (!pause && next <= now)
        slots.push({ at: now, tokens, id: id ?? null });
      await this.state.storage.put(model, { until, slots });
      return Response.json({
        retry: Math.max(0, Math.ceil((next - now) / 1000)),
        reason,
      });
    });
  }
}
export default {
  fetch() {
    return new Response(null, { status: 404 });
  },
  async scheduled(_, env) {
    await env.USAGE.prepare(
      "DELETE FROM ai_usage WHERE recorded < unixepoch()-2592000",
    ).run();
  },
};
