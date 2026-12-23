import { seed, users } from "../api/data.mjs";
import { snapshot } from "../api/engine.mjs";
const portfolio = snapshot(seed(), users[0]).cases;
import { spawn } from "node:child_process";
import { chromium, webkit, firefox } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const browser = await { chromium, webkit, firefox }[
  process.env.KAYA_BROWSER || "chromium"
].launch();
const server = spawn(process.execPath, ["server.mjs"], {
  env: { ...process.env, KAYA_PORT: "4327", KAYA_EPHEMERAL: "1" },
  stdio: ["ignore", "pipe", "inherit"],
});
const errors = [];
const dest = ".local/ask/" + (process.env.KAYA_BROWSER || "chromium") + "/";
mkdirSync(dest, { recursive: true });
try {
  await new Promise((resolve, reject) => {
    server.once("exit", () => reject(Error("Test server failed")));
    server.stdout.once("data", resolve);
  });
  for (const width of [1440, 390, 320]) {
    const p = await browser.newPage({
      viewport: { width, height: width === 1440 ? 940 : 844 },
    });
    p.setDefaultTimeout(3500);
    p.on("pageerror", (e) => errors.push(e.message));
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).first().click();
    const ask = async (q) => {
      await p.locator("textarea").fill(q);
      await p.locator("textarea").press("Enter");
      await p.locator(".question").last().waitFor();
    };
    async function shot(name) {
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(420);
      await p.screenshot({ path: dest + name + width + ".jpg" });
      assert(
        await p.evaluate(() => document.body.scrollWidth <= innerWidth),
        name + width,
      );
    }
    await p.goto("http://127.0.0.1:4327/app");
    await p.locator(".welcome").waitFor();
    assert.equal(
      await p.locator('.primaryTabs button[title="Ask Kaya"]').count(),
      0,
    );
    await shot("welcome");
    if (width === 1440) {
      await p.evaluate(() => {
        window.SpeechRecognition = class {
          processLocally = false;
          start() {
            if (!this.processLocally) throw Error();
            this.onresult({ results: [[{ transcript: "How many cases" }]] });
            this.onend();
          }
          stop() {}
        };
      });
      await click("Voice typing");
      assert.equal(await p.locator("textarea").inputValue(), "How many cases");
      await p.locator("textarea").fill("How many cases are open?");
      assert.equal(await p.locator(".turn").count(), 0);
      await click("New conversation");
    }
    await click("Which customers should I follow up myself?");
    await shot("priority");
    assert.equal(await p.locator(".turn .proof:visible").count(), 5);
    await ask("only Pune");
    assert((await p.locator(".turn").last().innerText()).includes("Pune"));
    await ask("why the first one?");
    await ask("show the cases");
    await p.locator(".turn").last().locator(".proof").first().click();
    const id = (await p.locator(".casehead h1").innerText()).split(" ")[0];
    await click("Ask about this case");
    await click("Why this case?");
    assert((await p.locator(".drawer .turn").last().innerText()).includes(id));
    await click("Close");
    await click("Back to worklist");
    // The case drawer has its own scope and must not append its answer to the portfolio.
    assert.equal(await p.locator(".turn").count(), 4);
    assert.equal(
      await p.locator(".question").last().innerText(),
      "show the cases",
    );
    await click("New conversation");
    await click("How has collection developed?");
    await shot("trend");
    await click("12M");
    await p.locator(".curve button").last().click();
    await p.locator(".receiptList button.monthRow").first().waitFor();
    await click("New conversation");
    await click("How many cases are open?");
    await shot("open");
    await p.getByText("View breakdown", { exact: true }).last().click();
    assert.equal(
      await p.locator(".facts strong").first().innerText(),
      String(portfolio.length),
    );
    await p.locator(".facts button").last().click();
    await p.locator(".proof").first().waitFor();
    await p.setViewportSize({ width: 1440, height: 940 });
    await p.locator('.primaryTabs button[title="Cases"]').click();
    await p.setViewportSize({ width, height: 844 });
    await shot("cases");
    if (width === 1440) {
      await p.getByRole("button", { name: "Demo identity" }).click();
      await p.getByRole("option").nth(4).click();
      await p.getByRole("heading", { name: "Calling desk" }).waitFor();
      await click("New conversation");
      assert.equal(await p.locator(".turn").count(), 0);
      const writes = [];
      p.on("request", (r) => {
        if (r.url().endsWith("/api") && r.postDataJSON().op !== "read")
          writes.push(r.postDataJSON());
      });
      await click("Who should I call first?");
      await p.locator(".proof:visible").first().waitFor();
      const selected = await p
        .locator(".proof:visible")
        .evaluateAll((nodes) =>
          nodes
            .filter((n) => !n.innerText.includes("Pune"))
            .map((n) => n.querySelector("b").innerText),
        );
      await ask(
        "For those cases, exclude Pune and prepare tomorrow’s callbacks",
      );
      await p.getByText(/Specify the callback time/).waitFor();
      await ask("14:30");
      await click("Edit");
      await ask("Prepare callbacks tomorrow at 15:00");
      await shot("draft");
      assert.equal(writes.length, 0);
      await click("Check proposal");
      await p.getByRole("button", { name: /^Approve [0-9]+ action/ }).waitFor();
      assert.deepEqual(
        writes[0].items.map((a) => a.id),
        selected,
      );
      assert(writes[0].items.every((a) => a.at === "15:00"));
      await p.getByRole("button", { name: /^Approve [0-9]+ action/ }).click();
      await click("Approved · View audit receipt");
      await p
        .locator(".drawer .history")
        .getByText(/Applied/)
        .first()
        .waitFor();
      assert.deepEqual(
        writes.map((r) => r.op),
        ["preview", "approve"],
      );
    }
    await p.close();
    console.log(width, "passed");
  }
  assert.deepEqual(errors, []);
} finally {
  server.kill();
  await browser.close();
}
