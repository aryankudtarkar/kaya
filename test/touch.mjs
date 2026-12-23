import { chromium, webkit } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { AxeBuilder } from "@axe-core/playwright";
const engine = process.env.KAYA_BROWSER || "chromium";
const port = engine === "chromium" ? 4472 : 4473,
  dir = ".local/touch/" + engine;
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
try {
  for (const width of [320, 390, 844, 768, 430, 360, 1024, 1440]) {
    const ctx = await b.newContext({
      hasTouch: true,
      isMobile: true,
      viewport: {
        width,
        height: width === 844 ? 390 : width === 320 ? 568 : 844,
      },
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(5500);
    p.on("pageerror", (e) => issues.push([width, e.message]));
    const tap = (name) =>
      p.getByRole("button", { name, exact: true }).first().tap();
    async function snap(label) {
      await p.waitForTimeout(310);
      const bad = await p.evaluate(() =>
        [
          ...document.querySelectorAll(
            ".drawer,.pickerPanel,.sourceDialog[open],.filterSheet[open],.chatControls",
          ),
        ]
          .filter((x) => {
            const r = x.getBoundingClientRect();
            return (
              x.scrollWidth > x.clientWidth + 2 ||
              r.x < -1 ||
              r.y < -1 ||
              r.right > innerWidth + 1 ||
              r.bottom > innerHeight + 1
            );
          })
          .map((x) => x.className),
      );
      if (bad.length) issues.push([width, label, bad]);
      await p.screenshot({ path: dir + "/" + width + "-" + label + ".png" });
      results.push([width, label]);
    }
    try {
      await p.goto("http://127.0.0.1:" + port + "/app");
      await tap("Alerts");
      await snap("alerts");
      await tap("Close");
      await p.locator(".drawer").waitFor({ state: "detached" });
      if (width <= 1000) await tap("Open navigation");
      await tap("Cases");
      await tap("Import CSV");
      const file = p.locator(".drawer input[type=file]");
      await snap("import");
      const upload = (content) =>
        file.setInputFiles({
          name: "Synthetic QA portfolio with long filename 2026.csv",
          mimeType: "text/csv",
          buffer: Buffer.from(content),
        });
      await upload(
        "id,city,amount,branch with a very long name for the mapping review\nDEMO-201,Pune,-2,Pune",
      );
      await p.locator(".mapping").first().waitFor();
      await snap("mapping");
      if (width === 320) {
        const { violations } = await new AxeBuilder({ page: p })
          .include(".drawer")
          .analyze();
        for (const v of violations)
          issues.push([width, v.id, v.nodes[0].target]);
      }
      await p.locator(".mapping .picker").first().tap();
      await snap("mapping-options");
      await p.getByRole("option", { name: "id", exact: true }).tap();
      await tap("Validate import");
      await p.locator(".drawer .warning").waitFor();
      await snap("issues");
      await upload("id,city,amount\nDEMO-201,Pune,20000");
      await p.locator(".drawer .warning").waitFor({ state: "hidden" });
      await tap("Validate import");
      await p.getByRole("button", { name: "Confirm import" }).waitFor();
      await snap("valid");
      await tap("Close");
      await p.locator(".drawer").waitFor({ state: "detached" });
      if (width <= 1000) await tap("Open navigation");
      await p.locator("nav .createChat").tap();
      await tap("How many cases are open?");
      await p.locator(".cite").first().tap();
      await p.locator(".sourceDialog[open]").waitFor();
      await snap("evidence");
      await p.touchscreen.tap(4, 4);
      await p.locator(".sourceDialog[open]").waitFor({ state: "hidden" });
      await snap("dismissed");
      console.log(width, "done", issues.length);
    } catch (e) {
      issues.push([width, e.message.slice(0, 380)]);
      console.log(issues.at(-1));
      await snap("error");
      if (issues.filter((i) => i.length === 2).length >= 2) break;
    } finally {
      await ctx.close();
    }
  }
  assert.equal(issues.length, 0, JSON.stringify(issues.slice(0, 5)));
} finally {
  writeFileSync(
    dir + "/checks.json",
    JSON.stringify({ issues, results }, null, 2),
  );
  server.kill();
  await b.close();
}
