// A local, in-memory portfolio only. Exercise one instance of each repeated row control.
import { once } from "node:events";
import { chromium, webkit } from "playwright";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const engine = process.env.KAYA_BROWSER || "chromium";
const dir = (process.env.KAYA_CAPTURES || ".local/stress") + "/" + engine;
mkdirSync(dir, { recursive: true });
const port = engine === "webkit" ? 4439 : 4438;
const server = spawn(process.execPath, ["server.mjs"], {
  env: {
    ...process.env,
    KAYA_PORT: String(port),
    KAYA_EPHEMERAL: "1",
    KAYA_LIVE_AI: "0",
  },
  stdio: ["ignore", "pipe", "inherit"],
});
await once(server.stdout, "data");
const browser = await { chromium, webkit }[engine].launch();
const sizes = [
  [390, 844],
  [1440, 900],
  [320, 640],
  [844, 390],
  [360, 800],
  [430, 932],
  [768, 1024],
  [1024, 768],
  [1280, 720],
  [1920, 1080],
];
const targets =
  'main>section :is(button,summary,input:not([type=hidden]),textarea,[role=button],a[href],[tabindex="0"])';
function controls(nodes) {
  const seen = new Set(),
    list = [];
  for (const [index, e] of nodes.entries()) {
    if (
      !e.getClientRects().length ||
      e.closest("[hidden],[inert]") ||
      e.matches(":disabled")
    )
      continue;
    const label = (
      e.getAttribute("aria-label") ||
      e.title ||
      e.placeholder ||
      e.innerText ||
      e.type ||
      e.tagName
    )
      .trim()
      .slice(0, 65);
    const repeat = e.closest(
      "tr,.casegrid,.monthRow,.barrow,.eventline,.ledgerCard",
    );
    const key = [
      e.tagName,
      e.className,
      e.type,
      e.parentElement.className,
      repeat
        ? e.closest("td")?.cellIndex
        : e.tagName === "SUMMARY"
          ? label.split("\n")[0].replace(/#\d+/, "#")
          : e.closest("label")?.innerText || label,
    ].join("/");
    if (seen.has(key)) continue;
    seen.add(key);
    list.push({ index, label, key });
  }
  return list;
}
async function run(role, width, height) {
  const p = await browser.newPage({
    viewport: { width, height },
    reducedMotion: "no-preference",
  });
  await p.addInitScript(() => {
    window.webkitSpeechRecognition = window.SpeechRecognition = undefined;
  });
  const report = [],
    issues = [];
  p.setDefaultTimeout(3000);
  p.on("pageerror", (e) => issues.push(["exception", e.message]));
  p.on("dialog", (d) => d.dismiss());
  const prefix = dir + "/" + role + "-" + width;
  try {
    await p.goto("http://127.0.0.1:" + port + "/app");
    await p.locator(".topLine .profile").waitFor();
    if (role) {
      await p.getByRole("button", { name: "Demo identity" }).click();
      await p.getByRole("option").nth(role).click();
      await p.waitForFunction(
        (i) => document.querySelector(".topLine select")?.value === String(i),
        role,
      );
    }
    await p.evaluate(() =>
      document
        .querySelector('nav [aria-label="More tools"][aria-expanded=false]')
        ?.click(),
    );
    const pages = await p
      .locator("nav .workLink")
      .evaluateAll((list) => list.map((e) => e.getAttribute("aria-label")));
    pages.push("New conversation");
    assert(pages.length >= 7);
    for (const page of pages) {
      if (process.env.KAYA_SCREEN && page !== process.env.KAYA_SCREEN) continue;
      const reset = async () => {
        await p.evaluate((name) => {
          const link = Array.from(
            document.querySelectorAll("nav .workLink,nav .createChat"),
          ).find((e) => e.getAttribute("aria-label") === name);
          if (!link) throw Error("Missing page " + name);
          link.click();
        }, page);
        await p.waitForFunction(
          (name) =>
            name === "New conversation"
              ? document.querySelector(".welcome")
              : document
                  .querySelector("nav .workLink[aria-current=page]")
                  ?.getAttribute("aria-label") === name,
          page,
        );
        await p.locator("main h1").first().waitFor();
      };
      await reset();
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(300);
      const items = await p.locator(targets).evaluateAll(controls);
      if (!items.length) issues.push([page, "empty"]);
      for (const item of items) {
        const { key, label } = item;
        const id = report.length;
        const log = { page, label, key, id };
        report.push(log);
        const shot = async (state) =>
          p.screenshot({
            path: prefix + "-" + id + "-" + state + ".jpg",
            quality: 64,
          });
        try {
          let found = (await p.locator(targets).evaluateAll(controls)).find(
            (i) => i.key === key,
          );
          if (!found) {
            await p.evaluate(() =>
              document.querySelector("nav .createChat").click(),
            );
            await reset();
            found = (await p.locator(targets).evaluateAll(controls)).find(
              (i) => i.key === key,
            );
          }
          if (!found) {
            issues.push([page, id, label, "missing"]);
            continue;
          }
          const b = p.locator(targets).nth(found.index);
          const pos = await b.evaluate((el) => {
            el.scrollIntoView({
              block: "center",
              inline: "nearest",
              behavior: "instant",
            });
            for (const a of el.getAnimations({ subtree: true }))
              if (
                a instanceof CSSAnimation &&
                Number.isFinite(a.effect.getTiming().iterations)
              )
                a.finish();
            const r = el.getBoundingClientRect();
            return [r.x + r.width / 2, r.y + r.height / 2, r.width, r.height];
          });
          log.size = pos.slice(2).map(Math.round);
          if (
            log.size[0] < 24 &&
            log.size[1] > 44 &&
            /^[A-Za-z]{3,}$/.test(label)
          )
            issues.push([page, id, label, "wrapped vertically"]);

          await b.hover({ timeout: 1200 });
          await p.waitForTimeout(70);
          if (width === 390 || width === 1440) await shot("hover");
          const moved = await b.evaluate((el) => {
            const base = el.getBoundingClientRect();
            window.replays = [];
            window.onanimationstart = (e) => {
              if (e.target === el || el.contains(e.target))
                window.replays.push(e.animationName);
            };
            return [base.width, base.height];
          });
          await p.mouse.move(1, 1);
          await p.waitForTimeout(100);
          const leave = await b.evaluate((el) => {
            const r = el.getBoundingClientRect();
            window.onanimationstart = null;
            return [r.width, r.height, window.replays];
          });
          if (
            leave[2].length ||
            moved.some((v, i) => Math.abs(v - leave[i]) > 2)
          )
            issues.push([page, id, label, "motion", moved, leave]);
          if (width === 390 || width === 1440) await shot("leave");
          await b.click({ timeout: 1300 });
          await p.waitForTimeout(260);
          const check = await p.evaluate(() => {
            const root = document.querySelector("main>section");
            const overflow = Math.max(
              document.documentElement.scrollWidth - innerWidth,
              root.scrollWidth - root.clientWidth,
            );
            const bad = [
              ...document.querySelectorAll(
                ".pickerPanel,dialog[open],.drawer,[role=menu]",
              ),
            ]
              .filter((e) => {
                const r = e.getBoundingClientRect();
                return (
                  r.width &&
                  (r.left < -2 ||
                    r.top < -2 ||
                    r.right > innerWidth + 2 ||
                    r.bottom > innerHeight + 2 ||
                    e.scrollWidth > e.clientWidth + 2)
                );
              })
              .map((e) => e.className);
            return {
              overflow,
              bad,
              title: document.querySelector("main h1")?.textContent,
              picker: !!document.querySelector(".pickerPanel"),
            };
          });
          Object.assign(log, check);
          if (check.overflow > 1 || check.bad.length)
            issues.push([page, id, label, check]);
          await shot("open");
          await p.mouse.click(1, 1);
          await p.waitForTimeout(75);
          if (check.picker && (await p.locator(".pickerPanel").count()))
            issues.push([page, id, label, "stuck"]);
          if (width === 390 || width === 1440 || check.picker)
            await shot("away");
          log.done = true;
        } catch (e) {
          issues.push([page, id, label, e.message.slice(0, 235)]);
        }
        await p.keyboard.press("Escape");
        await reset();
      }
    }
  } finally {
    writeFileSync(
      prefix + ".json",
      JSON.stringify({ report, issues }, null, 2),
    );
    console.log(role, width, report.length, issues.length);
    await p.close();
  }
  return issues.length;
}
try {
  const jobs = sizes
    .filter(
      ([w]) => !process.argv[2] || process.argv.slice(2).includes(String(w)),
    )
    .flatMap(([w, h]) => [0, 1, 4, 6].map((r) => [r, w, h]));
  let errors = 0;
  await Promise.all(
    Array.from({ length: 5 }, async () => {
      while (jobs.length) {
        const count = await run(...jobs.shift());
        errors += count;
      }
    }),
  );
  assert.equal(errors, 0);
} finally {
  server.kill();
  await browser.close();
}
