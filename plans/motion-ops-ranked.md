# Motion and agent ops: ranked list for sign-off

Status: reviewed by a devil's advocate (2026-12-22), awaiting the user's approval. Nothing here is built.

## The bar

Every animation and transition has a custom, organic feel, good enough to screen-record and use
as a motion graphic in a video, and never reads as a canned slide-deck transition. That is the
minimum.

## Evidence

All under `/private/tmp/claude-501/-Users-riley-Projects-decks/9c2e6709-ae46-4b1b-9bab-977d48bf96e3/scratchpad/`.

- `audit-existing/report.md`: 86 filmed steps over 11 decks.
- `audit-playback/report.md`: input, interruption and frame-rate stress.
- `audit-authoring/report.md`: two decks built from scratch, 97 capture commands logged.
- `proto/*.txt`: a prototype motion trace over 7 decks. It starts at click 1, so it saw no arrivals.
- `feel/before-after.mp4`: today's vocabulary (top) and a hand-choreographed prototype (bottom).
  The top crosses a real `push` boundary. The bottom is one component playing one click, so it
  shows the target feel and does not prove a slide change can do it.
- `feel/film-8-tries.log`: `decks film` on that push plus entrance, 8 failures in 8 tries.

Why it feels canned:

- 113 of the 163 named-ease tweens in kit and motion source use `ease.snap`, which covers 97% of
  the distance in 30% of the time: things jump, then sit still.
- Every built-in transition except `story` moves the page as one block, and stage entrances wait
  for it to finish. `story` (the kit's) already carries headline, cards and marks separately.
- Step presets move one group 24 px on one curve, and Back is an ease-in as long as the entrance
  (opacity .97 at 164 ms after an interrupted fade).
- At 4K nearly every frame of a full-page transition was long, including `step`, which moves
  only a named group. Steps inside a slide of `examples/motion` had none.

## Ranked items

1. **Visible defects.** Flip shows a 99% white frame on a dark deck (cube 10%); a 300 ms fade holds
   the slide's entrance for 600; chart takeaway headlines overlap; a slide not yet loaded shows an
   empty body; blur stalls up to 250 ms and the agents terminal up to 300 ms at 4K.
2. **Reliable `decks film`, plus `--video`.** The mismatch fix (one attempt, holding the clock until
   the transition attribute clears, did not work) and a deterministic 60 fps video.
3. **The organic motion vocabulary, designed with Back and interruption.** Springs with weight:
   soft (type, objects), land (values, never passes the value), heavy (large surfaces). Exits
   shorter than entrances, Back at most 300 ms, retargets that keep speed in timelines, overlap in
   the step presets, new durations. Changes architecture 5.1.
4. **Slide changes that move content, not the page.** Spike first, on real MDX pairs (bullets to
   bullets, bullets to chart, one shared object), forward, Back and interrupted, choosing between
   named view-transition pieces and keeping the outgoing slide live. Retune `story` as well.
   Default only if the plain pair meets the bar. Changes architecture 4.3.
5. **A motion report in text**, per arrival and click: what moved, when, how far, and flags for
   dead clicks, text crossing text, everything starting at once, late starts and long beats, and
   two beats at one time with different poses. Ignores deck chrome.
6. **Film a slide or a deck from one build**, with `--back` and frames spaced by movement.
7. **Retune the 26 motion and 14 data templates**, call site by call site, approved in batches from video.
8. **Building blocks agents hand-wrote**: masked heading, marker on a drawn route, object carried
   between slides on an arc, Camera stops by element.
9. **deck-motion skill rewrite**: motion brief per slide, canned patterns to avoid, critique rubric,
   the film, watch, fix loop.
10. **Ship the two new decks**: the key-press talk as showcase, the stress deck as fixture.
11. **Small fixes**: `decks new --help`, share image taken before the title appears, `settled()` ignoring images.

Left out: re-filming only changed slides, `decks new --recipe`, replacing an author's transition on slow screens.

## Decisions for the user

- Existing decks change look and may run slightly longer beats on upgrade (click counts do not
  move), with one opt-out covering curves, timing and transition. Or opt-in.
- Approval to revise the Final sections 4.3 and 5.1 of `docs/architecture.md`.
- A beat ceiling of 1.5 s for built-in motion.

Whether the new transition replaces `fade` as the fallback waits for the spike's video. Every
example deck sets its transition explicitly, so that choice affects only decks that set none.
