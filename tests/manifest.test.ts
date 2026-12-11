import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const extDir = path.join(root, "extension");

function readJson(rel: string): Record<string, unknown> {
  return JSON.parse(readFileSync(path.join(root, rel), "utf8")) as Record<
    string,
    unknown
  >;
}

describe("extension package", () => {
  test("manifest declares panel, status, service schedule, model, origins", () => {
    const manifest = readJson("extension/package.json");
    assert.equal(manifest["version"], readJson("package.json")["version"]);
    assert.equal(manifest["name"], "chamber-mate");
    const openchamber = manifest["openchamber"] as Record<string, unknown>;
    assert.equal(openchamber["apiVersion"], 1);
    assert.equal(openchamber["id"], "chamber-mate");
    assert.equal(openchamber["name"], "Chamber Mate");
    const contributes = openchamber["contributes"] as Record<string, unknown>;
    const panel = contributes["panel"] as Record<string, unknown>;
    assert.equal(panel["entry"], "panel/index.html");
    const status = contributes["statusSection"] as Record<string, unknown>;
    assert.equal(status["entry"], "status/index.html");
    assert.equal(status["defaultExpanded"], true);
    const service = contributes["service"] as Record<string, unknown>;
    assert.equal(service["entry"], "service/main.js");
    assert.equal(service["runtime"], "host");
    const schedule = service["schedule"] as { id: string; cron: string }[];
    assert.equal(schedule.length, 1);
    assert.equal(schedule[0]!.cron, "*/5 * * * *");
    assert.deepEqual(contributes["capabilities"], ["model"]);
    assert.equal(contributes["instructions"], true);
    const origins = contributes["origins"] as string[];
    assert.ok(origins.includes("https://api.dicebear.com"));
    assert.ok(origins.includes("https://radio.plaza.one"));
    assert.ok(origins.length <= 8);
  });

  test("declared entries and script references exist on disk", () => {
    for (const rel of [
      "extension/panel/index.html",
      "extension/panel/main.js",
      "extension/panel/styles.css",
      "extension/status/index.html",
      "extension/service/main.js",
      "extension/icon.svg",
    ]) {
      assert.ok(existsSync(path.join(root, rel)), rel);
    }
    for (const htmlRel of [
      "extension/panel/index.html",
      "extension/status/index.html",
    ]) {
      const html = readFileSync(path.join(root, htmlRel), "utf8");
      const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(
        (m) => m[1]!
      );
      assert.ok(scripts.length >= 1, htmlRel);
      for (const src of scripts) {
        const resolved = path.join(path.dirname(path.join(root, htmlRel)), src);
        assert.ok(existsSync(resolved), `${htmlRel} -> ${src}`);
      }
    }
  });

  test("panel bundle is a classic script, not an ES module", () => {
    const bundle = readFileSync(path.join(extDir, "panel/main.js"), "utf8");
    assert.ok(
      !/^\s*import\s/m.test(bundle),
      "panel bundle must not use ESM import"
    );
    assert.ok(
      !/^\s*export\s/m.test(bundle),
      "panel bundle must not use ESM export"
    );
  });
});
