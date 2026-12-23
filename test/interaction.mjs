import { seed, users } from "../api/data.mjs";
import { snapshot } from "../api/engine.mjs";
const portfolio = snapshot(seed(), users[0]).cases;
const eligible = portfolio.filter(
  (c) =>
    ["Call", "Field"].includes(c.route) &&
    c.owner === null &&
    !c.contactHold &&
    c.open,
);
const fieldCount = portfolio.filter((c) => c.route === "Field").length;
import { chromium, webkit } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const engine = process.env.KAYA_BROWSER || "chromium";
const folder = ".local/interaction/" + engine;
mkdirSync(folder, { recursive: true });
const browser = await { chromium, webkit }[engine].launch();
const server = spawn(process.execPath, ["server.mjs"], {
  env: { ...process.env, KAYA_PORT: "4338", KAYA_EPHEMERAL: "1" },
  stdio: ["ignore", "pipe", "inherit"],
});
const errors = [],
  issues = [],
  checks = [];
try {
  await Promise.race([
    once(server.stdout, "data"),
    once(server, "exit").then(() => {
      throw Error("No fixture");
    }),
  ]);
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const p = await context.newPage();
  p.setDefaultTimeout(4200);
  p.on("pageerror", (e) => errors.push(e.message));
  const button = (name) =>
    p.getByRole("button", { name: new RegExp("^" + name + "( · |$)") });
  const click = (name) => button(name).click();
  const view = async (width, height = 760) => {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(80);
  };
  async function check(label, axe = false) {
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(120);
    const data = await p.evaluate(() => {
      const rect = (s) => document.querySelector(s)?.getBoundingClientRect();
      const area = document.querySelector("main>section");
      const nav = rect(".phoneTabs"),
        menu = rect(".pickerPanel");
      return {
        width: innerWidth,
        overflow: Math.max(
          document.body.scrollWidth - innerWidth,
          area ? area.scrollWidth - area.clientWidth : 0,
        ),
        overlap: nav?.height ? rect("main>section").bottom - nav.top : 0,
        menuGap: menu
          ? Math.min(
              menu.x,
              menu.y,
              innerWidth - menu.right,
              innerHeight - menu.bottom,
            )
          : null,
        focus:
          document.activeElement.getAttribute("role") ||
          document.activeElement.tagName,
      };
    });
    checks.push({ label, ...data });
    await p.screenshot({ path: folder + "/" + label + ".png" });
    if (
      data.overflow > 1 ||
      data.overlap > 1 ||
      (data.menuGap !== null && data.menuGap < 10)
    )
      errors.push({ label, ...data });
    if (axe) {
      const r = await new AxeBuilder({ page: p })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      for (const v of r.violations)
        issues.push([
          label,
          v.id,
          v.nodes.length,
          v.nodes.slice(0, 8).map((n) => [n.target, n.failureSummary]),
        ]);
    }
  }
  await view(1440, 900);
  await p.goto("http://127.0.0.1:4338/app");
  if (p.viewportSize().width <= 1000) await click("Open navigation");
  await click("Portfolio snapshot");
  await p.locator(".decision").first().waitFor();
  await check("overview", true);
  await click("Cases");
  await click("All cities");
  await check("cities", true);
  await p.keyboard.press("Escape");
  assert.equal(await p.locator(".pickerPanel").count(), 0);
  assert(
    await button("All cities").evaluate((b) => b === document.activeElement),
  );
  await click("All cities");
  await p.waitForFunction(
    () => document.activeElement.getAttribute("role") === "listbox",
  );
  await p.keyboard.press("Tab");
  await p.waitForTimeout(80);
  assert(
    await button("All routes").evaluate((b) => b === document.activeElement),
  );
  for (const width of [1001, 1000, 701, 700, 390, 320, 844]) {
    await view(width, width === 844 ? 390 : 640);
    await click("Sort");
    await check("sort-" + width);
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("Enter");
    assert.equal(await p.locator(".pickerPanel").count(), 0);
  }
  await view(320, 640);
  await click("Filters");
  await click("Case status");
  await p.getByRole("option", { name: /On hold/ }).click();
  await click("Apply");
  await p
    .locator(".applied")
    .getByText("On hold")
    .or(p.getByText("On hold", { exact: true }))
    .first()
    .waitFor();
  await p.locator(".phoneFilters.btn").click();
  await click("Clear");
  await click("All routes");
  await check("routes", true);
  await p.getByRole("option", { name: "Field", exact: true }).click();
  await click("Cancel");
  await p.locator(".phoneFilters.btn").click();
  await click("Clear");
  assert.equal(await button("All routes").innerText(), "All routes");
  await click("All routes");
  await p.getByRole("option", { name: "Field", exact: true }).click();
  await click("Apply");
  await check("filtered", true);
  await click("Ask Kaya");
  const scope = p.locator(".scopeBar");
  await scope.waitFor();
  assert.match(
    await scope.innerText(),
    new RegExp(fieldCount + " cases in scope"),
  );
  await check("scope", true);
  await p
    .getByRole("button", { name: "How many cases are open?", exact: true })
    .click();
  await check("scope-question", true);
  await click("Field");
  await p.getByText("View breakdown", { exact: true }).last().click();
  assert.equal(
    await p.locator(".facts strong").first().innerText(),
    String(fieldCount),
  );
  await check("answer", true);
  await click("New conversation");
  assert.match(
    await scope.innerText(),
    new RegExp(fieldCount + " cases in scope"),
  );
  await click("Allocate unassigned cases");
  await click("Check proposal");
  await p.locator(".drawer").waitFor();
  assert.match(
    await p.locator(".drawer").innerText(),
    new RegExp("Field · " + fieldCount + " in scope"),
  );
  assert.match(
    await p.locator(".drawer").innerText(),
    new RegExp(
      eligible.filter((c) => c.route === "Field").length + " proposed actions",
    ),
  );
  await check("scoped-draft");
  await click("Reject");
  await p.getByText("Proposal rejected").waitFor();
  await p.locator(".scopeChoice").click();
  assert.match(
    await scope.innerText(),
    new RegExp(portfolio.length + " cases in scope"),
  );
  await click("Open navigation");
  await click("Cases");
  await click("Filters");
  await click("All routes");
  await p.getByRole("option", { name: "Field", exact: true }).click();
  await click("Apply");
  await button("Show more").scrollIntoViewIfNeeded();
  assert(
    await button("Show more").evaluate((b) => {
      const r = b.getBoundingClientRect();
      return (
        document
          .elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
          ?.closest("button") === b
      );
    }),
  );
  await click("More");
  await click("More tools");
  await click("Audit explorer");
  await click("Filters");
  await p
    .locator("dialog[open]")
    .getByLabel("From", { exact: true })
    .fill("2026-10-21");
  await p.locator("dialog[open]").getByLabel("Through").fill("2026-09-20");
  assert(await button("Apply").isDisabled());
  await check("invalid", true);
  await click("Clear");
  await click("Apply");
  await check("audit", true);
  await view(1280);
  await click("Allocation");
  await p
    .getByRole("checkbox", {
      name: new RegExp(
        "^Select (" + eligible.map((c) => c.id).join("|") + ")$",
      ),
    })
    .first()
    .check();
  await click("Choose agent");
  await p.locator(".pickerFind input").fill("zzzzz");
  await p.getByText("No matches.", { exact: false }).waitFor();
  await p.locator(".pickerFind input").fill("");
  await check("agent", true);
  await p.keyboard.press("Escape");
  await click("New conversation");
  await check("ask", true);
  await p.locator("textarea").fill("Allocate unassigned cases");
  await p.locator("textarea").press("Enter");
  await click("Selected cases");
  await click("Check proposal");
  await check("review", true);
  await click("Reject");
  await view(390, 844);
  await click("Voice language");
  await check("language");
  await p.getByRole("option", { name: "मराठी" }).click();
  assert.match(await button("Voice language").innerText(), /मराठी/);
  await p.route("**/api", async (route) => {
    const r = await route.fetch();
    const data = await r.json();
    if (data.cases) {
      data.cases = data.cases.slice(0, 1);
      Object.assign(data.cases[0], {
        id: "LOAN-" + "A".repeat(64),
        city: "मुंबई पुणे नागपूर " + "नगर".repeat(32),
        amount: 1234567890,
        score: null,
        dpd: null,
      });
    }
    await route.fulfill({ response: r, json: data });
  });
  await p.reload();
  if (p.viewportSize().width <= 1000) await click("Open navigation");
  await click("Portfolio snapshot");
  await p.locator(".decision").first().waitFor();
  await click("Cases");
  await check("long", true);
  await click("Filters");
  await click("All cities");
  await check("long-option");
  await p.keyboard.press("Escape");
  await click("Cancel");
  await p.getByLabel("Search cases").fill("nothing matches");
  await click("Clear filters");
  await check("cleared");
  await p.unroute("**/api");
  await p.route("**/api", async (route) => {
    const r = await route.fetch();
    const data = await r.json();
    data.cases = [];
    await route.fulfill({ response: r, json: data });
  });
  await p.reload();
  await click("Open navigation");
  await click("Cases");
  await p.getByText("No cases in this workspace").waitFor();
  await check("empty", true);
  await p.unroute("**/api");
  await p.route("**/api", (route) =>
    route.fulfill({ json: { error: "Unable to load cases" } }),
  );
  await p.reload();
  await button("Retry").waitFor();
  await check("retry");
  await p.unroute("**/api");
  await click("Retry");
  if (p.viewportSize().width <= 1000) await click("Open navigation");
  await click("Portfolio snapshot");
  await p.locator(".decision").first().waitFor();
  await view(720, 450);
  await check("reflow", true);

  await view(1440, 900);
  await click("Field");
  await click("New conversation");
  assert.match(
    await scope.innerText(),
    new RegExp(fieldCount + " cases in scope"),
  );
  await p.getByRole("button", { name: "Demo identity" }).click();
  await p.getByRole("option").nth(6).click();
  await click("People & roles");
  await view(390, 844);
  await click("Group by role");
  await p.getByRole("button", { name: /Ananya Rao/ }).click();
  await p.locator(".roleDesk input[type=checkbox]").first().uncheck();
  await click("Review restrictions");
  await p.getByText("Added · None").waitFor();
  await check("permissions", true);
  await click("Edit restrictions");
  await p.getByRole("button", { name: /Back to team/ }).click();
  await view(720, 450);
  await p.goto("http://127.0.0.1:4338/workspace.html");
  await p.getByRole("heading", { name: "Sign in to Kaya" }).waitFor();
  await check("login", true);
  console.log(
    checks.length,
    "views",
    errors.length,
    "layout/errors",
    issues.length,
    "axe findings",
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(issues, []);
} finally {
  writeFileSync(
    folder + "/checks.json",
    JSON.stringify({ checks, errors, issues }, null, 2),
  );
  server.kill();
  await browser.close();
}
