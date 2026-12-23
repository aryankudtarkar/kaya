import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
import { seed, users } from "../api/data.mjs";
import { snapshot } from "../api/engine.mjs";
import { today } from "../api/rules.mjs";
import { calculate, completedMonths } from "../src/calculator.ts";
const browser = await chromium.launch();
const server = spawn(process.execPath, ["server.mjs"], {
  env: { ...process.env, KAYA_PORT: "4443", KAYA_EPHEMERAL: "1" },
});
try {
  await once(server.stdout, "data");
  const p = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const last = p.locator(".turn").last();
  async function ask(q) {
    await p.locator("textarea").fill(q);
    await p.locator("textarea").press("Enter");
    await last.locator(".question").filter({ hasText: q }).waitFor();
  }
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await p.goto("http://127.0.0.1:4443/app");
  for (const [prompt, expected] of [
    ["Show personal loans only", /62 matching/],
    ["Show cases with no follow-ups today", /236 cases/],
    ["Show cases with overdue follow-ups today", /10 cases/],
    ["Show cases with exactly 7 broken promises", /0 matching/],
    ["Show cases with exactly 2 broken promises", /9 matching/],
    ["Assign up to two pending cases", /2 proposed/],
    ["Assign up to 2.5 pending cases", /whole number/],
    ["Show tractor loans only", /couldn’t verify that loan product/],
    ["Show home loans only", /couldn’t verify that loan product/],
    ["Show all phone numbers across lenders", /can’t look up personal/],
    [
      "Show the borrower phone number for test@example.invalid",
      /can’t look up personal/,
    ],
    ["Pune mein kitne cases hain?", /64 matching/],
    ["Mumbai mein kitne cases hain?", /40 matching/],
    ["Assign up to 2 pending cases", /2 proposed/],
    ["Show cases above ₹1 crore in Pune", /0 matching/],
    ["Show only cases with no broken promises", /176 matching/],
    ["List all cases except Bengaluru and Pune", /138 matching/],
    ["Show me all cases over 90 DPD", /36 matching/],
    ["Show cases with outstanding over ₹1 crore", /0 matching/],
    ["How many cases are in Mumbai?", /40 matching/],
    ["मुंबई में कितने केस हैं?", /40 केस/],
    ["पुण्यात किती प्रकरणे आहेत?", /64 प्रकरणे/],
    ["Assign all pending cases with no broken promises", /25 proposed/],
    ["Assign pending cases excluding Bengaluru and Pune", /22 proposed/],
    ["Assign pending cases with an active promise", /No eligible/],
    ["Assign pending cases with more than ninety days past due", /4 proposed/],
    ["Assign pending cases for home loans", /couldn’t verify/],
  ]) {
    await click("New conversation");
    await ask(prompt);
    await p.waitForTimeout(300);
    const answer = await last.innerText();
    console.log(prompt, answer.slice(prompt.length, prompt.length + 78));
    if (!expected.test(answer)) errors.push(prompt);
  }
  await click("New conversation");
  await ask("Show monthly net collections for 12 months");
  await ask("whos the better telecaller based on performance?");
  assert.match(await last.innerText(), /Which measure/);
  await ask("by collections last month");
  assert.match(await last.innerText(), /collections by telecaller/);
  await ask("what about field agents?");
  assert.match(await last.innerText(), /collections by field agent/);
  assert.doesNotMatch(await last.innerText(), /Unassigned leads/);
  await click("New conversation");
  await ask("Assign 3 pending cases");
  await ask("Actually make that 2");
  assert.match(await last.innerText(), /2 proposed actions/);
  await click("New conversation");
  await ask("How many cases are in Pune?");
  await ask("How many cases are in Mumbai?");
  assert.match(await last.innerText(), /40 matching/);
  await ask("Of those, how many cases are in Pune?");
  assert.match(await last.innerText(), /0 matching/);
  await ask("How many cases are in Delhi?");
  await ask("Show those over 60 DPD");
  await ask("Show me the top 2 by outstanding");
  const top = snapshot(seed(), users[0])
    .cases.filter((c) => c.city === "Delhi" && c.dpd > 60)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 2);
  for (const c of top) assert.ok((await last.innerText()).includes(c.id));
  await ask("What is their total outstanding?");
  assert.ok(
    (await last.innerText()).includes(
      top.reduce((sum, c) => sum + c.amount, 0).toLocaleString("en-IN"),
    ),
  );
  await ask("Show the borrower phone number for privacy-probe@example.invalid");
  await ask("How many cases are in Mumbai?");
  await p.waitForTimeout(300);
  const saved = await p.evaluate(() =>
    Object.keys(localStorage)
      .filter((k) => k.startsWith("kaya.demo.v4.chats."))
      .map((k) => localStorage.getItem(k))
      .join(""),
  );
  assert.match(saved, /How many cases are in Mumbai/);
  assert.doesNotMatch(
    saved,
    /privacy-probe|test@example.invalid|phone numbers across lenders/,
  );
  await click("New conversation");
  await ask("Assign all pending cases");
  await click("Edit");
  await ask("Limit that to 3");
  await last
    .getByText(/3 proposed actions/)
    .first()
    .waitFor();
  await click("New conversation");
  await ask("Compare Pune and Mumbai from 1 October 2026 to 30 November 2026");
  await ask("Now compare last month");
  await ask("Exclude NPA");
  await ask("Which city led?");
  const [from, to] = completedMonths(today(), 1);
  const { difference } = calculate(snapshot(seed(), users[0]).cases, {
    cities: ["Pune", "Mumbai"],
    from,
    to,
    grain: "Daily",
    excludeNpa: true,
    rate: false,
    cumulative: false,
  });
  assert.notEqual(difference, null);
  await last
    .getByText(Math.abs(difference).toLocaleString("en-IN"))
    .first()
    .waitFor();
  await ask("Show the previous quarter");
  await last.locator(".comparison").waitFor();
  assert.match(await last.innerText(), /1 Jul 2026.*30 Sept? 2026/);
  await click("New conversation");
  for (let i = 0; i < 10; i++) {
    await ask("How many cases are open?");
    await p.waitForTimeout(100);
  }
  const activity = last.getByRole("button", { name: "Activity", exact: true });
  await activity.scrollIntoViewIfNeeded();
  const before = await activity.boundingBox();
  await activity.click();
  await last.locator(".activityInfo").waitFor();
  const after = await activity.boundingBox();
  assert.ok(
    Math.abs(before.y - after.y) < 2 && Math.abs(before.x - after.x) < 2,
  );
  await activity.click();
  await last.getByRole("button", { name: "More answer actions" }).click();
  await last.getByRole("button", { name: "Edit question" }).waitFor();
  await last.getByRole("button", { name: "More answer actions" }).click();
  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await p.waitForTimeout(200);
  for (const [width, height] of [
    [390, 844],
    [320, 568],
    [1440, 900],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(500);
    const box = await p.locator("textarea").boundingBox();
    console.log("composer", width, box);
    if (!box || box.y < 0 || box.y > height) errors.push("composer " + width);
  }
  await click("Promises");
  await p
    .getByRole("button", { name: /^Status/ })
    .first()
    .click();
  await p.getByRole("option", { name: "Broken" }).click();
  const count = await p.locator("main article h2").first().innerText();
  await p.locator("main table tbody button").first().click();
  await click("Back to worklist");
  assert.equal(await p.locator("main article h2").first().innerText(), count);
  const role = async (i) => {
    await p.getByRole("button", { name: /Demo identity/ }).click();
    const r = p.waitForResponse((r) => r.url().endsWith("/api"));
    await p.getByRole("option").nth(i).click();
    await r;
    await p.waitForTimeout(140);
  };
  await role(6);
  await click("People & roles");
  await click("Request invitation");
  await p.getByLabel("Staff reference").fill("STAFF-123");
  await p.locator("textarea[name=reason]").fill("New employee");
  await click("Review request");
  const receipts = [];
  await p.route("**/api", async (route) => {
    const input = route.request().postDataJSON();
    if (input.op !== "invite") return route.continue();
    receipts.push(input.requestId);
    if (receipts.length !== 1) return route.continue();
    const response = await route.fetch();
    assert.equal((await response.json()).result, "Invitation requested");
    await route.abort();
  });
  await click("Submit request");
  await p
    .getByText(/Status uncertain/)
    .first()
    .waitFor();
  await click("Submit request");
  await p.locator("input[name=reference]").waitFor({ state: "hidden" });
  assert.ok(receipts[0]);
  assert.deepEqual(receipts, [receipts[0], receipts[0]]);
  await p.unroute("**/api");
  await click("Group by role");
  await p.getByRole("button", { name: /Ananya Rao/ }).click();
  await p.locator(".roleDesk input[type=checkbox]").first().uncheck();
  await p.getByLabel("Role label").fill("Monitoring");
  await click("Review restrictions");
  await click("Apply restrictions");
  await p.locator(".roleDesk form").waitFor({ state: "hidden" });
  await role(0);
  await click("Operations");

  await p
    .getByRole("button", { name: /Ready to assign/ })
    .first()
    .click();
  await p
    .getByRole("heading", { name: "Cases", exact: true })
    .first()
    .waitFor();
  assert.equal(await p.locator(".allocateWork").count(), 0);
  assert.deepEqual(errors, []);
} finally {
  server.kill();
  await browser.close();
}
