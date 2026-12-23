import { chromium, webkit } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const engine = process.env.KAYA_BROWSER || "chromium",
  port = engine === "webkit" ? 4451 : 4450;
const server = spawn(process.execPath, ["server.mjs"], {
  env: {
    ...process.env,
    KAYA_PORT: String(port),
    KAYA_EPHEMERAL: "1",
    KAYA_LIVE_AI: "0",
  },
  stdio: ["ignore", "pipe", "inherit"],
});
await once(server.stdout, "data");
const browser = await { chromium, webkit }[engine].launch();
const base = "http://127.0.0.1:" + port,
  path = ".local/checks/" + engine;
mkdirSync(path, { recursive: true });
const problems = [];
try {
  for (const width of [
    390, 1440, 320, 844, 360, 430, 768, 820, 821, 1000, 1001, 1024, 1280, 1920,
  ]) {
    const p = await browser.newPage({
      viewport: {
        width,
        height: width === 844 ? 390 : width === 320 ? 600 : 864,
      },
    });
    p.setDefaultTimeout(9000);
    p.on("pageerror", (e) => problems.push([width, e.message]));
    await p.route("**/*", (r) =>
      r
        .request()
        .url()
        .startsWith(base + "/")
        ? r.continue()
        : r.abort(),
    );
    const button = (name) =>
      p.getByRole("button", { name, exact: true }).first();
    const touch = async (b) => {
      await b.hover();
      await p.mouse.move(2, 2);
      await b.click();
    };
    const click = (name) => touch(button(name));
    const shot = async (label) => {
      await p.waitForTimeout(280);
      const layout = await p.evaluate(() => [
        document.documentElement.scrollWidth - innerWidth,
        ...[
          ...document.querySelectorAll(
            "dialog[open],.chatControls,.rail.active,.home nav.expanded",
          ),
        ].map((e) => {
          const r = e.getBoundingClientRect();
          return Math.max(
            0,
            -r.x,
            -r.y,
            r.bottom - innerHeight,
            r.right - innerWidth,
            e.scrollWidth - e.clientWidth,
          );
        }),
      ]);
      if (Math.max(...layout) > 1) problems.push([width, label, layout]);
      await p.screenshot({ path: path + "/" + width + "-" + label + ".png" });
    };
    try {
      await p.goto(base + "/home");
      await p.locator(".home header").waitFor();
      if (width <= 820) {
        await click("Toggle navigation");
        await shot("menu");
        await p.mouse.click(2, width === 320 ? 500 : 600);
        await p.locator(".home nav").waitFor({ state: "hidden" });
        await click("Toggle navigation");
        await p.keyboard.press("Escape");
        await p.locator(".home nav").waitFor({ state: "hidden" });
      }
      await p.goto(base + "/workspace.html");
      await p.locator(".signin").waitFor();
      await shot("login");
      await click("Sign in");
      assert(await p.locator("input:invalid").count());
      await click("Show password");
      await click("Forgot password?");
      await shot("reset");
      await click("Back to sign in");
      assert.equal(
        await p.locator("[name=password]").getAttribute("type"),
        "password",
      );
      await p.goto(base + "/app");
      await p.locator(".welcome").waitFor();
      await click("How many cases are open?");
      await p.locator(".answerLead").first().waitFor();
      await click("Activity");
      await p.locator(".activityInfo").waitFor();
      await p.mouse.click(2, 2);
      assert.equal(await p.locator(".activityInfo").count(), 0);
      await click("More answer actions");
      await p.keyboard.press("Escape");
      assert.equal(await p.locator(".secondaryActions").count(), 0);
      await touch(p.locator(".cite").first());
      await p.locator(".sourceDialog[open]").waitFor();
      await p.mouse.click(2, 2);
      await p.locator(".sourceDialog[open]").waitFor({ state: "detached" });
      if (width <= 1000) {
        await click("Open navigation");
        await shot("rail");
        await p.setViewportSize({ width: 1200, height: 850 });
        await p.locator("main[inert]").waitFor({ state: "detached" });
        await p.setViewportSize({
          width,
          height: width === 844 ? 390 : width === 320 ? 600 : 864,
        });
        await click("Open navigation");
      }
      const menu = p.locator(".chatMenuTrigger").first();
      await touch(menu);
      await shot("actions");
      await p.mouse.click(1, 1);
      await p.locator(".chatControls").waitFor({ state: "detached" });
      if (width <= 1000 && !(await menu.isVisible()))
        await click("Open navigation");
      await touch(menu);
      await click("Rename");
      await shot("rename");
      const input = p.locator(".chatDialog input");
      await input.fill("   ");
      await click("Save");
      assert(await input.isVisible());
      await input.fill("Maharashtra collection reviews ".repeat(3));
      await click("Save");
      await p.locator("dialog[open]").waitFor({ state: "detached" });
      await touch(menu);
      await click("Pin");
      await p.getByText("Pinned", { exact: true }).first().waitFor();
      await touch(menu);
      await click("Unpin");
      await touch(menu);
      await click("Archive");
      await click("Archived chats");
      await touch(menu);
      await click("Restore");
      await click("Back to recent");
      await touch(menu);
      await click("Delete");
      await shot("delete");
      await p.keyboard.press("Escape");
      await p.locator("dialog[open]").waitFor({ state: "detached" });
      await touch(menu);
      await click("Delete");
      await touch(p.locator("dialog .primary"));
      await menu.waitFor({ state: "detached" });
      if (width <= 1000 && !(await button("Close navigation").isVisible()))
        await click("Open navigation");
      await click("Operations");
      const city = p.locator(".branches tbody button").first();
      await city.scrollIntoViewIfNeeded();
      assert(
        await city.evaluate(
          (b) => b.scrollWidth <= b.clientWidth + 1 && b.clientHeight <= 48,
        ),
      );
      await shot("branches");
      if (width <= 1000) await click("Open navigation");
      await p
        .getByRole("button", { name: "Cases", exact: true })
        .first()
        .click();
      if (await p.locator(".phoneFilters.btn").isVisible()) {
        await p.locator(".phoneFilters.btn").click();
        await p.locator(".filterSheet[open]").waitFor();
        await p.waitForTimeout(300);
        await p.mouse.click(1, 1);
        await p.locator(".filterSheet[open]").waitFor({ state: "detached" });
      }
      await touch(p.getByRole("button", { name: /^Sort/ }).first());
      await p.waitForFunction(
        () => document.activeElement?.getAttribute("role") === "listbox",
      );
      await p.keyboard.press("End");
      assert(
        (await p
          .locator(".pickerOptions [role=option]")
          .last()
          .getAttribute("data-active")) === "true",
      );
      await p.keyboard.press("Home");
      assert(
        (await p
          .locator(".pickerOptions [role=option]")
          .first()
          .getAttribute("data-active")) === "true",
      );
      await p.keyboard.press("Escape");
      await touch(p.getByRole("button", { name: /Demo identity/ }));
      await p.getByRole("option").nth(6).click();
      await p.waitForFunction(
        () => document.querySelector(".topLine select")?.value === "6",
      );
      if (width <= 1000) await click("Open navigation");
      await p.locator("nav .workLink").nth(2).click();
      const chart = p.locator(".plot");
      await chart.waitFor();
      {
        await chart.focus();
        await p.keyboard.press("Home");
        assert.equal(await chart.getAttribute("aria-valuenow"), "1");
        await p.keyboard.press("End");
        const box = await chart.boundingBox();
        await chart.hover({ position: { x: box.width - 1, y: 4 } });
        await shot("chart");
        const tip = await chart.locator("aside").boundingBox();
        assert(tip.x >= 0 && tip.x + tip.width <= width);
        await p.keyboard.press("Escape");
        await chart.locator("aside").waitFor({ state: "detached" });
      }
      console.log(width, "passed");
    } catch (e) {
      problems.push([width, e.stack?.slice(0, 780)]);
      await shot("error");
      console.log(problems.at(-1));
      if (problems.length >= 3) break;
    } finally {
      await p.close();
    }
  }
  assert.deepEqual(problems, []);
} finally {
  server.kill();
  await browser.close();
}
