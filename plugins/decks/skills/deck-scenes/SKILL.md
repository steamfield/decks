---
name: deck-scenes
description: Use when a Decks slide needs a canvas that keeps drawing, such as a 3D scene, a physics simulation, particles or a shader background, to choose the look, build it, see it running and make it hold up on other machines.
---

# Live scenes

Load `decks:working-with-decks` first, and `decks:deck-motion` for how clicks and Back work. This skill is for a canvas that draws every frame. A 3D figure that moves only on a click is simpler with `Scene3D` from the kit (installed `docs/kit.md`), and charts, text and SVG need no canvas.

## 1. Decide whether the slide needs a scene

Cover the headline and take the scene away. If the slide explains the same thing without it, the scene is decoration: give it a job or leave it out. A good job is something a still picture can't do, such as a pile that falls because of what the speaker just pressed. One scene carried through several slides is usually worth more than several scenes.

## 2. Mock it, then ask

Make three or four slides as still pictures: arrival, the hardest state and the last one. Flat HTML, SVG or a sketch is enough. Show them to the user and get the direction approved before writing the scene, because changing it later costs the most.

Write down three things now, for every slide and click with a scene:

- What the still is. The PDF, the overview, the presenter's window and every failure show it instead of the scene, so each click needs its own.
- What Back does. A simulation can't run backwards. Restart it from a saved state on each click, or record a run and play it back. Both give the same picture every time a click is reached.
- What someone sees who opens the slide directly at its last click.

If a headline says what a simulation will do, run the simulation first, without drawing it, and write the headline from what happened. Physics has its own opinion about which stone brings an arch down.

## 3. Get a picture to match

For a realistic look, render one slide in a path tracer and match the scene to that picture. Tuning a shader by eye takes longer and ends up further off. [scripts/reference.py](scripts/reference.py) is a short Blender script to adapt; [reference.md](references/reference.md) says how to run it. It downloads about 650 MB and needs Python 3.11, so ask the user first. For any other look, the approved mock is the picture to match.

## 4. Build it so it can fail

Use the library that fits: three.js, a physics engine, plain WebGL or a 2D canvas. Run it with `createLiveCanvas` and `useLiveCanvas` (installed `docs/motion.md`), which handle when it runs, failures, slow machines, size and sharing one canvas between slides. If the library insists on making its own canvas, as React Three Fiber does, you handle those yourself. Either way, go through [canvas.md](references/canvas.md) before the first version is done. Most of it can't be seen on your own machine, and it is harder to add later. `decks stress` checks the failures and the sizes in step 6. The stills, Back, `settled()` and leaving the slide are yours to check.

Set `clicks:` in the slide's frontmatter, because the compiler can't count clicks inside a component.

## 5. Look at it running

`decks shot <deck> <slide> [click]` turns motion off, so it shows the still. Use these instead:

```bash
decks shot <deck> <slide> [click] --live        # the scene, and whether it is live, still or blank
decks film <deck> <slide> [click] --seconds 5   # frames over time, evenly spaced
```

Put the picture next to the reference and write down every difference you see before you change anything. Then fix the largest. [looking.md](references/looking.md) lists what to look for and the shader mistakes that cause it. Film each click, and at least 5 seconds of the scene doing nothing. `--seconds` opens click 0 directly, so film an arrival from the slide before with plain `decks film <deck> <slide> 0`. If every frame looks the same, film again with another `--frames`: a swing can line up with the frames and look frozen.

## 6. Break it

```bash
decks stress <deck> --all    # every click with a scene, about a minute each
decks film <deck> --all
decks inspect <deck> --every-click
```

`stress` presses to the click as well as opening it there, and opens the slide hidden, on a slow network, on the CPU, without WebGL, with its context lost and at other window sizes. Fix every `blank`. Look at the sheet for every `check`, and then at every other picture: `live` only means that the canvas drew something, not that nothing is cut off, sunk into the floor or missing in a corner. The installed `docs/cli.md` says what each answer means and what `stress` misses.

Then go through the deck in `decks dev`: go back halfway through a move, leave the slide and return, reload on the last click, and resize the window. If the talk will be given from another machine, time the frames there with [scripts/frame-times.mjs](scripts/frame-times.mjs).

Tell the user which of these you ran, on what machine, and what you couldn't check.
