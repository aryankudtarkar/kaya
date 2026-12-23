import { seed, users } from "../api/data.mjs";
import { snapshot } from "../api/engine.mjs";
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
const b = await chromium.launch(),
  s = spawn(process.execPath, ["server.mjs"], {
    env: { ...process.env, KAYA_PORT: "4374", KAYA_EPHEMERAL: "1" },
  });
try {
  await once(s.stdout, "data");
  const p = await b.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  const shot = async (n) => {
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: ".local/copilot/" + n + ".png" });
    assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  };
  const ask = async (q) => {
    const input = p.locator("textarea");
    await input.fill(q);
    await input.press("Enter");
    await p.locator(".question").filter({ hasText: q }).last().waitFor();
  };
  await p.goto("http://127.0.0.1:4374/app");
  await p.locator(".welcome").waitFor();
  await shot("start");
  await ask("compare both telecallers based on performance");
  await p.getByText(/Which measure should I compare/).waitFor();
  let lastMonth;
  for (const [i, q] of ["all three", "collections", "last month", "collections"].entries()) {
    await ask(q);
    const turn = p.locator(".turn").nth(i + 1);
    await turn.getByText(/Calculator · collections by telecaller/).waitFor();
    const chart = turn.locator(".reportView").first();
    await chart.waitFor();
    const values = await chart.locator("tbody").innerText();
    assert.match(values, /Meera/);
    assert.match(values, /Vikram/);
    const period = await chart.locator(":scope > small").first().innerText();
    if (q === "last month") lastMonth = { period, values };
    if (q === "collections" && lastMonth) assert.deepEqual({ period, values }, lastMonth);
    if (!i) {
      await turn.getByText(/per case, with .* promises kept/).first().waitFor();
      assert.equal(await turn.locator(".metricBreakdown").count(), 2);
      const picker = chart.getByRole("button", { name: /^Chart type/ });
      for (const width of [390, 1001, 1440, 1441, 1680, 1920]) {
        await p.setViewportSize({width, height: 900});
        const tabs = await p.locator(".topLine .primaryTabs").boundingBox();
        const search = await p.locator(".topLine .search").boundingBox();
        if (tabs) assert(tabs.x + tabs.width < search.x, "Header overlap at " + width);
        assert(await picker.evaluate(el => {
          const label = el.querySelector("span");
          return el.offsetHeight <= 44 && el.querySelector("svg").clientWidth <= 18 &&
            label.clientWidth >= label.scrollWidth;
        }), "Chart picker clipped at " + width);
      }
      await p.setViewportSize({width: 1440, height: 900});
      await picker.click();
      await p.getByRole("option", {name: "Table", exact: true}).click();
      await picker.getByText("Table", {exact: true}).waitFor();
    }
  }
  await click("New conversation");
  const question =
    "Compare Pune and Mumbai from 1 October 2026 to 30 November 2026";
  await ask(question);
  await p.locator(".comparison svg").waitFor();
  await shot("chart");
  await click("Bars");
  assert.equal(await p.locator(".comparison rect").count(), 122);
  await click("Stacked");
  await shot("stacked");
  await click("Lines");
  await ask("Show this weekly instead");
  await p.locator(".comparison").nth(1).waitFor();
  assert.equal(
    await p.locator(".comparison").last().locator("tbody tr").count(),
    9,
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator(".comparison").last().scrollIntoViewIfNeeded();
  await shot("mobile");
  await click("Open navigation");
  await shot("navigation");
  await click("Close navigation");
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.reload();
  await click(question);
  await p.locator(".comparison").nth(1).waitFor();
  await click("New conversation");
  const field = snapshot(seed(), users[0]).cases.filter(
    (c) => c.route === "Field",
  );
  const balance = "total outstanding for field cases";
  await ask(balance);
  await p
    .getByText(
      "₹" +
        field.reduce((sum, c) => sum + c.amount, 0).toLocaleString("en-IN") +
        " across " +
        field.length +
        " cases.",
      { exact: false },
    )
    .last()
    .waitFor();
  await p.reload();
  await click(balance);
  await click("Recalculate current balances");
  await p.getByText("Recalculate · " + balance, { exact: true }).waitFor();
  await click("New conversation");
  await ask("Compare Pune and Mumbai last month, exclude NPA");
  await p.locator(".comparison svg").waitFor();
  await click("Cases");
  await click("All cities");
  await p.getByRole("option", { name: "Pune", exact: true }).click();
  await click("New conversation");
  await ask("How many cases are open?");
  await p.locator(".scopePrompt").waitFor();
  await shot("choose");
  await p.getByRole("button", { name: /^Pune ·/ }).click();
  await p.getByText("View breakdown", { exact: true }).last().click();
  await p.locator(".facts").waitFor();
  await shot("reply");
  await click("New conversation");
  await ask("Which cases was I just looking at?");
  await p.locator(".toolSource").last().waitFor();
  await clickContext();
  async function clickContext() {
    await p.getByText("View context", { exact: true }).click();
    await p.getByText("city · Pune", { exact: true }).waitFor();
  }
  await shot("context");
  assert.match(
    await p.locator(".toolSource").last().innerText(),
    /Case search/,
  );
  await p.getByRole("button", { name: /Recent activity/ }).click();
  await p.getByText("Activity options", { exact: true }).click();
  await click("Clear activity");
  await click("Confirm clearing");
  await p.getByRole("button", { name: /Recent activity · 0/ }).waitFor();
  const empty = await b.newPage({ reducedMotion: "reduce" });
  empty.setDefaultTimeout(6000);
  let modelCalls = 0;
  await empty.route("**/api", async (route) => {
    if (["intent", "narrate"].includes(route.request().postDataJSON().op)) {
      modelCalls++;
      return route.fulfill({ status: 204 });
    }
    const response = await route.fetch();
    const state = await response.json();
    await route.fulfill({ response, json: { ...state, cases: [] } });
  });
  await empty.goto("http://127.0.0.1:4374/app");
  const single = empty.locator(".suggestions button:only-child");
  await single.waitFor();
  assert.ok(await single.evaluate((button) => {
    const offset = (el) => el.getBoundingClientRect().left + el.offsetWidth / 2;
    return Math.abs(offset(button) - offset(button.parentElement)) < 1;
  }));
  await single.click();
  await empty
    .getByText(/0 open cases, including 0 on hold/)
    .first()
    .waitFor();
  assert.equal(modelCalls, 0);
  assert.equal(await empty.locator(".suggestions button").count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "Comparison, persistence, scope confirmation, contextual lookup and clearing passed",
  );
} finally {
  s.kill();
  await b.close();
}
