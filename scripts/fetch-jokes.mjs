// Builds the shipped CleanComedy subset: deterministic 1,000-joke
// English sample with setup and punchline present.
// Source: https://github.com/gorovuha/CleanComedy (CC BY 4.0).
// Usage: pnpm run jokes  (regenerates src/panel/jokes.json)
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const SOURCE_URL =
  "https://raw.githubusercontent.com/gorovuha/CleanComedy/main/english/clean_comedy_en.csv";

export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  const pushField = () => {
    row.push(field);
    field = "";
  };
  const pushRow = () => {
    pushField();
    rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      pushField();
    } else if (ch === "\n") {
      pushRow();
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  if (field !== "" || row.length > 0) pushRow();

  const [header, ...data] = rows.filter((r) => r.length > 1 || (r[0] ?? "") !== "");
  if (!header) return [];
  return data.map((cols) => {
    const obj = {};
    header.forEach((key, i) => {
      obj[key] = cols[i] ?? "";
    });
    return obj;
  });
}

function hashSeed(value) {
  let h = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function sampleJokes(rows, limit = 1000) {
  const seen = new Set();
  const clean = [];
  for (const row of rows) {
    const setup = String(row["set-up"] ?? "").trim();
    const punchline = String(row["punchline"] ?? "").trim();
    const full = String(row["full_joke"] ?? "").trim();
    if (!setup || !punchline || !full || seen.has(full)) continue;
    seen.add(full);
    clean.push({ setup, punchline, full });
  }
  clean.sort((a, b) => hashSeed(a.full) - hashSeed(b.full));
  return clean.slice(0, limit).map(({ setup, punchline }) => ({ setup, punchline }));
}

const entrypoint = process.argv[1];
if (entrypoint && fileURLToPath(import.meta.url) === entrypoint) {
  const response = await fetch(SOURCE_URL);
  if (!response.ok) {
    throw new Error(`CleanComedy fetch failed: HTTP ${response.status}`);
  }
  const jokes = sampleJokes(parseCsv(await response.text()), 1000);
  if (jokes.length === 0) throw new Error("CleanComedy sample is empty");
  const out = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "src", "panel", "jokes.json");
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(
    out,
    JSON.stringify(
      {
        source: "https://github.com/gorovuha/CleanComedy",
        license: "CC BY 4.0",
        note: "Deterministic 1,000-joke English subset; setup and punchline required.",
        jokes,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(`Wrote ${jokes.length} jokes to ${out}`);
}
