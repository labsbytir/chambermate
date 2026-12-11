# chamber-mate

## ADDED Requirements

### Requirement: Quiz and Persona

The system SHALL run a 25-question quiz (Persona 7, Routine 6,
Reminder categories 8, Sensory/media 4), derive deterministic
defaults from answers without a model call, and draft a Persona
for a human friendly guide through the user-selected Small Model
with schema validation, one repair retry, and template fallback.
The user SHALL be able to edit traits manually and retake the quiz
without losing reminder settings unless confirmed.

#### Scenario: model unavailable

- **WHEN** Small Model generation fails or returns invalid Persona JSON twice
- **THEN** the fallback template Persona from quiz answers is shown

### Requirement: Avatar and Expression Cues

The system SHALL generate a DiceBear human avatar once per Persona
from a license-verified shortlist, cache the SVG locally, and play
Expression Cues (thinking, joke laughter, sleepy, reminder,
celebration, breathing, pictograms) honoring Sensory animation
level Full/Gentle/Off and reduced motion.

#### Scenario: joke cue

- **WHEN** a joke is told
- **THEN** the laughing-tears cue shows over the avatar

### Requirement: Avatar Modal states

The system SHALL present the Mate as Expanded, Minimized chip with
pending badge, Reminder Pop returning to Minimized after action
or 10 seconds, or Hidden after Exit, across panel, status
section, and popover surfaces.

#### Scenario: reminder while minimized

- **WHEN** a Pending item fires while minimized
- **THEN** the Reminder Pop expands once and returns to Minimized
  after Done, Snooze, Dismiss, or timeout

### Requirement: Reminders with persistence

The system SHALL evaluate Reminder Rules, Remembered Items
(30-minute repeat), manual timers, event countdowns, and anchors
on one service tick, persist Pending entries across restarts and
missed host runs, coalesce same-tick items into one grouped pop,
and stop an entry only on Done, Snooze, or expiry. Snooze options
SHALL be 10m, 30m, 1h, 3h, 6h, 8h, and Until further notice.

#### Scenario: snoozed item

- **WHEN** the user snoozes a Remembered Item for 3 hours
- **THEN** it does not surface until the snooze time, then fires once

### Requirement: Day Log and Recap

The system SHALL log Mate event metadata locally (never chat
content verbatim), and generate a once-daily Recap at the
user-selected time via the Small Model, leading with the done
list, naming Pending items without shame, with no medical advice.

#### Scenario: end of day

- **WHEN** daily Recap time passes with no Recap generated today
- **THEN** one Recap pop appears and missed days cause no catch-up spam

### Requirement: Mate Chat and expansions

The system SHALL provide panel chat through the Small Model with
deterministic remember/joke/coin-flip intents. Capability
Expansions SHALL be data-only JSON (trigger, cue, 280-char
message, closed action list), validated, previewed, and applied
only on explicit approval. The condensed expansion contract SHALL
be injected into main sessions within the 4,096-char instructions
limit.

#### Scenario: unapproved expansion

- **WHEN** an expansion proposal is rejected
- **THEN** nothing is stored or activated and the decision is logged

### Requirement: Media

The system SHALL ship a CleanComedy English subset with CC BY 4.0
attribution, no-repeat rotation, and no runtime fetch. Plaza
playback SHALL use the direct MP3 stream manually, never
autoplay, with credit link and stop on Exit.

#### Scenario: joke repetition

- **WHEN** a joke is told twice in a row
- **THEN** the second joke differs from the first until the subset is exhausted

### Requirement: Local storage, Export, Erase

All Mate data SHALL remain local. Settings, Persona, avatar,
chat history, and joke rotation live in host storage; the
service synchronizes a settings copy and owns Day Log, items,
timers, and expansions in its data files. Export SHALL produce
one JSON file including the avatar SVG and its license. Erase
All SHALL clear both stores, stop timers and music, and return
to unconfigured quiz state; if either store cannot be cleared,
erase reports failure instead of claiming success.

#### Scenario: erase

- **WHEN** the user confirms Erase All
- **THEN** no Mate state remains and the quiz is shown again
