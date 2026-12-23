import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { existsSync } from "node:fs";
const wav = resolve(".local/synthetic-ask.wav");
assert(
  existsSync(wav),
  "Generate synthetic-ask.wav before running the live voice test",
);
const browser = await chromium.launch({
  args: [
    "--use-fake-ui-for-media-stream",
    "--use-fake-device-for-media-stream",
    "--use-file-for-fake-audio-capture=" + wav + "%noloop",
  ],
});
const server = spawn(process.execPath, ["server.mjs"], {
  env: {
    ...process.env,
    KAYA_LIVE_AI: "1",
    KAYA_PORT: "4389",
    KAYA_EPHEMERAL: "1",
  },
  stdio: ["ignore", "pipe", "inherit"],
});
try {
  await once(server.stdout, "data");
  for (const width of [1440, 390]) {
    const p = await browser.newPage({
      viewport: { width, height: 850 },
      reducedMotion: "reduce",
    });
    p.setDefaultTimeout(30000);
    p.on("pageerror", (e) => console.log(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 130));
    });
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    await p.goto("http://127.0.0.1:4389/app");
    await click("Voice");
    if (width === 390 || !process.env.KAYA_TEST_LIVE_VOICE)
      await p.route("**/api", async (route) => {
        const { op } = route.request().postDataJSON();
        if (op === "turn")
          return route.fulfill({
            json: {
              decision: route
                .request()
                .postDataJSON()
                .prompt.startsWith("How many")
                ? "READ"
                : "REVIEW",
            },
          });
        if (op === "speech")
          return route.fulfill({ json: { text: "How many cases are open?" } });
        if (op === "narrate")
          return route.fulfill({
            status: 204,
            headers: { "X-Kaya-Limit": "1" },
          });
        await route.continue();
      });
    const response = p.waitForResponse(
      (r) =>
        r.url().endsWith("/api") && r.request().postDataJSON().op === "speech",
    );
    await click(width === 390 ? "Voice mode" : "Dictate");
    await p.waitForTimeout(800);
    console.log(width, await p.locator(".voiceTools").innerText());
    await p.screenshot({ path: ".local/live-" + width + ".png" });
    if (width === 390) {
      await p.getByRole("meter").waitFor();
      await p.setViewportSize({ width: 1440, height: 900 });
      const panel = p.locator(".voicePanel");
      const bounds = await panel.boundingBox();
      assert(
        bounds.width <= 824 && bounds.x >= 0 && bounds.y + bounds.height <= 900,
      );
      await p.screenshot({ path: ".local/voice-desktop.png" });
      await p.keyboard.press("Escape");
      await p.locator(".voiceMini").waitFor();
      const mini = await panel.boundingBox();
      assert(mini.height < bounds.height);
      assert(
        (await p.getByRole("button", { name: "Send question" }).count()) === 0,
      );
      assert((await p.locator(".composer .voiceMini").count()) === 1);
      await p.keyboard.press("Enter");
      await p.locator(".voiceHistory").waitFor();
      await p.setViewportSize({ width: 390, height: 850 });
      await click("Minimise voice");
      await p.locator(".voiceMini").waitFor();
      await click("Expand voice");
    }
    if (width === 1440) {
      await p.waitForTimeout(1700);
      if (await p.getByText("Finish", { exact: true }).count())
        await click("Finish");
    }
    const resp = await response;
    const data = await resp.json();
    assert.equal(resp.status(), 200, data.error);
    assert.match(data.text, /how many cases are open/i);
    if (width === 1440) {
      await p.waitForFunction(
        () => document.querySelector("textarea").value.length > 0,
      );
      assert.equal(await p.locator(".turn").count(), 0);
    } else {
      await p.locator(".turn .question").first().waitFor();
      await p
        .locator(".voiceTools")
        .getByRole("button", { name: "Pause" })
        .click();
      await p.getByText("Microphone off").waitFor();
      await click("End");
      assert.equal(await p.locator(".voicePanel").count(), 0);
      await p.getByText(/AI limit reached/).waitFor();
      for (const [label, language, text] of [
        ["हिन्दी", "hi", "कल ₹500 नहीं ₹600"],
        ["मराठी", "mr", "आज नाही उद्या ₹६००"],
      ]) {
        await p.getByRole("button", { name: /Voice language/ }).click();
        await p.getByRole("option", { name: label }).click();
        await p.route(
          "**/api",
          async (route) => {
            const sample = route.request().postDataJSON();
            assert.equal(sample.op, "speech");
            assert.equal(sample.language, language);
            await route.fulfill({ json: { text } });
          },
          { times: 1 },
        );
        await click("Voice");
        await click("Voice mode");
        await p.waitForFunction(
          (t) => document.querySelector("textarea").value === t,
          text,
        );
        await p.locator(".voiceHistory").getByText(text).waitFor();
        await click("Edit draft");
        await p.waitForFunction(
          () => document.activeElement?.tagName === "TEXTAREA",
        );
        await p.locator("textarea").fill("");
        assert.equal(await p.locator(".turn .question").count(), 1);
      }
      await p.evaluate(() => {
        navigator.mediaDevices.getUserMedia = async () => {
          throw Error("denied");
        };
      });
      await click("Voice");
      await click("Dictate");
      await p.getByText(/Microphone unavailable/).waitFor();
      assert(await p.locator("textarea").isEditable());
    }
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    console.log(width, "passed");
    await p.close();
  }
} finally {
  server.kill();
  await browser.close();
}
