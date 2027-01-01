---
name: deck-motion
description: Use when building, filming or reviewing Decks reveals, slide transitions, animated figures, custom motion graphics, demos or story beats.
---

# Deck motion

Load `decks:working-with-decks` first. Guide filenames below live in
`node_modules/@steamfield/decks/docs/`. Read [motion.md](references/motion.md)
for click counts, timing and lifecycle when you start writing.

## Choose the slides

Plan motion with the arc. Mark the three to six slides where the talk
turns: the opening, the number it rests on, a belief it corrects, a
process the speaker walks through, the close. Put the work there. Dense
data and slides the speaker talks over stay quiet. Three big moves in a
row cancel each other out.

## Choose the lead

Write down what the audience should follow through the change. A new balance
starts where the previous column ended. A correction pushes one word out of
a sentence while the rest stays readable. If the audience can read everything
together and nothing needs explaining in sequence, leave it still.

Sketch the resting poses first, including arrival. Give the speaker a click
where they need to pause. Give each click one lead. Then find an action
that belongs to this subject: a balance drops, a map unfolds, a card is
pulled out of the last one. If the same move would suit any other slide,
keep looking.

For a talk with its own visual thread, draw the middle of every slide change
beside the two resting poses. Mark where the eye enters and leaves, and what
causes the next event: a light reaches the wheel, so the wheel turns. Build
and film the two neighbouring slides you expect to be hardest before the rest.

## Choose how to make it

- For a phrase already in view, use `Mark` or `Highlight`. For new material,
  use `Step` for one reveal, `Steps` for separate speaking points or
  `Stagger` for one ordered group. For a route, try `RouteMarker`.
- For a turn in the talk, look through the [templates](references/motion-templates.md).
  Check the action as well as the layout. In `process-flow` the connector
  reaches out and the next card slides from its tip.
- For a chart, load `decks:visualization` and `decks:deck-data`. On
  `line-trend`, `column-growth` and `bar-board`, try `build="focus"` for all
  the evidence followed by emphasis, or `"together"` for both in one beat.
- When the subject suggests its own movement, [write it](references/motion-graphics.md).
  Start from geometry, a copied template, a gsap timeline, Web Animations or
  your own engine. You can also write the whole slide change with `defineTransition`.
- For a canvas that keeps drawing by itself, such as a 3D scene or a physics
  simulation, load `decks:deck-scenes`. For a 3D figure that moves only on a
  click, use `Scene3D` from the kit.
- When slides stay up for a long time and feel like stills, put each one in
  [`Drift`](references/motion.md), a slow camera move that needs no clicks.
- Across slides, start with the default `carry`. Keep the same object in
  view with `Morph`. Film the boundary before adding another entrance, and
  look at whether both headlines stay readable while they pass.

## Choreograph one beat

1. Start a visible change within 50 ms so the speaker feels the press.
   Pick up from rest. On the way forward, keep the first half of a move
   on screen for at least 100 ms. Look for a readable middle and shrinking
   distances between frames as it lands.
2. Bring support in while the lead still moves. Let one small detail land
   last. For a group, tighten or open the gaps between starts. Try the kit's
   `easedStagger` with a fixed spread of `duration.base`. Four items and
   eight then take the same time from first start to last start.
3. Move type behind a fixed edge. Open a custom mask 20% past the line box
   above and below so accents and the tail of a g survive. Mask a rolling
   counter with `overflow: clip`; `decks inspect` reports `hidden`. Grow bars
   from their baseline and let the leading edge of a plate uncover its contents.
   Keep the lead at full opacity. Keep a headline in view through a swap.
4. Draw a mark and print its number from one changing value. At 60% the
   ring covers 60% of a turn. Give a custom count `duration.long` so the
   middle reads. Only an accent that carries no value may overshoot, once.
5. Finish within 1.5 s including delays. Back gets 0.3 s. A second press
   in either direction continues from the visible pose. Keep the scene
   readable throughout, including the handoff between two slides.

```ts
// Canned: a short fade and slide. Nothing has weight, and any slide could use it.
tl.fromTo(title, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.3 });

// The title's parent holds still and clips: overflow: clip; padding-block: 0.2em.
// The line comes out from behind that edge at full colour, and lands softly.
tl.fromTo(title, { yPercent: 140 }, { yPercent: 0, duration: duration.slow, ease: ease.land });
```

The helpers are a starting point. Everything they do is open to a file in
the deck through public imports, so when one almost fits, copy it or write
your own.

## Check the recording

Build one beat. Run `decks check`, then `decks inspect <deck> --motion`.
[Film the step](references/checking-motion.md), read the frames in order
and watch the video at speed. Fix the first frame that breaks the action
and film again. Would you use this take in a video without cutting around
the transition?

Press again while the lead moves, then try Back halfway. Jump to a later
click and reload. Compare the resting poses in instant motion and the other
views. Run `decks inspect <deck> --every-click` for layout. Report any
motion you could not verify.
