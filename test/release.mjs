import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
const site = "https://kayaai.pages.dev/";
const local = "dist/pilot/";
const files = [
  "index.html",
  "app.html",
  "home.html",
  ...readdirSync(local + "assets").map((f) => "assets/" + f),
];
for (const file of files) {
  const response = await fetch(site + (file === "index.html" ? "" : file));
  assert.equal(response.status, 200, file);
  assert.ok(
    readFileSync(local + file).equals(
      Buffer.from(await response.arrayBuffer()),
    ),
    file + " differs from local build",
  );
}
console.log(
  "Production shell and all " + (files.length - 1) + " public assets match.",
);
