import { readFile } from "node:fs/promises";
import { parse } from "csv-parse/sync";
import { seed, users } from "../api/data.mjs";
import { snapshot } from "../api/engine.mjs";
import { day } from "../src/domain.ts";
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
const browser = await chromium.launch();
const server = spawn(process.execPath, ["server.mjs"], {
  env: { ...process.env, KAYA_PORT: "4386", KAYA_EPHEMERAL: "1" },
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
  await p.goto("http://127.0.0.1:4386/app");
  await ask("Compare outstanding balances in Pune and Mumbai last month");
  assert.match(await last.innerText(), /Historical snapshots/);
  await ask("Compare Pune and Mumbai last month");
  await last.locator(".comparison").waitFor();
  await last.locator(".cite").first().hover();
  await p.locator(".sourcePreview").click();
  await p.locator("dialog[open] .dataMatrix").first().waitFor();
  await click("Close evidence");
  assert(
    await last
      .locator(".cite")
      .first()
      .evaluate((el) => document.activeElement === el),
  );
  await click("Weekly");
  await p.getByRole("button", { name: /Report version · Version 2/ }).click();
  await p.getByRole("option", { name: /Version 1/ }).click();
  await p.getByRole("button", { name: /Report version · Version 1/ }).waitFor();
  const exported = {};
  for (const label of [
    "CSV",
    "Markdown",
    "Excel",
    "Evidence JSON",
    "SVG",
    "PNG",
  ]) {
    await last.locator(".answerExports [aria-haspopup]").click();
    const done = p.waitForEvent("download");
    await p.getByRole("option", { name: label, exact: true }).click();
    const download = await done;
    exported[label] = await readFile(await download.path());
    console.log(download.suggestedFilename());
  }
  const end = new Date(day());
  end.setUTCDate(0);
  const month = end.toISOString().slice(0, 7);
  const cities = ["Pune", "Mumbai"];
  const dates = Array.from(
    { length: end.getUTCDate() },
    (_, i) => month + "-" + String(i + 1).padStart(2, "0"),
  );
  const expected = dates.map((d) => [d, 0, 0]);
  const receipts = [];
  for (const c of snapshot(seed(day()), users[0]).cases) {
    if (!cities.includes(c.city)) continue;
    for (const v of c.payments) {
      if (!dates.includes(v.date)) continue;
      expected[dates.indexOf(v.date)][1 + cities.indexOf(c.city)] += v.amount;
      receipts.push([
        c.id,
        c.version,
        v.reversal ? "Reversal" : "Receipt",
        v.date,
        v.receipt,
        v.amount,
      ]);
    }
  }
  assert.ok(receipts.length);
  const evidence = JSON.parse(exported["Evidence JSON"]);
  assert.deepEqual(evidence.report.columns, cities);
  assert.deepEqual(evidence.report.keys, dates);
  assert.deepEqual(
    evidence.report.values,
    expected.map((row) => row.slice(1)),
  );
  assert.deepEqual(evidence.records.slice(1).sort(), receipts.sort());
  const table = [["Group", ...cities], ...expected].map((row) =>
    row.map(String),
  );
  assert.deepEqual(
    parse(exported.CSV, { bom: true, relax_column_count: true }).slice(
      -table.length,
    ),
    table,
  );
  const xml = await p.evaluate((raw) => {
    const doc = new DOMParser().parseFromString(raw, "text/xml");
    return [...doc.getElementsByTagName("Worksheet")].map((sheet) =>
      [...sheet.getElementsByTagName("Row")].map((row) =>
        [...row.getElementsByTagName("Data")].map((cell) => cell.textContent),
      ),
    );
  }, exported.Excel.toString());
  assert.deepEqual(xml[1], table);
  assert.deepEqual(
    xml[2].slice(1).sort(),
    receipts.map((r) => r.map(String)).sort(),
  );
  for (const row of table)
    assert.ok(
      exported.Markdown.toString().includes("| " + row.join(" | ") + " |"),
    );
  for (const d of [dates[0], dates.at(-1)])
    assert.ok(exported.SVG.toString().includes(d));
  assert.equal(exported.PNG.readUInt32BE(16), 2000);
  assert.equal(exported.PNG.readUInt32BE(20), 1100);
  await ask("Now compare those by agent instead");
  await last.locator(".reportView").waitFor();
  assert.match(await last.innerText(), /by agent/);
  await click("New conversation");
  await ask("Assign all pending cases in Pune to Rahul");
  const draft = last.locator(".draftCard");
  await draft.waitFor();
  assert.match(await draft.innerText(), /Rahul Patil/);
  assert.doesNotMatch(await draft.innerText(), /Vikram|Sneha/);
  await click("New conversation");
  await ask("Assign as many pending cases as possible");
  assert.match(await draft.innerText(), /left unassigned/);
  await ask("Leave Pune untouched");
  await draft.waitFor();
  assert.match(await draft.innerText(), /v2/);
  await draft.locator("summary").click();
  assert.doesNotMatch(
    await draft
      .locator(".changeRow")
      .filter({ hasText: /Assign/ })
      .first()
      .innerText(),
    /Pune/,
  );
  await click("New conversation");
  await ask("Assign as many pending cases as possible");
  await click("Edit");
  await ask(
    "Exclude Rahul, he's on leave. Give Sneha no more than five additional cases.",
  );
  await draft.waitFor();
  assert.match(await draft.innerText(), /v2/);
  assert.doesNotMatch(await draft.locator("table").innerText(), /Rahul/);
  await p.setViewportSize({ width: 390, height: 844 });
  await draft.scrollIntoViewIfNeeded();
  await p.waitForTimeout(550);
  await p.screenshot({ path: ".local/proposal-check.png" });
  assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  await draft.getByRole("button", { name: /Check proposal/ }).click();
  await p.getByRole("button", { name: /^Approve/ }).waitFor();
  await click("Close");
  await draft.getByRole("button", { name: /Confirm/ }).waitFor();
  await draft.getByRole("button", { name: /Reject/ }).click();
  await last.getByText(/Rejected · View proposal/).waitFor();
  assert.deepEqual(errors, []);
  console.log("Report and proposal checks passed");
} finally {
  server.kill();
  await browser.close();
}
