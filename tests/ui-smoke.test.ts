import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { Window } from "happy-dom";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function waitFor(
  label: string,
  predicate: () => boolean,
  timeoutMs = 20000
): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (predicate()) return;
    await sleep(120);
  }
  throw new Error(`timed out waiting for: ${label}`);
}

function findButton(doc: any, text: string): HTMLButtonElement | undefined {
  return [...doc.querySelectorAll("button")].find(
    (b) => b.textContent?.trim() === text
  ) as HTMLButtonElement | undefined;
}

describe("panel UI smoke (host unavailable path)", () => {
  test("quiz completes into Home with joke tool working", async () => {
    const win = new Window({ url: "https://localhost/" });
    const globals = globalThis as unknown as Record<string, unknown>;
    const names = [
      "window",
      "document",
      "HTMLElement",
      "HTMLInputElement",
      "HTMLSelectElement",
      "HTMLButtonElement",
      "Element",
      "Node",
      "Event",
      "CustomEvent",
      "MouseEvent",
      "MessageEvent",
    ];
    for (const name of names) {
      const value = (win as unknown as Record<string, unknown>)[name];
      if (value !== undefined) globals[name] = value;
    }
    globals.window = win;
    globals.document = win.document;
    win.document.body.innerHTML = '<div id="app"></div>';

    await import("../src/panel/main.ts");
    const doc = win.document;

    await waitFor("welcome screen", () =>
      doc.body.textContent.includes("Welcome to Chamber Mate")
    );

    findButton(doc, "Start the quiz")!.click();

    for (let i = 0; i < 80; i++) {
      await sleep(120);
      const text = doc.body.textContent;
      if (text.includes("Pick an avatar style")) break;
      if (text.includes("thinking about your answers") || text.trim() === "")
        continue;
      const next = findButton(doc, "Next");
      if (next) {
        const chip = doc.querySelector(".cm-chip") as HTMLButtonElement | null;
        chip?.click();
        await sleep(80);
        next.click();
        continue;
      }
      const choice = doc.querySelector(
        ".cm-choice"
      ) as HTMLButtonElement | null;
      assert.ok(
        choice,
        `expected a quiz choice at step ${i}, got: ${text.slice(0, 200)}`
      );
      choice!.click();
    }

    await waitFor("avatar pick", () =>
      doc.body.textContent.includes("Pick an avatar style")
    );
    const card = doc.querySelector(
      ".cm-avatar-card"
    ) as HTMLButtonElement | null;
    assert.ok(card, "avatar style card missing");
    card!.click();
    await waitFor("use avatar enabled", () => {
      const use = findButton(doc, "Use this avatar");
      return Boolean(use && !use.disabled);
    });
    findButton(doc, "Use this avatar")!.click();

    await waitFor(
      "home sections",
      () =>
        doc.body.textContent.includes("Quick tools") &&
        doc.body.textContent.includes("Reminders") &&
        doc.body.textContent.includes("Mate Chat")
    );

    findButton(doc, "Tell me a joke")!.click();
    await waitFor(
      "joke punchline",
      () => {
        const paras = [...doc.querySelectorAll("p")].map(
          (p) => p.textContent ?? ""
        );
        return (
          paras.some((t) => t.length > 10 && t !== "…") && paras.length >= 2
        );
      },
      8000
    );

    win.close();
  });
});
