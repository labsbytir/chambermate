# Glossary

## Mate

The visible companion: avatar plus Persona inside OpenChamber.

## Persona

Mate traits set by the quiz: presented age band, gender
presentation, guide archetype, personality, tone, humour level,
formality, display name, and narrative. Describes the Mate, not
the user.

## User Profile

The user's routine and preferences used only for scheduling:
day start and end, breaks, meals, wind-down, and opt-in
medication cue times.

## Sensory Preferences

User settings for animation level, popup intensity, voice, and
music. Default animation is Gentle.

## Reminder Rule

A recurring scheduled check-in, such as water every 2 hours.
Fires only inside active hours unless user-set otherwise.

## Remembered Item

Something the user dictates, resurfaced every 30 minutes until
Done, Snoozed, completed, or deleted. Brain Dump creates this
item by one-line quick capture.

## Pinned Goal

One manual single line shown on the Avatar Modal.

## Check-in

One Mate prompt instance for a due rule, item, timer, or anchor.
Visual/text by default in prototype.

## Pending

Fired and not yet Done, Snoozed, or Dismissed. Survives restarts
and missed host schedule runs. Done completes and celebrates.
Dismiss only minimizes back to the chip. Snooze pauses surfacing
until a chosen time or Until further notice.

## Day Log

Timestamped local record of Mate event metadata. Chat content is
never logged verbatim.

## Recap

Once-daily Small Model summary of one date's Day Log, done list
first, generated at the user-selected time.

## Avatar Modal

Circular Mate container with Expanded, Minimized, Reminder Pop,
and Hidden states.

## Expression Cue

Short animation over the avatar for one event: thinking, joke
laughter, sleepy, reminder, celebration, breathing, pictogram.

## Capability Expansion

Data-only JSON behaviour proposed in Mate Chat and activated
only on user approval. Distinct from OpenChamber extensions and
OpenCode plugins.

## Semantic Memory and Code RAG

External workspace code search (for example OpenCodeRAG).
Distinct from the Day Log, which needs no embeddings.

## Small Model

The user-selected OpenChamber Small Model reached through
`host.generate`. The extension never picks a provider or model.
