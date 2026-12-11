# Prototype verification trail

Run: figure-it-out loop, started 2026-12-11. Verdicts are
VERIFIED, NOT VERIFIED, or INCONCLUSIVE per row. INCONCLUSIVE is
not a pass.

## Phase A frame

Definition of done (falsifiable predicate): every row below is
VERIFIED on the real artifact, or explicitly NOT VERIFIED with a
filed follow-up. No row is waived by a green unit suite alone.

Scope quantified: install registration in the local OpenChamber
desktop app, panel/status/popover rendering, quiz-to-Home flow,
service schedule tick to Pending pop, joke, Plaza toggle wiring,
chat expansion proposal path (Small Model), Export/Erase actions.

Rigor: high. One-way-door risks are live registry edits on the
user's running app (backed up, reversible) and capability grants
(must equal the manifest request list). Everything else is
reversible and pushed commit-by-commit on sandbox.

Rulings:

- Ruling: poteto-mode skill is not installed in this harness, so
  its Principles section could not be read. Proceed on the
  principles figure-it-out itself names inline (laziness,
  foundational verification-first, sequence-verifiable units,
  audit trail). Cost if wrong: process drift, mitigated by this
  log.
- Ruling: brainstorming design gate is satisfied by the locked
  grilling spec and OpenSpec change already approved by the
  user; the user instructed automatic continuous fixing without
  further questions. Cost if wrong: none, spec is binding.
- Ruling: registry install uses source value "folder" (all
  pre-existing entries are "git"; host-internal format). Cost if
  wrong: app ignores the entry, detected by screenshot/log
  check, fallback is manual Settings install.

## Runs

| #   | Check                             | Method                                                | Verdict                 | Evidence                                                                                                                                                                                 |
| --- | --------------------------------- | ----------------------------------------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | typecheck + unit tests + manifest | `pnpm run check`                                      | VERIFIED                | 56/56 tests pass, bundles built                                                                                                                                                          |
| 2   | Built service wire                | standalone spawn, /health, bad/good /schedule, /state | VERIFIED (pre-loop)     | status 200/400/200/200                                                                                                                                                                   |
| 3   | UI smoke (quiz to Home)           | happy-dom harness, real bundle clicks                 | VERIFIED                | quiz → avatar pick → Home → joke; found/fixed hostless boot hang and storage-write stall                                                                                                 |
| 4   | Local host install                | registry entry + app log/screenshot                   | VERIFIED (registration) | source literal `path` (host enum path/zip/git); backup at extensions.json.bak-chambermate-20261211; no new Invalid extensions store lines after fix                                      |
| 5   | In-host panel render              | desktop app screenshot                                | INCONCLUSIVE            | app not restarted (user session active in same app); manifest parses under SDK parser; bundle flow verified hostless; open Settings → Extensions, click Chamber Mate rail icon to finish |
| 6   | Whole-branch review               | fresh reviewer subagent                               | DONE, findings fixed    | 3 Critical + 18 Important fixed across core/service/panel commits; minors deferred in Fixes section                                                                                      |

## Fixes landed by this loop

- Panel: fallback boot when no host ready arrives; storage
  writes fail-soft so quiz commit cannot stall; thinking card
  stays during avatar fetches.
- Reviewer pass 1 (core): recap dismiss/snooze no longer refires
  every tick; timer/event/anchor snooze reschedules correctly;
  Done on T-15 keeps T-5; expansions evaluate in tick; shared
  settings/state normalization; anchor stale window.
- Reviewer pass 1 (service): transaction mutex + unique tmp
  names; corrupt state preserved as backup; constant-time auth,
  entrypoint refuses tokenless start; tick/timer validation;
  schedule answers before emit, emit only on fired;
  full-state export route; expansion run route.
- Reviewer pass 1 (panel): DOMParser allowlist SVG sanitizer;
  honest erase (service failure aborts, storage failure kept
  armed); always-sync settings with divergence push at boot;
  fresh full export with fail-loud service check; DiceBear
  timeout plus style-first single fetch; expansion execution
  on arrival and via Run; modal collapse-on-action with
  hover/focus hold; exited status renders no avatar; popover
  unique ids and setHeight; category gates for timers and
  event countdowns; Plaza without crossOrigin plus ended/error
  sync; quiz single-flight; WCAG contrast, labels, live
  regions, progressbar and avatar roles, focus ring.
- Local install: first registry attempt used source `folder`,
  which failed the host store schema (enum path/zip/git) and
  produced Invalid extensions store log lines. Backup restored
  immediately, then re-registered with source `path`. No new
  Invalid lines after the corrected registration.

Deferred minors (reviewer): rule snooze indefinite uses a
365-day delay; retention pruning exists for items/timers/
anchor stamps; settings editors for active hours and recap
time are not in the panel; upstream tracking issues live in
this repo rather than openchamber/openchamber.
