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
import { chromium, firefox, webkit } from "playwright";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
const browser = await { chromium, firefox, webkit }[
  process.env.KAYA_BROWSER || "chromium"
].launch({ headless: true });
const server = spawn(process.execPath, ["server.mjs"], {
  env: { ...process.env, KAYA_PORT: "4321", KAYA_EPHEMERAL: "1" },
  stdio: ["ignore", "pipe", "inherit"],
});
try {
  await new Promise((resolve, reject) => {
    server.once("exit", () => reject(Error("Test server failed")));
    server.stdout.once("data", resolve);
  });
  const page = await browser.newPage({
    reducedMotion: "reduce",
    viewport: { width: 1390, height: 930 },
  });
  page.setDefaultTimeout(5000);
  page.on("pageerror", (e) => console.log(e));
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("http://127.0.0.1:4321/app");
  if (page.viewportSize().width <= 1000) await click("Open navigation");
  await click("Portfolio snapshot");
  await page.locator(".decision").first().waitFor();
  await page
    .getByRole("button", { name: "All cases", exact: true })
    .press("ArrowRight");
  assert.equal(
    await page.locator(".cb-well [aria-pressed=true]").innerText(),
    "Call",
  );
  assert(
    Number(await page.locator(".figures strong").first().innerText()) ===
      portfolio.filter((c) => c.route === "Call").length,
  );
  await click("Plan allocation");
  await click("All routes · Call");
  await page.getByRole("option", { name: "Field", exact: true }).click();
  await click("All cities");
  await page.getByRole("option", { name: "Pune", exact: true }).click();
  const selected = portfolio.filter(
    (c) => c.route === "Field" && c.city === "Pune",
  );
  const ids = await page
    .locator(".casegrid tbody tr td:first-child button")
    .allTextContents();
  assert.deepEqual(ids.sort(), selected.map((c) => c.id).sort());
  await page
    .getByRole("button", {
      name:
        "Balance " +
        eligible.filter((c) => c.route === "Field" && c.city === "Pune")
          .length +
        " eligible",
      exact: true,
    })
    .waitFor();
  await click("Portfolio snapshot");
  await click("All cases");
  await click("3M");
  assert.equal(await page.locator(".columnsChart button").count(), 3);
  const download = page.waitForEvent("download");
  await click("Export");
  assert((await download).suggestedFilename().startsWith("kaya-All"));
  await click("Review cases");
  await page.getByRole("heading", { name: "Unassigned cases" }).waitFor();
  await click("Close");
  await click("Cases");
  await page
    .locator(".scopeChips button")
    .filter({ hasText: "On hold" })
    .click();
  assert.equal(
    await page.locator("table.casegrid tbody tr").count(),
    Number(await page.locator(".scopeChips [aria-pressed=true] b").innerText()),
  );
  await click("Ask about this view");
  await page.locator(".scopeBar").waitFor();
  assert.match(
    await page.locator(".scopeBar").innerText(),
    new RegExp(
      portfolio.filter((c) => c.contactHold).length + " cases in scope",
    ),
  );
  await page.locator("textarea").fill("Allocate unassigned cases");
  await page.locator("textarea").press("Enter");
  await page.getByRole("button", { name: /All accessible cases/ }).click();
  await click("Check proposal");
  await page.getByRole("button", { name: /^Approve [0-9]+ action/ }).waitFor();
  assert.match(await page.locator(".drawer").innerText(), /Ask Kaya/i);
  await page.screenshot({ path: ".local/phase6/batch.png" });
  await click("Reject");
  await page.getByText("Proposal rejected").waitFor();
  await click("Toggle sidebar");
  await click("More tools");
  await click("Audit explorer");
  await page.locator("#inspect").waitFor();
  assert.equal(await page.locator(".auditStats b").first().innerText(), "1");
  assert.match(
    await page.locator("#inspect").innerText(),
    new RegExp(eligible.length + " proposed · 0 changed"),
  );
  assert.match(await page.locator("#inspect").innerText(), /Ask Kaya/i);
  await page.screenshot({ path: ".local/phase6/audit-desktop.png" });
  await page.getByLabel("Search history").fill(eligible[0].id);
  await page.getByText(/Showing the full operation/).waitFor();
  assert.equal(await page.locator(".auditStats b").first().innerText(), "1");
  await page.getByLabel("Search history").fill("");
  await page.getByRole("button", { name: "Demo identity" }).click();
  await page.getByRole("option").nth(1).click();
  await page.getByRole("heading", { name: "Today’s visits" }).waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  assert(await page.evaluate(() => document.body.scrollWidth <= 390));
  await page.getByRole("button", { name: "Open visit" }).first().click();
  await click("Log visit");
  await page.getByRole("button", { name: /^Outcome/ }).click();
  await page.getByRole("option", { name: "Met borrower" }).click();
  await page.screenshot({ path: ".local/phase6/form.png" });
  await click("Preview action");
  await page.getByRole("button", { name: /^Approve/ }).waitFor();
  await page.screenshot({ path: ".local/phase6/visit.png" });
  await page.getByRole("button", { name: /^Approve [0-9]+ action/ }).click();
  await page.getByText("1 action approved").waitFor();
  await click("More");
  await click("My activity");
  await page.locator("#inspect").waitFor();
  await page.screenshot({ path: ".local/phase6/audit-phone.png" });
  console.log("UI passed");
} finally {
  server.kill();
  await browser.close();
}
