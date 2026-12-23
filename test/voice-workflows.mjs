import { mkdirSync } from "node:fs";
import { chromium, webkit } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
import { users } from "../api/data.mjs";
const engine = process.env.KAYA_BROWSER || "chromium",
  port = engine === "webkit" ? 4396 : 4395;
const browser = await { chromium, webkit }[engine].launch();
const server = spawn(process.execPath, ["server.mjs"], {
  env: {
    ...process.env,
    KAYA_EPHEMERAL: "1",
    KAYA_LIVE_AI: "1",
    KAYA_PORT: String(port),
  },
  stdio: ["ignore", "pipe", "inherit"],
});
try {
  await once(server.stdout, "data");
  const matrix = !!process.env.KAYA_VOICE_MATRIX;
  if (matrix) mkdirSync(".local/matrix", { recursive: true });
  for (const width of matrix
    ? [320, 390, 844, 1000, 1001, 1440, 360, 430, 768, 1024, 1280, 1920]
    : [1440, 390]) {
    const p = await browser.newPage({
      viewport: {
        width,
        height: width === 844 ? 390 : width === 320 ? 600 : 850,
      },
      reducedMotion: matrix ? "no-preference" : "reduce",
    });
    p.setDefaultTimeout(6500);
    const errors = [],
      writes = [];
    p.on("pageerror", (e) => errors.push(e.message));
    let phrase = "";
    await p.addInitScript(() => {
      window.starts = 0;
      window.ends = 0;
      const track = {
        stop() {
          window.ends++;
        },
      };
      Object.defineProperty(navigator, "mediaDevices", {
        value: {
          getUserMedia: async () => {
            window.starts++;
            return { getAudioTracks: () => [track], getTracks: () => [track] };
          },
        },
      });
      window.AudioContext = class {
        audioWorklet = { addModule: async () => {} };
        resume() {}
        close() {}
        createMediaStreamSource() {
          return { connect: (n) => n };
        }
      };
      window.AudioWorkletNode = class {
        port = {};
        connect() {
          window.emit = () => {
            for (let i = 0; i < 25; i++)
              this.port.onmessage({
                data: new Int16Array(1600).fill(i < 5 ? 2000 : 0),
              });
          };
        }
      };
    });
    await p.route("**/api", async (r) => {
      const { op } = r.request().postDataJSON();
      if (op === "speech") return r.fulfill({ json: { text: phrase } });
      if (op === "turn")
        return r.fulfill({ json: { decision: matrix ? "REVIEW" : "READ" } });
      if (op === "intent")
        return r.fulfill({ json: { intent: "unsupported" } });
      if (op === "narrate") return r.fulfill({ status: 204 });
      if (!["read", "demo", "inspect"].includes(op)) writes.push(op);
      return r.continue();
    });
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    const panel = p.locator(".voicePanel");
    async function say(text) {
      phrase = text;
      const heard = p.waitForResponse(
        (r) =>
          r.url().endsWith("/api") &&
          r.request().postDataJSON().op === "speech",
      );
      await p.evaluate(() => window.emit());
      await heard;
      await p.waitForFunction(() =>
        document
          .querySelector(".voicePanel [role=status]")
          ?.textContent?.match(/^Listening$|No changes|Review before/),
      );
    }
    await p.goto("http://127.0.0.1:" + port + "/app");
    await p.locator(".topLine .profile").waitFor();
    if (matrix) {
      const inspect = async (label) => {
        const target = p.locator(".voicePanel,.voiceChoice");
        await target.waitFor();
        await p.waitForTimeout(320);
        const result = await target.evaluate((box) => {
          const rect = box.getBoundingClientRect();
          const points = [...box.querySelectorAll("button")]
            .map((b) => {
              const r = b.getBoundingClientRect();
              const hit = b.contains(
                document.elementFromPoint(
                  r.x + r.width / 2,
                  r.y + r.height / 2,
                ),
              );
              return !hit || r.width < 43 || r.height < 43
                ? [
                    b.getAttribute("aria-label") || b.innerText,
                    hit,
                    Math.round(r.width),
                    Math.round(r.height),
                  ]
                : null;
            })
            .filter(Boolean);
          return {
            points,
            overflow: box.scrollWidth - box.clientWidth,
            clipped:
              rect.left < 0 ||
              rect.right > innerWidth + 1 ||
              rect.bottom > innerHeight + 1 ||
              rect.top < 0,
          };
        });
        assert(
          !result.points.length && result.overflow <= 1 && !result.clipped,
          JSON.stringify({ width, label, ...result }),
        );
        await p.screenshot({
          path: ".local/matrix/" + engine + "-" + width + "-" + label + ".png",
        });
      };
      await p.waitForTimeout(630);
      if (width === 390 || width === 1440) {
        await p.locator("textarea").fill("Original draft");
        await click("Voice");
        await click("Dictate");
        await inspect("dictation");
        await p.keyboard.press("Escape");
        assert.equal(
          await p.locator("textarea").inputValue(),
          "Original draft",
        );
        await p.locator("textarea").fill("");
      }
      await click("Voice");
      await inspect("choice");
      await p.keyboard.press("Escape");
      await p.getByRole("button", { name: "Voice", exact: true }).waitFor();
      await click("Voice");
      await click("Voice mode");
      await inspect("live");
      await click("Pause");
      await inspect("pause");
      await click("Resume");
      await click("Minimise voice");
      await inspect("mini");
      await click("Expand voice");
      await say(
        "Which accounts were on hold in Maharashtra last month? ".repeat(6),
      );
      await inspect("long");
      await click("Minimise voice");
      await inspect("edit");
      await click("Edit draft");
      await p.locator("textarea").fill("");
      await click("Voice");
      await click("Voice mode");
      if (width <= 1000) await click("Open navigation");
      await p
        .getByRole("button", { name: "Cases", exact: true })
        .first()
        .click();
      await p.locator(".voiceAway").waitFor();
      await inspect("away");
      await click("Expand voice");
      await inspect("expanded");
      await p.mouse.click(2, 2);
      await p.locator(".voiceMini").waitFor();
      await click("Stop");
      assert.equal(
        await p.evaluate(() => window.starts),
        await p.evaluate(() => window.ends),
      );
      if (width === 390 || width === 1440) {
        await p.locator(".casegrid button").first().click();
        await click("Ask about this case");
        await p
          .locator(".drawer")
          .getByRole("button", { name: "Voice", exact: true })
          .click();
        await p.locator(".voiceDock .voiceChoice").waitFor();
        await inspect("case-voice");
        await p.keyboard.press("Escape");
        await p.getByRole("button", { name: /Voice language/ }).click();
        await p.getByRole("option", { name: "हिन्दी" }).click();
        assert.equal(await p.locator(".voiceChoice").count(), 0);
      }
      assert.deepEqual(errors, []);
      console.log(width, "done");
      await p.close();
      continue;
    }
    for (const [i, user] of users.entries()) {
      if (i) {
        await p.getByRole("button", { name: /Demo identity/ }).click();
        await p.getByRole("option").nth(i).click();
        await p
          .locator(".topLine .profile")
          .filter({ hasText: user.name })
          .waitFor();
        await panel.waitFor({ state: "detached" });
        assert.equal(await p.evaluate(() => window.ends), i);
      }
      if (!(await p.locator(".conversation:visible").count())) {
        if (width === 390) await click("Open navigation");
        await p.locator("nav .createChat").click();
      }
      await click("Voice");
      await click("Voice mode");
      await panel.getByText("Listening", { exact: true }).waitFor();
      if (width === 390) await click("Open navigation");
      await p
        .getByRole("button", {
          name: ["field", "caller"].includes(user.role) ? "My queue" : "Cases",
          exact: true,
        })
        .first()
        .click();
      await p.locator(".voiceAway").waitFor();
      assert.equal(await p.evaluate(() => window.starts), i + 1);
      if (i === 0) {
        if (width === 390) await click("Filters");
        await click("All cities");
        await p.getByRole("option", { name: "Pune", exact: true }).click();
        if (width === 390) await click("Apply");
      }
      await say("How many cases are open?");
      await p.waitForFunction(
        () =>
          document.querySelector(".voiceAnswer") ||
          document.querySelector(".scopePrompt"),
      );
      if (i === 0) assert.equal(await p.locator(".scopePrompt").count(), 1);
      if (await p.locator(".scopePrompt").count()) {
        await say("All accessible cases.");
        await p.locator(".scopePrompt").waitFor({ state: "detached" });
      } else
        await panel
          .locator(".voiceAnswer")
          .filter({ hasText: "open cases" })
          .click();
      await p.locator(".conversation:visible .answerLead").waitFor();
      assert.equal(await p.evaluate(() => window.ends), i);
      if (i === 0 || i === 6) {
        await say("Compare Pune and Mumbai last month");
        await p.locator(".comparison").waitFor();
        await say("Actually, make that weekly");
        await p
          .getByRole("button", { name: /Report version · Version 2/ })
          .waitFor();
        await say("Actually twelve months");
        await p
          .getByRole("button", { name: /Report version · Version 3/ })
          .waitFor();
        assert.equal(await p.locator(".comparison").count(), 1);
      }
      if (i === 0) {
        await say("Assign as many pending cases as possible");
        const draft = p.locator(".draftCard").last();
        await draft.waitFor();
        await say("Exclude Rahul");
        await draft.getByText(/proposal · v2/).waitFor();
        assert.doesNotMatch(await draft.locator("table").innerText(), /Rahul/);
        await say("Limit it to five");
        await draft.getByText(/proposal · v3/).waitFor();
        assert.match(await draft.innerText(), /5 affected cases/);
        await say("Actually three cases");
        await draft.getByText(/proposal · v4/).waitFor();
        assert.match(await draft.innerText(), /3 affected cases/);
        assert.equal(
          await p.getByRole("button", { name: "Check proposal" }).count(),
          1,
        );
      } else {
        if (i === 1 || i === 4) {
          await say("Prepare callbacks tomorrow at 14:30");
          const draft = p.locator(".draftCard").last();
          await draft.waitFor();
          await say("Actually make it 15:30");
          await draft.getByText(/proposal · v2/).waitFor();
          await draft.locator("summary").click();
          await draft
            .locator(".changeRow strong")
            .first()
            .filter({ hasText: "15:30" })
            .waitFor();
        }
        await say("Assign all pending cases");
        assert.equal(
          await p
            .locator(".draftCard")
            .filter({ hasText: "Allocation proposal" })
            .count(),
          0,
        );
      }
      await say("Approve it");
      await panel.getByText(/No changes made/).waitFor();
      assert.deepEqual(writes, []);
      await p.screenshot({
        path: ".local/voice-" + engine + "-" + width + "-" + i + ".png",
      });
      assert(
        await panel.evaluate(
          (el) =>
            el.scrollWidth <= el.clientWidth + 1 &&
            el.getBoundingClientRect().right <= innerWidth + 1,
        ),
      );
      console.log(engine, width, i, user.role, "passed");
    }
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  server.kill();
  await browser.close();
}
