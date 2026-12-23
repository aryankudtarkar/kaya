import config from "../src/project.json" with { type: "json" };
import assert from "node:assert/strict";
const headers = { apikey: config.publishableKey };
const r = await fetch(config.url + "/auth/v1/settings", { headers });
assert.equal(r.status, 200);
console.log(
  "Auth is reachable. Email provider enabled:",
  (await r.json()).external?.email,
);
for (const table of ["lenders", "cases", "memberships"]) {
  const res = await fetch(
    config.url + "/rest/v1/" + table + "?select=*&limit=0",
    { headers },
  );
  const result = await res.json();
  console.log(table, res.status, result.code);
  assert.ok([401, 403].includes(res.status) && result.code === "42501");
}

for (const name of [
  "kaya_workspace",
  "kaya_sync",
  "kaya_file",
  "kaya_decide",
  "kaya_history",
  "kaya_intake",
  "kaya_restrict",
]) {
  const r = await fetch(config.url + "/rest/v1/rpc/" + name, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({
      tenant: crypto.randomUUID(),
      ...(name === "kaya_sync"
        ? { refs: null }
        : name === "kaya_history"
          ? { before_id: null }
          : name !== "kaya_workspace"
            ? { request: { op: "read" } }
            : { page_start: 0 }),
    }),
  });
  const res = await r.json();
  console.log(name, r.status, res.code);
  assert.ok([401, 403].includes(r.status) && res.code === "42501");
}

const origin = "https://kayaai.pages.dev";
for (const path of ["/", "/home", "/app", "/workspace"]) {
  const page = await fetch(origin + path);
  assert.equal(page.status, 200);
  assert.equal(page.headers.get("x-frame-options"), "DENY");
  assert.match(
    page.headers.get("content-security-policy") || "",
    /frame-ancestors 'none'/,
  );
  const html = await page.text();
  assert.match(
    html,
    path === "/"
      ? /href="\/home"/
      : path === "/home"
        ? /Kaya AI · Debt collections/
        : /Kaya AI · Secure workspace/,
  );
  console.log(path, "pilot shell and framing restrictions verified");
}
for (const name of [
  "workspace",
  "chats",
  "turn",
  "speech",
  "report",
  "intent",
  "narrate",
  "admin",
  "sync",
  "decision",
  "history",
  "intake",
  "roles",
]) {
  const response = await fetch(origin + "/api/" + name, {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: "{}",
  });
  assert.equal(response.status, 401);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { error: "Sign in required" });
  console.log(name, response.status, "anonymous access denied");
}

const oldSite = "https://kaya-ai-pilot.pages.dev";
const redirect = await fetch(oldSite, { redirect: "manual" });
assert.equal(redirect.status, 302);
assert.equal(redirect.headers.get("location"), origin + "/");
const retired = await fetch(oldSite + "/api/intent", {
  method: "POST",
  redirect: "manual",
});
assert.equal(retired.status, 410);
console.log("Legacy URL redirects, old API retired");
