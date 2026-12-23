import { chromium, webkit } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { AxeBuilder } from "@axe-core/playwright";
const engine = process.env.KAYA_BROWSER || "chromium";
const port = engine === "chromium" ? 4470 : 4471,
  dir = ".local/cases/" + engine;
mkdirSync(dir, { recursive: true });
const server = spawn(process.execPath, ["server.mjs"], {
  env: {
    ...process.env,
    KAYA_EPHEMERAL: "1",
    KAYA_LIVE_AI: "0",
    KAYA_PORT: String(port),
  },
  stdio: ["ignore", "pipe", "inherit"],
});
await once(server.stdout, "data");
const b = await { chromium, webkit }[engine].launch();
const issues = [],
  results = [];
async function audit(role) {
  const ctx = await b.newContext({ reducedMotion: "no-preference" }),
    p = await ctx.newPage();
  p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => issues.push([role, e.message]));
  await p.goto("http://127.0.0.1:" + port + "/app");
  if (role) {
    await p.locator(".topLine .profile").click();
    await p.getByRole("option").nth(role).click();
    await p.waitForFunction(
      (i) => document.querySelector(".topLine select")?.value === String(i),
      role,
    );
  }
  await p.locator(".primaryTabs button").nth(1).click();
  await p.locator(".casegrid button").first().click();
  await p.locator(".casehead").waitFor();
  for (const width of [320, 1440, 390, 844, 360, 430, 768, 1024, 1280, 1920]) {
    await p.setViewportSize({
      width,
      height: width === 844 ? 390 : width === 320 ? 600 : 850,
    });
    const seen = [];
    async function check(name) {
      await p.waitForTimeout(90);
      const bad = await p.evaluate(() => {
        const section = document.querySelector("main>section");
        const failures = [];
        if (section.scrollWidth > section.clientWidth + 2)
          failures.push("document overflow");
        for (const el of section.querySelectorAll(
          "article,.editform,.pair,.casehead,.picker,.assistance,input:not([type=checkbox]),textarea,button",
        )) {
          const r = el.getBoundingClientRect();
          if (!r.width || el.closest(".tabs,.scroll,details:not([open])"))
            continue;
          if (
            r.x < -1 ||
            r.right > innerWidth + 1 ||
            (!el.matches("input,textarea") &&
              el.scrollWidth > el.clientWidth + 3)
          )
            failures.push(
              el.tagName +
                "." +
                el.className +
                ":" +
                Math.ceil(r.width) +
                "/" +
                el.scrollWidth,
            );
        }
        return failures;
      });
      if (bad.length) issues.push([role, width, name, bad]);
      await p.screenshot({
        path: dir + "/" + role + "-" + width + "-" + seen.length + ".jpg",
        quality: 70,
      });
      seen.push(name);
    }
    async function poke(target) {
      await target.hover();
      await p.mouse.move(2, 2);
      await target.click();
    }
    const tabs = p.locator("main .casehead ~ .tabs button");
    assert.equal(await tabs.count(), 5);
    for (const i of [1, 2, 3, 4, 0]) {
      const tab = tabs.nth(i);
      await poke(tab);
      await check("tab " + i);
      await p.mouse.click(2, 2);
    }
    const actions = p.locator(
      "main .split .pills button[aria-pressed]:enabled",
    );
    for (const btn of await actions.all()) {
      const name = await btn.innerText();
      await poke(btn);
      const form = p.locator("form.editform").last();
      await form.waitFor();
      await check(name);
      for (const control of await form
        .locator("input:visible,textarea:visible,button.picker")
        .all()) {
        await poke(control);
        if (await p.locator(".pickerPanel").count()) {
          await check(name + " picker");
          await p.keyboard.press("Escape");
        }
        if (await control.evaluate((e) => e.tagName === "TEXTAREA"))
          await control.fill("Synthetic draft ".repeat(36));
        await p.mouse.click(2, 2);
        await p.keyboard.press("Escape");
      }
    }
    const help = p.locator(".assistance summary");
    if (await help.count()) {
      await poke(help);
      await check("assistance");
      await poke(help);
    }
    if ([320, 1440].includes(width)) {
      const { violations } = await new AxeBuilder({ page: p })
        .include("main>section")
        .analyze();
      for (const v of violations)
        issues.push([role, width, v.id, v.nodes[0]?.target]);
    }
    console.log(role, width, seen.length, issues.length);
    results.push({ role, width, seen });
  }
  await ctx.close();
}
try {
  for (const pair of [
    [0, 1],
    [4, 6],
  ])
    await Promise.all(pair.map(audit));
  assert.equal(issues.length, 0, JSON.stringify(issues.slice(0, 5)));
} finally {
  writeFileSync(
    dir + "/checks.json",
    JSON.stringify({ issues, results }, null, 2),
  );
  server.kill();
  await b.close();
}
