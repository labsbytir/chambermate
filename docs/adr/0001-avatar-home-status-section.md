# ADR 0001: Avatar home is the status-section HTML avatar

Status: accepted for prototype

## Context

The Avatar Modal needs a home surface behind a surface-agnostic
state machine (Expanded / Minimized / Reminder Pop / Hidden).
Two documented candidates were spiked by analysis against the
locked criteria (readable Expression Cue animation at acceptable
cost, no always-on overlay available):

- Live picture: service with `surface: true` serves JPEG/PNG
  still frames from `GET /surface/frame`; host draws the canvas
  in the rail panel and the extension page docks to one edge.
- Status section: HTML frame in Work Status with full CSS/SVG
  animation control, unloads on collapse.

## Decision

Use the status-section HTML avatar as the prototype home,
mirrored in the rail panel. Live picture is dropped for the
prototype.

## Rationale

- Live picture needs a PNG rendering pipeline inside the Node
  service (no encoder dependency justified in prototype) and
  frame cadence/cost is unverified, so smooth Lizzie-style cues
  (thought bubble, laughing tears, zzzzz) cannot be guaranteed
  against the locked criteria.
- The HTML status avatar gives deterministic CSS cue animation,
  reduced-motion handling, and Sensory Preferences control with
  zero service rendering cost.
- The panel/status/popover state machine stays surface-agnostic,
  so a future host overlay surface (upstream request #1) or a
  proven live-picture pipeline can replace the home surface
  without changing reminder or Day Log behaviour.

## Consequences

- Neither home is always-on: the panel must be open or Work
  Status expanded to see the avatar at full size. Badge plus
  grouped pop on next open remain the documented fallback.
- Revisit when upstream ships an overlay surface or when live
  picture frame serving is measured in a real host.
