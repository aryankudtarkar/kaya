import { chromium, webkit } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
import { AxeBuilder } from "@axe-core/playwright";
import { seed, users } from "../api/data.mjs";
import { snapshot } from "../api/engine.mjs";
import { mkdirSync } from "node:fs";
const engine = process.env.KAYA_BROWSER || "chromium";
const browser = await { chromium, webkit }[engine].launch();
const port = engine === "chromium" ? 4391 : 4392;
const server = spawn(process.execPath, ["server.mjs"], {
  env: { ...process.env, KAYA_PORT: String(port), KAYA_EPHEMERAL: "1" },
  stdio: ["ignore", "pipe", "inherit"],
});
const base = ".local/experience/" + engine;
mkdirSync(base, { recursive: true });
try {
  await once(server.stdout, "data");
  const context = await browser.newContext({
    reducedMotion: "reduce",
    viewport: { width: 1440, height: 900 },
  });
  const p = await context.newPage();
  p.setDefaultTimeout(7000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 130));
  });
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.goto("http://127.0.0.1:" + port + "/app");
  const db = seed();
  for (const [i, u] of users.entries()) {
    if (i) {
      await p.getByRole("button", { name: /Demo identity/ }).click();
      await p.getByRole("option").nth(i).click();
      await p
        .locator(".topLine .profile")
        .filter({ hasText: u.name })
        .waitFor();
    }
    const expected = snapshot(db, u).cases.length;
    for (const width of [1440, 390]) {
      await click("New conversation");
      await p.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await p.locator(".scopeBar").waitFor();
      const subset = !(await p.locator(".scopeBar").innerText()).includes(
        expected + " cases in scope",
      );
      assert.equal(await p.locator(".turn").count(), 0);
      const input = p.getByRole("textbox", { name: "Ask Kaya", exact: true });
      await input.fill("How many cases are open?");
      await input.press("Enter");
      if (subset) await click("All accessible cases · " + expected);
      await p
        .locator(".scopeBar")
        .getByText(new RegExp(expected + " cases in scope"))
        .waitFor();
      const cite = p.locator(".cite").first();
      await cite.click();
      const modal = p.locator("dialog.sourceDialog[open]");
      await modal.getByRole("button", { name: "Close evidence" }).waitFor();
      await p.screenshot({ path: base + "/" + i + "-" + width + ".png" });
      assert(
        await modal.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      );
      const { violations } = await new AxeBuilder({ page: p })
        .include("dialog[open]")
        .analyze();
      for (const v of violations)
        errors.push([i, width, v.id, v.nodes[0].target]);
      await p.keyboard.press("Escape");
      await modal.waitFor({ state: "hidden" });
      assert(await cite.evaluate((el) => document.activeElement === el));
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await p.setViewportSize({ width: 1440, height: 900 });
      console.log(i, u.role, width, expected);
    }
  }
  assert.deepEqual(errors, []);
} finally {
  server.kill();
  await browser.close();
}
