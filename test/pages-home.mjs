import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { readFile } from "node:fs/promises";
import { handle } from "../dist/pilot/_worker.js";
import assert from "node:assert/strict";
const b = await chromium.launch();
try {
  const context = await b.newContext({
    viewport: { width: 1440, height: 930 },
  });
  const p = await context.newPage();
  const base = "https://kaya.test";
  const issues = [];
  p.on("pageerror", (err) => issues.push(err.message));
  p.on("console", (msg) => {
    if (msg.type() === "error") issues.push(msg.text().slice(0, 150));
  });
  const env = {
    ASSETS: {
      async fetch(request) {
        let key = new URL(request.url).pathname;
        if (key === "/") key = "/index.html";
        if (["/app", "/home", "/workspace"].includes(key)) key += ".html";
        if (!/^\/(?:assets\/|capture\/)?[\w.-]+$/.test(key))
          return new Response(null, { status: 404 });
        const mime = {
          js: "text/javascript",
          css: "text/css",
          html: "text/html",
          woff2: "font/woff2",
          png: "image/png",
        }[key.split(".").pop()];
        return new Response(await readFile("dist/pilot" + key), {
          headers: { "Content-Type": mime },
        });
      },
    },
  };
  await p.route("**/*", async (route) => {
    const url = route.request().url();
    if (!url.startsWith(base + "/") || url.includes("/api/")) {
      issues.push(url.split("?")[0]);
      return route.abort();
    }
    const res = await handle(new Request(url), env);
    await route.fulfill({
      status: res.status,
      headers: Object.fromEntries(res.headers),
      body: Buffer.from(await res.arrayBuffer()),
    });
  });
  p.setDefaultTimeout(7000);
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.goto(base);
  await p.waitForURL(base + "/home");
  await p.locator(".tour").waitFor();
  await p.locator(".film .drawPlot").waitFor();
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(1700);
  for (const width of [1440, 390]) {
    await p.setViewportSize({ width, height: 930 });
    await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    const result = await new AxeBuilder({ page: p }).analyze();
    assert.equal(
      result.violations.length,
      0,
      JSON.stringify(result.violations.map((v) => v.id)),
    );
    console.log(
      "axe",
      width,
      JSON.stringify(
        result.violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
      ),
    );
    assert.equal(
      await p.locator(".hero").evaluate((el) => getComputedStyle(el).position),
      "relative",
    );
    await p.screenshot({ path: ".local/pages-" + width + ".png" });
  }
  await p.goto(base + "/app");
  await p.getByRole("heading", { name: "Sign in to Kaya" }).waitFor();
  await p.reload();
  await p.getByRole("heading", { name: "Sign in to Kaya" }).waitFor();
  await p.goto(base + "/#case/abc");
  await p.waitForURL(base + "/app#case/abc");
  await p.getByRole("heading", { name: "Sign in to Kaya" }).waitFor();
  // Keep the hosted sign-in and polling path entirely inside the browser fixture.
  const tenant = crypto.randomUUID(),
    user = { id: crypto.randomUUID(), email: "demo@example.test" };
  const cases = Array.from({ length: 251 }, () => ({
    id: crypto.randomUUID(),
    version: 1,
    amount: 1000,
    dpd: 65,
    city: "Pune",
    owner: null,
    open: true,
    promises: [],
    route: "Field",
    score: 70,
  }));
  const actor = { id: 1, name: "Test manager", role: "manager" };
  const requests = [];
  await p.route("**/auth/v1/token**", (route) =>
    route.fulfill({
      json: {
        user,
        access_token: "fixture",
        refresh_token: "fixture",
        expires_in: 3600,
        token_type: "bearer",
      },
    }),
  );
  const pilot = crypto.randomUUID();
  let hasDemo = true;
  await p.route("**/rest/v1/memberships**", (route) =>
    route.fulfill({
      json: [
        {
          role_name: "manager",
          lender_id: tenant,
          lenders: { name: "Test lender", synthetic: false },
        },
        ...(hasDemo
          ? [
              {
                role_name: "manager",
                lender_id: pilot,
                lenders: { name: "Sandbox", synthetic: true },
              },
            ]
          : []),
      ],
    }),
  );
  await p.route("**/rest/v1/rpc/kaya_demo_profiles", (route) =>
    route.fulfill({
      json: [{ staff: 7, label: "Demo agent", role_name: "field" }],
    }),
  );
  await p.route("**/rest/v1/rpc/kaya_chats", (route) =>
    route.fulfill({ json: [] }),
  );
  await p.route(base + "/api/sync", (route) => {
    const q = route.request().postDataJSON();
    requests.push(q);
    const selected =
      q.profile === 7
        ? { id: 7, name: "Demo agent", role: "field" }
        : q.tenant === pilot
          ? { ...actor, role: "executive" }
          : actor;
    const visible = q.profile === 7 ? cases.slice(0, 1) : cases;
    const json = q.known
      ? { unchanged: true }
      : q.refs
        ? cases.filter((c) => q.refs.includes(c.id))
        : {
            user: selected,
            users: [selected],
            allowed: ["allocate"],
            revision: "v1",
            epoch: "day",
            manifest: visible.map((c) => [c.id, c.version]),
            schedulerWarning: true,
            plans: [],
            logs: [],
            total: visible.length,
            portfolio: { amount: 251000, held: 0, unassigned: 251 },
          };
    return route.fulfill({ json });
  });
  await p.route(base + "/api/chats", (route) => route.fulfill({ json: [] }));
  await p.clock.install();
  await p.goto(base + "/app");
  await p.locator("input[name=email]").fill(user.email);
  await p.locator("input[name=password]").fill("synthetic-fixture");
  await p.locator("form button.primary").click();
  await p
    .getByText(/Promise checks overdue/)
    .first()
    .waitFor({ state: "attached" });
  await p.locator("main h1").first().waitFor();
  assert.deepEqual(
    requests
      .filter((q) => q.refs)
      .map((q) => q.refs.length)
      .sort((a, b) => b - a),
    [250, 1],
  );
  await p.clock.fastForward(61000);
  await p.waitForTimeout(200);
  assert.equal(requests.filter((q) => q.known === "v1").length, 2);
  assert.equal(requests.filter((q) => q.refs).length, 2);
  assert.ok(requests.every((q) => q.tenant === tenant));
  assert.deepEqual(issues, []);
  const picker = p.getByRole("button", { name: "Lender · Test lender" });
  const identity = p.getByRole("button", { name: /Demo identity/ });
  assert.equal(await identity.count(), 0);
  await picker.click();
  await p.getByRole("option", { name: "Sandbox", exact: true }).click();
  const badge = p.getByText(/Synthetic demo · No calls/).first();
  await badge.waitFor();
  await p.setViewportSize({ width: 1440, height: 900 });
  if (!(await p.locator(".welcome").isVisible())) await p.locator(".createChat").click();
  await p.locator(".welcome").waitFor();
  for (const [width, height] of [[1440, 900], [1280, 720], [390, 844], [375, 667]]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(350);
    const extra = await p.locator("main > section").evaluate((el) =>
      Math.max(el.scrollHeight - el.clientHeight, document.documentElement.scrollHeight - innerHeight, el.scrollWidth - el.clientWidth),
    );
    assert.ok(extra <= 1, `Welcome overflow at ${width}: ${extra}px`);
  }
  await p.setViewportSize({ width: 1440, height: 900 });
  await identity.click();
  await p.getByRole("option", { name: "Field agent · Demo agent" }).click();
  await p
    .getByRole("button", { name: "My queue", exact: true })
    .first()
    .waitFor();
  assert.equal(requests.at(-1).profile, 7);
  assert.equal(
    await p.getByRole("button", { name: "People & roles" }).count(),
    0,
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await identity.click();
  await p.getByRole("option", { name: "Executive · My view" }).click();
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.getByRole("button", { name: "People & roles" }).first().waitFor();
  assert.equal(requests.at(-1).profile, null);
  const signIn = async () => {
    await p.goto(base + "/app");
    await p.locator("input[name=email]").fill(user.email);
    await p.locator("input[name=password]").fill("synthetic-fixture");
    await p.locator("form button.primary").click();
    await p.locator("main h1").first().waitFor();
  };
  await signIn();
  await badge.waitFor();
  assert.equal(requests.at(-1).tenant, pilot);
  hasDemo = false;
  await signIn();
  assert.equal(requests.at(-1).tenant, tenant);
  assert.equal(await badge.count(), 0);
  assert.deepEqual(issues, []);
  console.log(
    "Pages asset simulation, workspace persistence and revoked membership fallback passed",
  );
} finally {
  await b.close();
}
