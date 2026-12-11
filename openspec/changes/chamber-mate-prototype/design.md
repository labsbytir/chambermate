# Design

## Context

OpenChamber extensions are sandboxed iframe pages plus an optional
host service. Verified platform facts (docs scrape, 2026-12-11):

- No floating/overlay surface. Closest homes: rail panel, Work
  Status `statusSection`, anchored popover (one at a time), rail
  badge, live-picture surface docked inside the rail panel.
- `host.generate()` uses the user-selected Small Model
  (Settings → provider small model → OpenCode config default),
  extension never picks a model, stateless, prompt ≤64,000 chars.
- No extension API invokes Voice Mode/TTS/STT. Raw microphone
  capture exists without transcription.
- `service.schedule` posts five-field cron wakes (max 8 entries),
  missed runs dropped, service stops 10 idle minutes after a run
  without `keepRunning`. `emit()` reaches open frames only.
  No service-side toast.
- Panel media/fetch reach declared `contributes.origins` only
  (max 8 https), never scripts.

## Decisions

- **Avatar Modal state machine** (Expanded / Minimized chip /
  Reminder Pop / Hidden) implemented surface-agnostically over
  panel + status mirrors + popover. First build task spikes
  live-picture dock vs status-section HTML avatar; winner recorded
  in ADR 0001. Upstream overlay request filed before build.
- **Service is timing source of truth.** One `*/5 * * * *` cron
  entry wakes the service; it evaluates rules, items, and timers
  from service files and advances next-due once per item
  (missed cycles collapse). `keepRunning` false. Pending entries
  persist in files across stops; delivery to open frames is
  best-effort and disclosed.
- **Storage split.** Small settings/persona/chat/joke state in
  `host.storage`; Day Log, pending, items, timers, expansions in
  service data-dir JSON, avoiding the 2 MiB namespace cap.
  Export is one JSON file including avatar SVG string.
- **Core logic shared and pure** (`src/core`): quiz catalog,
  defaults, tick evaluation, pending actions, Persona and
  expansion validation, joke rotation, intent parsing,
  instructions text. Bundled into panel IIFE and Node service,
  exercised directly by `node --test` on TypeScript sources.
- **RAG split.** Day Log retrieval is deterministic by date and
  needs no embeddings. OpenCodeRAG (v2 plugin, workspace code
  search, separate local Ollama embedder) is documented as an
  optional external enhancement, never bundled or required.
- **Media terms.** CleanComedy: 1,000-joke deterministic English
  subset shipped in package, CC BY 4.0 attribution in About and
  NOTICE. Plaza: direct `https://radio.plaza.one/mp3` with origin
  declared, manual play only, credit link, stop on Exit.
  DiceBear: HTTP generate once per avatar, cached SVG,
  license-verified shortlist only.
- **Voice deferred.** Text/visual check-ins in prototype, voice
  toggle disabled pending upstream speak/transcribe APIs.

## Risks

- Reminder pops cannot reach closed frames; badge plus next-open
  grouped pop is the documented fallback.
- Live-picture frames are service-served stills; cue animation
  may be choppy versus HTML/CSS in the status section.
- DiceBear and Plaza availability/CORS from opaque-origin frames
  needs origin declaration and a runtime check in host.
