import { chromium, webkit } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const server = spawn(process.execPath, ["server.mjs"], {
  env: { ...process.env, KAYA_EPHEMERAL: "1", KAYA_PORT: "4396" },
});
const base = "http://127.0.0.1:4396";
const path = ".local/landing";
mkdirSync(path, { recursive: true });
const errors = [];
try {
  await once(server.stdout, "data");
  for (const engine of [chromium, webkit]) {
    const b = await engine.launch();
    try {
      const p = await b.newPage({ reducedMotion: "reduce" });
      p.setDefaultTimeout(6500);
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("request", (r) => {
        if (
          p.url().startsWith(base + "/home") &&
          (r.url().includes("/api") || r.url().includes("supabase.co"))
        )
          errors.push(r.url());
      });
      await p.goto(base);
      await p.waitForURL(base + "/home");
      await p.waitForSelector(".tour");
      await p.evaluate(() => document.fonts.ready);
      const actions = p.locator("a.request");
      assert.equal(await actions.count(), 3);
      for (const a of await actions.all()) {
        assert.equal(await a.innerText(), "Request a demo");
        assert.match(
          await a.getAttribute("href"),
          /^mailto:aryansk1408@gmail\.com\?subject=/,
        );
      }
      for (const a of await p.locator('a[href="/app"]').all())
        assert.equal((await a.textContent()).trim(), "Log in");
      assert.doesNotMatch(
        await p.locator("body").innerText(),
        /nudge|test mode|calls per day|download brief|see the demo|try the demo/i,
      );
      for (const a of await p.locator('a[href^="#"]').all())
        assert.equal(await p.locator(await a.getAttribute("href")).count(), 1);
      for (const width of [1440, 390, 320, 430, 768, 1024, 1280, 1920]) {
        await p.setViewportSize({ width, height: 900 });

        await p.evaluate(() => scrollTo(0, 0));
        const issues = await p.evaluate(() =>
          Array.from(document.querySelectorAll(".home *"))
            .filter(
              (e) =>
                e.clientWidth &&
                (e.getBoundingClientRect().right > innerWidth + 2 ||
                  e.getBoundingClientRect().left < -2 ||
                  (e.scrollWidth > e.clientWidth + 3 && !e.closest("svg"))),
            )
            .map((e) => [
              e.className || e.tagName,
              e.scrollWidth,
              e.clientWidth,
            ])
            .slice(0, 12),
        );
        console.log(engine.name(), width, JSON.stringify(issues));
        if (issues.length) errors.push([width, issues]);
        if (engine === chromium && [390, 1440, 320].includes(width))
          await p.screenshot({
            path: path + "/" + width + ".png",
            fullPage: true,
          });
        assert.equal(await p.locator(".home img,.home picture").count(), 0);
        assert.equal(await p.locator(".film[inert]").count(), 3);
        assert.equal(
          await p
            .locator(
              ".film :is(a, button, input, select, textarea, [tabindex], [role=button])",
            )
            .count(),
          0,
        );
        await p.locator(".demoShell .drawPlot").waitFor();
        if (width === 390) {
          await p.getByLabel("Toggle navigation").click();
          await p.locator('nav a[href="#controls"]').click();
          await p.waitForURL("**/home#controls");
        }
      }
      if (engine === chromium) {
        await Promise.all(
          [320, 390, 768, 1440].map(async (width) => {
            const film = await b.newPage({ viewport: { width, height: 850 } });
            film.on("pageerror", (e) => errors.push(e.message));
            await film.goto(base + "/home#demo");
            await film.locator(".demoShell").scrollIntoViewIfNeeded();
            for (const scene of [
              ".introDemo",
              ".thinking",
              ".drawPlot",
              ".followup",
              ".queueList",
              ".loanPeek",
              ".loads",
              ".historyDemo",
              ".introDemo",
            ]) {
              await film
                .locator(".demoScene " + scene)
                .waitFor({ timeout: 9000 });
              await film.waitForTimeout(480);
              const clipped = await film
                .locator(".demoScene, .queueList, .demoMain, .steps")
                .evaluateAll((nodes) =>
                  nodes
                    .filter(
                      (n) =>
                        n.scrollHeight > n.clientHeight + 3 ||
                        n.scrollWidth > n.clientWidth + 3,
                    )
                    .map((n) => [
                      n.className,
                      n.scrollHeight - n.clientHeight,
                      n.scrollWidth - n.clientWidth,
                    ]),
                );
              if (clipped.length) errors.push([width, scene, clipped]);
            }
            await film.locator(".visitDemo").scrollIntoViewIfNeeded();
            await film
              .locator(".visitInner")
              .getByText("Visit recorded")
              .waitFor();
            await film.locator(".compactDecision").scrollIntoViewIfNeeded();
            await film
              .locator(".compactDecision")
              .getByText("No assignments changed")
              .waitFor();
            await film.close();
          }),
        );
      }
      await p.locator('nav a[href="/app"]').click();
      await p.waitForURL(base + "/app");
      await p.waitForSelector(".shell");
      await p.reload();
      await p.waitForSelector(".shell");
      await p.goto(base + "/#case/KL-10497");
      await p.waitForURL(/\/app/);
    } finally {
      await b.close();
    }
  }
} finally {
  server.kill();
}
assert.deepEqual(errors, []);
