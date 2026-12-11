import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

import { emptyState } from "../core/engine.ts";
import type { MateSettings, MateState } from "../core/types.ts";

export interface StoredMate {
  state: MateState;
  settings: MateSettings | null;
}

function defaults(): StoredMate {
  return { state: emptyState(), settings: null };
}

export class MateStore {
  readonly file: string;

  constructor(dir: string) {
    this.file = path.join(dir, "chamber-mate-state.json");
  }

  async load(): Promise<StoredMate> {
    try {
      const parsed = JSON.parse(await readFile(this.file, "utf8")) as {
        state?: MateState;
        settings?: MateSettings | null;
      };
      if (
        !parsed.state ||
        parsed.state.version !== 1 ||
        !Array.isArray(parsed.state.items) ||
        !Array.isArray(parsed.state.pending) ||
        !Array.isArray(parsed.state.dayLog)
      ) {
        return defaults();
      }
      return {
        state: { ...emptyState(), ...parsed.state },
        settings: parsed.settings ?? null,
      };
    } catch {
      return defaults();
    }
  }

  async save(state: MateState, settings: MateSettings | null): Promise<void> {
    await mkdir(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp-${process.pid}`;
    await writeFile(tmp, JSON.stringify({ version: 1, state, settings }));
    await rename(tmp, this.file);
  }
}
