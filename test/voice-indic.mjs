// Opt-in. Run against the isolated local AI server with synthetic audio only.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { resolve } from "node:path";
for (const id of process.argv.length > 2
  ? process.argv.slice(2)
  : ["hi", "mr", "hi2", "mr2"]) {
  assert(["hi", "mr", "hi2", "mr2", "joined"].includes(id));
  const browser = await chromium.launch({
    args: [
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
      "--use-file-for-fake-audio-capture=" +
        resolve(".local/" + id + ".wav") +
        "%noloop",
    ],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: id.startsWith("hi") ? 1440 : 390, height: 900 },
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(24000);
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).click();
    await page.goto("http://127.0.0.1:4328/app");
    if (id !== "joined") {
      await page.getByRole("button", { name: /Voice language/ }).click();
      await page
        .getByRole("option", { name: id.startsWith("hi") ? "हिन्दी" : "मराठी" })
        .click();
    }
    await click("Voice");
    const decisions = [];
    page.on("response", async (r) => {
      if (
        r.url().endsWith("/api") &&
        ["speech", "turn"].includes(r.request().postDataJSON().op)
      ) {
        const value = await r.json();
        console.log(id, value);
        if (value.decision) decisions.push(value.decision);
      }
    });
    await click("Voice mode");
    await page.locator(".turn .answerLead").first().waitFor();
    await page
      .locator(".voiceTools")
      .getByRole("button", { name: "Stop" })
      .click();
    console.log(
      id,
      (await page.locator(".answerLead").first().innerText()).slice(0, 150),
    );
    assert.deepEqual(decisions, id === "joined" ? ["WAIT", "READ"] : ["READ"]);
    assert.equal(await page.locator(".turn .question").count(), 1);
    if (id.endsWith("2") || id === "joined") {
      await page.locator(".comparison").waitFor();
      for (const city of ["Pune", "Mumbai"])
        assert((await page.locator(".comparison").innerText()).includes(city));
    } else
      assert.match(await page.locator(".answerLead").innerText(), /open cases/);
  } finally {
    await browser.close();
  }
}
