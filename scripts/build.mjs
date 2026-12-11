// Builds the shipped extension artifacts:
// - extension/panel/main.js  classic IIFE for panel/status/popover frames
// - extension/service/main.js Node ESM for the host service
// - extension/panel/styles.css copied from src
import { copyFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { build } from "esbuild";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

await build({
  entryPoints: [path.join(root, "src/panel/main.ts")],
  outfile: path.join(root, "extension/panel/main.js"),
  bundle: true,
  format: "iife",
  platform: "browser",
  target: "es2022",
});

await build({
  entryPoints: [path.join(root, "src/service/main.ts")],
  outfile: path.join(root, "extension/service/main.js"),
  bundle: true,
  format: "esm",
  platform: "node",
  target: "es2022",
});

await copyFile(
  path.join(root, "src/panel/styles.css"),
  path.join(root, "extension/panel/styles.css"),
);

console.log("Built extension/panel/main.js, extension/service/main.js, extension/panel/styles.css");
