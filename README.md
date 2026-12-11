# Chamber Mate

A friendly human guide inside OpenChamber for people who identify
with autism and ADHD. Chamber Mate mirrors body needs, time, and
intentions gently, remembers what you did today, and recaps the
day with zero guilt. All data stays local.

## Install

Requires OpenChamber >= 2.8.3 (web or desktop; VS Code loads no
extensions).

1. Clone this repository.
2. Run `pnpm install` and `pnpm run build`.
3. OpenChamber → Settings → Extensions → Add by folder path:
   the `extension/` folder in this repo.
4. Approve the requested capabilities: Small Model generation,
   local service with a 5-minute schedule, instructions
   injection, and network origins for DiceBear and Plaza.
5. Open the Chamber Mate rail panel and take the 25-question quiz.

Git installs from this repository URL also work and update on
version bump.

## What it does

- 25-question quiz builds a human guide Persona, routine
  defaults, reminder opt-ins, and Sensory Preferences.
- DiceBear avatar with Expression Cues: thinking lightbulb,
  laughing tears for jokes, sleepy zzzzz at night.
- Reminder Rules, manual timers, Remembered Items every
  30 minutes with Done/Dismiss/Snooze, Brain Dump, Pinned Goal.
- Local Day Log and once-daily motivational Recap via your
  selected Small Model, done list first.
- Mate Chat that can propose Capability Expansion JSON for your
  approval before anything activates.
- CleanComedy jokes and Nightwave Plaza lofi on manual play.
- One-click Export (single JSON) and Erase All.

## Known platform limits

Verified against OpenChamber docs on 2026-12-11:

- There is no always-on floating overlay surface. The Avatar
  Modal lives in the rail panel and Work Status section, with
  popover pops for reminders, behind a surface-agnostic state
  machine. Upstream feature request filed (see tasks).
- Extensions cannot invoke Voice Mode, TTS, or STT. Voice
  check-ins are text-only in the prototype, toggle disabled
  pending an upstream speak API.
- The host schedule drops runs missed while OpenChamber is
  down. Pending reminders persist locally and surface grouped
  on next open; pops reach open frames only.
- Browser-tab, calendar, idle, weather, and battery sensing
  are not available to extensions and are deferred. Manual
  timers and tools cover those needs where possible.

## Memory and RAG

The Day Log is Mate-native and local; Recap retrieval is by
date and needs no embeddings. OpenCodeRAG, a v2 plugin for
workspace code search using a separate local Ollama embedding
model, is an optional external enhancement for main sessions
and is never required or bundled here.

## Development

```bash
pnpm install
pnpm run check   # typecheck, build, tests
pnpm run build   # panel bundle, service bundle, extension assets
```

Built artifacts under `extension/` are committed because
OpenChamber installs ship built files only. Rebuild in the same
commit as source changes.

## Attribution

See `NOTICE`.
