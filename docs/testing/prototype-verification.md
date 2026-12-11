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

| #   | Check                             | Method                                                | Verdict             | Evidence                                                                                 |
| --- | --------------------------------- | ----------------------------------------------------- | ------------------- | ---------------------------------------------------------------------------------------- |
| 1   | typecheck + unit tests + manifest | `pnpm run check`                                      | VERIFIED (pre-loop) | 37/37 tests pass, bundles built                                                          |
| 2   | Built service wire                | standalone spawn, /health, bad/good /schedule, /state | VERIFIED (pre-loop) | status 200/400/200/200                                                                   |
| 3   | UI smoke (quiz to Home)           | happy-dom harness, real bundle clicks                 | VERIFIED            | quiz → avatar pick → Home → joke; found/fixed hostless boot hang and storage-write stall |
| 4   | Local host install                | registry entry + app log/screenshot                   | pending             |                                                                                          |
| 5   | In-host panel render              | desktop app screenshot                                | pending             |                                                                                          |
| 6   | Whole-branch review               | fresh reviewer subagent                               | pending             |                                                                                          |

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
