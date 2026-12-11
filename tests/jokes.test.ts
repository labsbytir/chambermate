import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { parseCsv, sampleJokes } from "../scripts/fetch-jokes.mjs";

describe("joke subset script", () => {
  test("parses quoted CSV fields with commas", () => {
    const csv = [
      "full_joke,set-up,punchline,humour_label",
      '"Why, oh why?","Setup, with comma","Punch, line",1',
      '"Simple joke","A setup","A punch",0',
    ].join("\n");
    const rows = parseCsv(csv);
    assert.equal(rows.length, 2);
    assert.equal(rows[0]!["set-up"], "Setup, with comma");
    assert.equal(rows[0]!.punchline, "Punch, line");
  });

  test("samples deterministically and requires setup plus punchline", () => {
    const rows = [
      { full_joke: "j1", "set-up": "s1", punchline: "p1", humour_label: "1" },
      { full_joke: "j2", "set-up": "", punchline: "p2", humour_label: "1" },
      { full_joke: "j3", "set-up": "s3", punchline: "p3", humour_label: "1" },
      { full_joke: "j4", "set-up": "s4", punchline: "p4", humour_label: "1" },
    ];
    const a = sampleJokes(rows, 2);
    const b = sampleJokes(rows, 2);
    assert.deepEqual(a, b);
    assert.equal(a.length, 2);
    assert.ok(a.every((j) => j.setup !== "" && j.punchline !== ""));
  });
});
