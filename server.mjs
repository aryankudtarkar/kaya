import { transcribe } from "./cloud/worker.mjs";
import { localAI } from "./api/local-ai.mjs";
const live = process.env.KAYA_LIVE_AI === "1";
if (live) {
  if (process.env.KAYA_EPHEMERAL !== "1")
    throw Error("Live local tests require KAYA_EPHEMERAL=1");
  process.loadEnvFile(".env.local");
  if (!process.env.GROQ_API_KEY) throw Error("Missing Groq key");
}
import { createServer } from "node:http";
import { createServer as viteServer } from "vite";
import { openStore } from "./api/store.mjs";
import { users } from "./api/data.mjs";
const store = openStore(
  process.env.KAYA_EPHEMERAL === "1" ? ":memory:" : undefined,
);
setInterval(() => {
  try {
    store.execute(null, { op: "tick" });
  } catch {
    console.error("Scheduler transaction failed");
  }
}, 60000).unref();
const sessions = new Map();
const port = Number(process.env.KAYA_PORT || 4317);
const server = createServer(async (req, res) => {
  if (!["127.0.0.1:" + port, "localhost:" + port].includes(req.headers.host)) {
    res.writeHead(403).end();
    return;
  }
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.url === "/test/razorpay" && req.method === "POST") {
    if (!process.env.RAZORPAY_TEST_WEBHOOK_SECRET) {
      res.writeHead(404).end();
      return;
    }
    try {
      let body = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 100000) throw Error();
      }
      await store.payment(
        body,
        req.headers["x-razorpay-signature"],
        process.env.RAZORPAY_TEST_WEBHOOK_SECRET,
      );
      res.writeHead(204).end();
    } catch {
      res.writeHead(400).end();
    }
    return;
  }
  req.url = req.url.replace(/^\/(home|app)\/?(?=\?|$)/, "/$1.html");
  if (req.url != "/api") return vite.middlewares(req, res);
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  try {
    if (
      req.method !== "POST" ||
      req.headers["content-type"] !== "application/json" ||
      req.headers.origin !== "http://" + req.headers.host
    )
      throw Error("Invalid origin");
    let body = "";
    req.setEncoding("utf8");
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 2000000) throw Error("File too large");
    }
    const input = JSON.parse(body);
    if (!input || typeof input !== "object") throw Error("Invalid request");
    if (sessions.size > 128) sessions.delete(sessions.keys().next().value);
    let token = req.headers.cookie?.match(/(?:^|; )kaya=([^;]+)/)?.[1];
    let user = sessions.get(token);
    if (input.op === "demo" || !user) {
      if (!["demo", "read"].includes(input.op)) throw Error("Please refresh");
      const identity =
        input.op === "demo" ? users.find((u) => u.id === input.user) : users[0];
      if (!identity) throw Error("Unknown demo identity");
      user = identity;
    }

    if (["turn", "speech", "intent", "narrate"].includes(input.op)) {
      if (
        !live ||
        req.headers.host !== "127.0.0.1:" + port ||
        !sessions.has(token)
      )
        throw Error("Local AI unavailable");
      if (input.op === "speech") {
        const r = await transcribe(input, process.env.GROQ_API_KEY);
        res.statusCode = r.status;
        return res.end(await r.text());
      }
      const state = store.execute(user, { op: "read" });
      const ref = String(req.headers["x-kaya-test"] || "");
      return await localAI(
        input,
        state,
        res,
        /^[0-9]{1,3}$/.test(ref) ? ref : crypto.randomUUID(),
      );
    }
    if (!["demo", "read"].includes(input.op) && input.as !== user.id)
      throw Error("Session changed. Refresh the page.");
    const output = store.execute(user, input);
    if (output.error) res.statusCode = 400;
    else if (user !== sessions.get(token)) {
      sessions.delete(token);
      token = crypto.randomUUID();
      sessions.set(token, user);
      res.setHeader(
        "Set-Cookie",
        "kaya=" + token + "; HttpOnly; SameSite=Strict; Path=/",
      );
    }

    res.end(JSON.stringify(output));
  } catch (e) {
    res.statusCode = 400;
    res.end(JSON.stringify({ error: e.message }));
  }
});
const vite = await viteServer({
  define: { "import.meta.env.KAYA_LIVE_AI": JSON.stringify(live) },
  server: {
    middlewareMode: true,
    watch: {
      usePolling: true,
      interval: 650,
      ignored: ["**/.local/**", "**/dist/**", "**/node_modules/**", "**/*.md"],
    },
    hmr: { server },
    cors: false,
    fs: { deny: ["**/.local/**", "**/api/**", "**/.env*", "**/.git/**"] },
  },
});
server.listen(port, "127.0.0.1", () => console.log("http://127.0.0.1:" + port));
