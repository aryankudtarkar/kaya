import { build } from "vite";
import {
  readFileSync,
  writeFileSync,
  copyFileSync,
  readdirSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import config from "../src/project.json" with { type: "json" };
await build({
  configFile: false,
  resolve: { alias: { "@": new URL("../src", import.meta.url).pathname } },
  plugins: [(await import("@tailwindcss/vite")).default()],
  build: {
    outDir: "dist/pilot",
    emptyOutDir: true,
    copyPublicDir: false,
    rollupOptions: {
      input: ["index.html", "home.html", "workspace.html"],
      output: { manualChunks: { auth: ["@supabase/supabase-js"] } },
    },
  },
});
copyFileSync("dist/pilot/workspace.html", "dist/pilot/app.html");
const entry = readFileSync("dist/pilot/app.html", "utf8").match(/src="(\/assets\/workspace-[^"]+\.js)"/)?.[1];
if (!entry) throw Error("Missing workspace entry");
const { build: bundle } = await import("esbuild");
await bundle({
  stdin: {
    contents: readFileSync("cloud/worker.mjs", "utf8").replace(
      /\/\*SUPABASE_PUBLIC\*\/\s*null/,
      JSON.stringify({ ...config, entry }),
    ),
    resolveDir: "cloud",
  },
  bundle: true,
  platform: "browser",
  format: "esm",
  outfile: "dist/pilot/_worker.js",
});
for (const file of readdirSync("dist/pilot/assets").filter((f) =>
  f.endsWith(".js"),
)) {
  const s = readFileSync("dist/pilot/assets/" + file, "utf8");
  if (
    /sb_secret_[A-Za-z0-9_-]{8,}|BEGIN PRIVATE KEY|Ananya · Manager|KAYA01/.test(
      s,
    )
  )
    throw Error("Unexpected credential or fixture in build");
}
execFileSync("zip", ["-q", "-r", "-FS", "../kaya-pages.zip", "."], {
  cwd: "dist/pilot",
});
