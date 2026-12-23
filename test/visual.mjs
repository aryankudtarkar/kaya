// Run against an isolated synthetic fixture. Never target a lender instance.
import { chromium, webkit, firefox } from "playwright";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { once } from "node:events";
import assert from "node:assert/strict";
const engine = process.env.KAYA_BROWSER || "chromium";
const port = engine === "webkit" ? 4332 : 4331;
const browser = await { chromium, webkit, firefox }[engine].launch({
  timeout: 20000,
});
const server = spawn(process.execPath, ["server.mjs"], {
  env: { ...process.env, KAYA_PORT: String(port), KAYA_EPHEMERAL: "1" },
  stdio: ["ignore", "pipe", "inherit"],
});
const path = (process.env.KAYA_CAPTURES || ".local/visual") + "/" + engine;
mkdirSync(path, { recursive: true });
const results = [],
  failures = [];
try {
  await Promise.race([
    once(server.stdout, "data"),
    once(server, "exit").then(() => {
      throw Error("Server failed");
    }),
  ]);
  const p = await browser.newPage({
    reducedMotion: "reduce",
    viewport: { width: 1440, height: 900 },
  });
  p.setDefaultTimeout(6500);
  p.on("pageerror", (e) => failures.push(String(e)));
  await p.goto("http://127.0.0.1:" + port + "/app");
  const sizes = [
    [1440, 900],
    [390, 844],
    [320, 640],
    [360, 800],
    [430, 932],
    [768, 1024],
    [1024, 768],
    [1280, 720],
    [1920, 1080],
    [844, 390],
  ];
  async function capture(label, width, height) {
    await p.setViewportSize({ width, height });
    await p.locator("main h1").first().waitFor();
    await p.evaluate(async () => {
      await document.fonts.ready;
      await new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(r)),
      );
    });
    const data = await p.evaluate(() => ({
      overlap: [...document.querySelectorAll(".phoneTabs")].some(
        (b) =>
          b.clientHeight &&
          b.getBoundingClientRect().top + 1 <
            document.querySelector("main>section").getBoundingClientRect()
              .bottom,
      ),
      title: document.querySelector("main h1")?.textContent,
      overflow: Math.max(
        document.documentElement.scrollWidth - window.innerWidth,
        ...Array.from(
          document.querySelectorAll("main>section"),
          (s) => s.scrollWidth - s.clientWidth,
        ),
      ),
      clipped: [...document.querySelectorAll("button,input,select")]
        .filter(
          (b) =>
            b.getBoundingClientRect().width > 0 &&
            (b.getBoundingClientRect().left < -2 ||
              b.getBoundingClientRect().right > window.innerWidth + 2) &&
            !b.closest(".tabs,.scroll,.tablewrap"),
        )
        .map((e) => e.textContent.slice(0, 40))
        .slice(0, 5),
    }));
    results.push({ label, width, height, ...data });
    if (data.overflow > 1 || data.overlap || data.clipped.length || !data.title)
      failures.push([label, width, data.overflow, data.clipped, data.overlap]);
    await p.screenshot({
      path: path + "/" + label + "-" + width + ".png",
      animations: "disabled",
    });
  }
  for (const [id, role] of [
    [0, "manager"],
    [1, "field"],
    [4, "caller"],
    [6, "executive"],
  ]) {
    await p.setViewportSize({ width: 1440, height: 900 });
    const identity = p.getByRole("button", { name: "Demo identity" });
    if (id) {
      const r = p.waitForResponse((r) => r.url().endsWith("/api"));
      await identity.click();
      await p.getByRole("option").nth(id).click();
      await r;
    }
    await p.waitForFunction(
      (id) => document.querySelector(".topLine select")?.value === String(id),
      id,
    );
    const more = p.getByRole("button", { name: "More tools", exact: true });
    if (
      (await more.count()) &&
      (await more.getAttribute("aria-expanded")) === "false"
    )
      await more.click();
    const menu = p.locator("nav button.workLink");
    const n = await menu.count();
    for (let i = 0; i < n; i++) {
      await p.setViewportSize({ width: 1440, height: 900 });
      await p.waitForFunction(() => matchMedia("(min-width: 1400px)").matches);
      await (i < 2 ? p.locator(".primaryTabs button") : menu).nth(i).click();
      await p.waitForFunction(
        (i) =>
          document
            .querySelectorAll("nav button.workLink")
            [i]?.getAttribute("aria-current") === "page",
        i,
      );
      await p.mouse.move(0, 0);
      await p.locator("main h1").first().waitFor();
      for (const [width, height] of sizes)
        await capture(role + "-" + i, width, height);
    }
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.locator(".primaryTabs button").first().click();
    await p.getByRole("button", { name: "New conversation" }).click();
    for (const [width, height] of sizes)
      await capture(role + "-chat", width, height);
    await p.keyboard.press("Escape");
  }
  assert.equal(failures.length, 0, JSON.stringify(failures));
} finally {
  writeFileSync(
    path + "/results.json",
    JSON.stringify({ results, failures }, null, 2),
  );
  server.kill();
  await browser.close();
}
