import { chromium, webkit } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
const engine = process.env.KAYA_BROWSER || "chromium";
const port = engine === "webkit" ? 4352 : 4351;
const browser = await { chromium, webkit }[engine].launch();
const server = spawn(process.execPath, ["server.mjs"], {
  env: { ...process.env, KAYA_PORT: String(port), KAYA_EPHEMERAL: "1" },
  stdio: ["ignore", "pipe", "inherit"],
});
try {
  await Promise.race([
    once(server.stdout, "data"),
    once(server, "exit").then(() => {
      throw Error("Fixture failed");
    }),
  ]);
  for (const width of [1440, 390]) {
    for (const reducedMotion of ["no-preference", "reduce"]) {
      const p = await browser.newPage({
        viewport: { width, height: 840 },
        reducedMotion,
      });
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.setDefaultTimeout(6000);
      await p.addInitScript(() => {
        window.events = [];
        document.addEventListener("animationstart", (e) =>
          window.events.push(e.animationName),
        );
        const scroll = Element.prototype.scrollIntoView;
        Element.prototype.scrollIntoView = function (options) {
          if (this.matches(".turn,.drillResult"))
            window.events.push(options.behavior);
          return scroll.call(this, options);
        };
      });
      const btn = (name) => p.getByRole("button", { name, exact: true });
      const click = (name) => btn(name).click();
      const top = () =>
        p.evaluate(
          () =>
            (innerWidth <= 1000
              ? document.querySelector("main>section")
              : document.scrollingElement
            ).scrollTop,
        );
      const settle = async () => {
        await p.waitForTimeout(130);
        await p.waitForFunction(() =>
          document.getAnimations().every((a) => a.playState !== "running"),
        );
        assert.equal(
          await p.evaluate(
            () =>
              document.getAnimations().filter((a) => a.playState === "running")
                .length,
          ),
          0,
        );
      };
      await p.goto("http://127.0.0.1:" + port + "/app");
      if (p.viewportSize().width <= 1000) await click("Open navigation");
      await click("Portfolio snapshot");
      await p.locator(".decision").first().waitFor();
      await p.evaluate(() => document.fonts.ready);
      await settle();
      await p.locator(".coverageDial").scrollIntoViewIfNeeded();
      await p.waitForFunction(() => {
        const dial = document.querySelector(".coverageDial strong");
        return dial.dataset.readout === dial.textContent;
      });
      await p.locator(".bucketRing").scrollIntoViewIfNeeded();
      await p.locator(".columnsChart").scrollIntoViewIfNeeded();
      await settle();
      const intro = await p.evaluate(() => window.events);
      if (reducedMotion !== "reduce")
        for (const animation of [
          "title-lift",
          "draw-ring",
          "build-column",
          "reel",
        ])
          assert(intro.includes(animation), animation + " missing");
      const bars = p.locator(".columnsChart button");
      for (const b of [bars.first(), bars.last()]) {
        await b.hover();
        await p.waitForTimeout(550);
        assert(
          await p.locator(".chartTip").evaluate((el) => {
            const tip = el.getBoundingClientRect(),
              plot = el.parentElement.getBoundingClientRect();
            return (
              el.dataset.visible === "true" &&
              tip.left >= plot.left - 1 &&
              tip.right <= plot.right + 1
            );
          }),
          "Tooltip clipped",
        );
      }
      await p.mouse.move(0, 0);
      const starts = await p.evaluate(
        () => window.events.filter((v) => v === "build-column").length,
      );
      for (let n = 0; n < 10; n++) {
        await bars.first().hover();
        await p.waitForTimeout(35);
        await p.mouse.move(0, 0);
        await p.waitForTimeout(45);
      }
      await p.waitForTimeout(950);
      assert.equal(
        await p.evaluate(
          () => window.events.filter((v) => v === "build-column").length,
        ),
        starts,
      );
      await bars.first().click();
      const chart = p
        .locator(".answerBlock")
        .filter({ has: p.locator(".columnsChart") })
        .first();
      assert.ok(
        (await chart.locator("p b").first().innerText()).includes(
          await bars.first().locator("span").innerText(),
        ),
      );
      await p.evaluate(() => {
        window.scrollTo(0, 0);
        document.querySelector("main>section").scrollTop = 0;
      });
      if (width > 1000) {
        await click("Operations");
        await settle();
        await click("Cases");
        await p.waitForTimeout(140);
        const ink = await p.locator(".tabInk").evaluate((el) => {
          const current = el.parentElement.querySelector(
            '[aria-current="page"]',
          );
          const style = getComputedStyle(el);
          return (
            el.clientWidth -
            parseFloat(style.getPropertyValue("--cut-left")) -
            parseFloat(style.getPropertyValue("--cut-right")) -
            current.offsetWidth
          );
        });
        if (reducedMotion === "reduce") assert(Math.abs(ink) < 2);
        else assert(ink > 4, "Active pill failed to stretch");
        await click(width > 1000 ? "New conversation" : "Ask Kaya");
        await click("Portfolio snapshot");
        await settle();
      }
      await click("Review cases");
      await p.locator(".drillResult").waitFor();
      await p.waitForTimeout(650);
      assert(
        await p.locator(".drillResult h2").evaluate((el) => {
          const r = el.getBoundingClientRect();
          return r.top >= 0 && r.bottom < innerHeight;
        }),
      );
      await click("Close");
      await click("Cases");
      await p.getByRole("button", { name: /^Sort/ }).click();
      await p.locator(".pickerPanel").waitFor();
      if (reducedMotion === "no-preference")
        await p.waitForFunction(
          () => window.events.includes("kaya-picker"),
          undefined,
          { timeout: 2500 },
        );
      await p.getByRole("option", { name: "Outstanding", exact: true }).click();
      await click("Show more");
      const row = p.locator(".casegrid tbody tr button").nth(48);
      await row.evaluate((b) =>
        b.scrollIntoView({ block: "center", behavior: "instant" }),
      );
      await settle();
      const pos = await top(),
        loan = await row.textContent();
      assert(pos > 1000);
      await row.click();
      await p.locator(".casehead").waitFor();
      await click("Back to worklist");
      await row.waitFor();
      await settle();
      assert.equal(await row.textContent(), loan);
      const restored = await top();
      assert(
        Math.abs(restored - pos) < 4,
        "Lost worklist position " + pos + " to " + restored,
      );
      if (width < 700) {
        await click("Filters");
        await p.locator("dialog[open]").waitFor();
        await click("Cancel");
        await p.locator("dialog[open]").waitFor({ state: "hidden" });
      }
      await click("Alerts");
      await p.locator(".drawer").waitFor();
      await p.keyboard.press("Escape");
      await p.locator(".drawer").waitFor({ state: "hidden" });
      await click(width > 1000 ? "New conversation" : "Ask Kaya");
      await p.locator(".welcome").waitFor();
      await settle();
      await click("How many cases are open?");
      await p.getByText("View breakdown", { exact: true }).last().click();
      await p.locator(".freshTurn .facts").waitFor();
      await settle();
      const log = await p.evaluate(() => window.events);
      if (reducedMotion === "reduce") {
        assert.deepEqual(
          log.filter((v) => v !== "instant"),
          [],
        );
        assert(log.includes("instant"));
      } else {
        for (const v of ["kaya-enter", "kaya-picker", "kaya-drawer", "smooth"])
          assert(log.includes(v), v + " missing");
      }
      await p.locator("textarea").fill("What about Pune?");
      await p.waitForTimeout(100);
      assert.deepEqual(
        await p.evaluate(() => window.events),
        log,
        "Typing restarted animation",
      );
      assert.deepEqual(errors, []);
      console.log(engine, width, reducedMotion, "passed", pos, "px restored");
      await p.close();
    }
  }
} finally {
  server.kill();
  await browser.close();
}
