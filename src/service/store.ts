import { randomUUID } from "node:crypto";
import { copyFile, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

import {
  emptyState,
  normalizeState,
  validateSettings,
} from "../core/engine.ts";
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
  warning: string | null = null;
  private corruptPreserved = false;

  constructor(dir: string) {
    this.file = path.join(dir, "chamber-mate-state.json");
  }

  private async preserveCorrupt(): Promise<void> {
    if (this.corruptPreserved) return;
    this.corruptPreserved = true;
    const backup = `${this.file}.corrupt-${Date.now()}.bak`;
    try {
      await mkdir(path.dirname(this.file), { recursive: true });
      await copyFile(this.file, backup);
      this.warning = `State file was unreadable; original preserved as ${path.basename(backup)}.`;
    } catch {
      this.warning = "State file was unreadable and could not be preserved.";
    }
  }

  async load(): Promise<StoredMate> {
    let parsed: { state?: unknown; settings?: unknown };
    try {
      parsed = JSON.parse(await readFile(this.file, "utf8")) as {
        state?: unknown;
        settings?: unknown;
      };
    } catch (error) {
      // Missing file is a normal first run; anything else is corruption.
      if ((error as NodeJS.ErrnoException)?.code !== "ENOENT") {
        await this.preserveCorrupt();
      }
      return defaults();
    }
    if (
      !parsed.state ||
      typeof parsed.state !== "object" ||
      Array.isArray(parsed.state)
    ) {
      await this.preserveCorrupt();
      return defaults();
    }
    const settingsResult =
      parsed.settings === null || parsed.settings === undefined
        ? null
        : validateSettings(parsed.settings);
    return {
      state: normalizeState(parsed.state),
      settings: settingsResult?.ok ? settingsResult.settings : null,
    };
  }

  async save(state: MateState, settings: MateSettings | null): Promise<void> {
    await mkdir(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp-${process.pid}-${randomUUID()}`;
    await writeFile(tmp, JSON.stringify({ version: 1, state, settings }));
    await rename(tmp, this.file);
  }
}
