# RFC 0014: Tools for agents that build live 3D slides

Status: Done for 1.7, 2026-12-28. Build plan: `plans/done/live-canvas.md`. Two devil's
advocate reviews (Gemini Neon and Codex Astra) found the first version of this text not ready. It was
revised to answer them, and a third review (Opus) read the build plan against the code.

## TL;DR

A coding agent can write a good 3D or physics slide in whatever library suits it. What it can't do today
is look at one running, or find out what the slide does on a machine unlike its own. This RFC fixes that
first, with tools that work on any canvas, and then removes the code every such deck has had to write.

1. The CLI: `decks shot --live`, `decks film --seconds` and a new command, `decks stress`.
2. A skill, tested by an agent that builds a physics deck with those tools and nothing else from here.
3. A canvas host, `createLiveCanvas`, that a deck may use and no tool requires.

The agent picks the renderer. three.js, matter.js, Rapier with any renderer, and plain WebGL all count.

## Terms

A live scene is a canvas that keeps drawing while its slide is up. A still is the picture that stands in
for one: an image in the room, an SVG in the other deck. A state is one slide at one click. The room is
the WebGL scene behind every slide of `examples/agent-experience`. The night drive is the animated
sunset on the cover and the closing slide of `examples/building-for-agents`.

## Problem

An agent that builds a live scene has three gaps, and each cost time on the last deck.

It can't see the scene running. `decks shot` always passes `?motion=instant`
(`packages/node/src/cli/commands/shot.ts`), which asks for the still. `decks film` plays the step and
stops when the slide settles, so it misses a scene that goes on after that.

It can't see the scene fail. A laptop without a GPU, a window that opens behind another and a graphics
context lost halfway through a talk all happen somewhere else. The agent that wrote the code gets no
sign of it.

It has no picture to compare with. The agent could see the first version of the room and didn't know its
cut edges looked cartoonish until Riley said so.

Every deck with a live scene also writes its own code for opening the canvas, showing a still and
keeping up on a slow machine. The guide tells authors of custom motion to "handle three things"
(`docs/guide/motion.md`), and a full-slide canvas has about a dozen.

## Evidence

### From building the room

The agent that built it wrote 22 capture and timing scripts and never ran `decks shot`. They did these
jobs:

| What the scripts did | Where it goes |
| --- | --- |
| Captured a slide with the scene running | `shot --live` |
| Took pictures over several seconds and tiled them | `film --seconds` |
| Tried a slow load, the CPU, a lost context, a hidden window, a resize | `stress` |
| Timed frames | A script in the skill, because the numbers describe one machine |
| Called the room's own shader code to find a division by zero | Nowhere. It was about that shader |

Most of them waited a guessed number of seconds before each picture.

The first shader was tuned by eye. Rendering the same slide in Blender's path tracer then gave a picture
to match. The first reference took 12 minutes to set up, and 25 minutes later the shader held on all 41
states. Next time the reference should come first.

### From a test on December 27

We built a small deck with a ball bouncing in a plain WebGL canvas. It uses no Decks code and handles no
failures. One slide puts it on a white page, one on patterned artwork, and one adds a settle probe that is
always busy. Then we ran today's tools on it, and throwaway scripts that do what this RFC proposes, on an
M3 Max.

`decks film` took its last frame at 1,117 ms, with the ball still bouncing.

The timed film described below ran on `film`'s own clock (`installStepClock` and `stepClock`), at
640 × 360 with six frames:

| Filmed | Until the canvas drew | The film | Two runs match |
| --- | --- | --- | --- |
| The ball, 5 s | 0.1 s | 0.2 s | 6 of 6 frames |
| The busy ball, a click, 15 s | 0.1 s | 0.3 s | 6 of 6 |
| The room, slide 19, a click, 5 s | 0.8 s | 0.6 s | 6 of 6 |
| The room, slide 1, its opening, 8 s | 0.8 s | 0.8 s | 6 of 6 |
| The night drive, slide 1, 10 s | 0.9 s | 0.8 s | 0 of 6, cause not found |

An earlier script started filming without waiting for the canvas. The room's first two frames came out
black, and most frames differed between two runs.

`stress` was tried by hiding everything on the slide except the canvas, and looking at what was left:

| Condition | Ball on white | Ball on artwork | Night drive, slide 1 | Room, slide 19 |
| --- | --- | --- | --- | --- |
| Normal | Picture | Picture | Picture | Picture |
| Hidden for 5 s, then shown | Picture | Picture | Picture | Picture |
| Drawn on the CPU | Picture | Picture | Picture, 11 frames a second | Nothing, a still in its place |
| No WebGL at all | Nothing | Nothing | Nothing, a still in its place | Nothing, a still in its place |
| Context lost | Chrome's broken-canvas icon | The same icon | Nothing, a still in its place | Nothing, a still in its place |

A healthy ball's canvas is 98.5% one shade, so "almost one colour" can't be the test for a broken one. An
earlier script measured that wrongly, and both reviews caught it.

### From the code each deck wrote for itself

Three pieces of code here host a custom scene, and each handles a different subset. (`Graph3D` also
draws with WebGL, through a chart library.)

| | `agent-experience` | Night drive | `Scene3D` |
| --- | --- | --- | --- |
| Renderer | WebGL 2, no library | three.js and `postprocessing` | three.js |
| Shows a still if the context is lost | Yes | Yes | Yes |
| Limits the pixels it draws | Yes, and lowers them on a slow machine | Fixed limit | No |
| Gives way to the still on a machine that is too slow | Yes | Only if loading and the first frame take over 3 s | No |
| Goes live after opening in a hidden window | Yes | Yes | Yes, nothing times out |
| Stays open from slide to slide | Yes | No | No |
| `settled()` waits for it to open | Yes | Yes | Yes, while three.js loads |

Three of the night drive's rows were "No" until December 27, when the bugs were fixed in its own code
(`e2e/building-for-agents.spec.ts`). It had shipped with them because its host was written from
scratch: a cover opened in a hidden window stayed on its still for good. The room
doesn't have this bug, because its scene may still take over after its still is up. Nothing carried that
across.

The room's version took several rounds to get right. Of the deck's 17 commits on 2026-12-26, five fix
the host (`a6c0be81`, `558fa3f4`, `11e68b07`, `5760dbbd`, `c015cdd4`). Among what they fixed:

- A machine without a GPU never fell back, because frames longer than 1.5 s were ignored.
- A slow machine that went full screen stayed at the size the small window had settled on.
- Text went blurry after going full screen, and each change of size showed one black frame.
- No headline showed while the room opened.
- `settled()` resolved while the page was still dark, so a capture could be black.
- When the graphics card refused a texture format, the room was black with no fallback.

CI failed twice on the same subject, because its runners have no GPU.

## Options

A. Write the advice down and stop. The agent already knew most of it and still wrote 22 scripts.

B. Build only the tools. They find a missing fallback, and every deck still writes one. Two decks have
now done that, and one shipped with bugs in it.

C. Build the host first and have the tools ask it for the scene's state. This was the first draft of this
RFC. The tools would then work only for decks that adopt the host, and an agent using three.js its own
way would get nothing.

D. Use React Three Fiber as the host. It has a `fallback` for browsers without WebGL and, in drei, a
`PerformanceMonitor` that raises or lowers the resolution. It picks the library for the agent, and the
room isn't a three.js scene. A `Canvas` also belongs to one component, and `PlayView` mounts up to four
slides, so a scene shared between slides still needs an owner outside React.

E. Publish the room as a component. Every deck that used it would be the same deck.

F. The tools first, then the skill, then the host. This is the proposal.

## Which slides it serves

| Slide | What it gets |
| --- | --- |
| A 3D model or scene in three.js, turning or lit over time | All of it |
| A physics simulation, for example Rapier or matter.js | All of it. On a 2D canvas the context check is skipped |
| Particles, fluids, shader backgrounds | All of it |
| A 3D figure that moves only on a click | `Scene3D`, as today, and `stress` works on it |
| Charts, SVG and DOM motion | Nothing. Use the motion templates, `film` and `inspect` |

Physics has two limits that nothing here removes. A simulation that is slow on the CPU isn't helped by
drawing fewer pixels. And a simulation can't run backwards, so a slide that steps through one has to
restart it from a saved state on each click, or play a recorded run. Phase 2 builds a physics slide to
find out which works.

## Design

### 1. Seeing it: `shot --live` and `film --seconds`

Both need to know when a canvas has drawn, and so does `stress`. `settled()` can't say, because it knows
nothing about a scene that loads its own model. The CLI finds out by hiding everything on the slide except
the canvas, putting a plain colour behind it and taking a picture. Whatever isn't that colour was drawn by
the canvas. Artwork, headlines and a still behind the canvas don't count. On a slide with a WebGL or WebGPU
canvas, 2D canvases don't count either.

`decks shot <deck> 19 --live` leaves out `?motion=instant`, waits up to 10 s for the canvas to draw and for
`settled()`, and takes one picture. If the slide is still busy after 10 s it takes the picture anyway. It
prints `live`, `still` or `blank` as defined below, and exits 1 unless the answer is `live`, because a
still made from the same shader looks right in a picture. It exits 1 on a slide with no canvas.

`decks film <deck> 19 --seconds 5` films five seconds, whether or not the slide settles.

- It opens slide 19 directly. It doesn't film the change from slide 18, which plain `film` does.
- With a click, `decks film <deck> 19 1 --seconds 5`, it opens the slide one click earlier, lets the scene
  run for two seconds, presses the key and films from there.
- While the scene loads, the page's clock moves one frame at a time, so timeouts in the deck don't run ahead
  of loading. Filming starts at the first frame the canvas draws. After 10 s without one, it exits 1 and
  says so.
- It makes one pass. The frames are evenly spaced, and `--frames` sets how many. It takes 1 to 30 seconds.
- It can't be combined with `--back`, `--all` or `--video`.

This is a second way through `film`, not a flag on the first. `play-step.ts` waits for the slide before to
settle, gives up after 10 s of motion and syncs with the browser on each of 60 ticks a second. A reviewer
measured that at 1.2 s for each second of the ball. The timed film keeps the same clock and moves it
250 ms at a time.

It repeats exactly when everything in the scene follows the page's clock. A scene that uses `Math.random`,
or that finishes loading on a different frame, may not. Workers keep their own time, and we haven't tested
one. CSS animations that loop forever still look frozen, as the guide says.

### 2. Breaking it: `decks stress <deck> <slide> [click]`

It opens the slide once per condition, writes one labelled sheet and prints a line per picture. The output
looks like this:

```text
slide 19  normal                     live   60 fps
slide 19  after a press              live   60 fps
slide 19  after quick presses        live   60 fps
slide 19  hidden, then shown         live   60 fps
slide 19  slow load, still loading   still
slide 19  slow load, loaded          live   60 fps
slide 19  on the CPU                 live   2 fps
slide 19  no WebGL                   still
slide 19  context lost               blank  the canvas is on the slide with a lost context
slide 19  1920x1080                  live   60 fps
```

| Condition | How | Pictures |
| --- | --- | --- |
| Normal | Nothing changed | One |
| Pressed | The slide is opened a step earlier and reached with the arrow key | One after a press, one after Back and forward again without waiting. Both are compared with the normal run (added after the physics deck) |
| Hidden, then shown | The page reports itself hidden and gets no animation frames for 5 s, then both come back | One, after it is shown |
| Slow load | Scripts, fetches and models the page asks for after the deck has started are held. Images aren't, so a still can load | One after 4 s with everything held, one after letting go |
| On the CPU | Chromium's software renderer | One |
| No WebGL | `getContext` returns null for WebGL and WebGPU | One |
| Context lost | `WEBGL_lose_context` on every WebGL context the page made, remembered by wrapping `getContext` before the page loads | One, after each context reports that it is lost |
| Resized | From 1280 × 720 to 1920 × 1080, 1024 × 768 and 390 × 844 on the same page | Two at each size: at once, and a second later |

A condition that couldn't be applied is printed as `skipped`, with the reason, and never as a pass. That
covers a 2D canvas, WebGPU or a canvas in a worker for "context lost".

What the canvas draws is measured as in section 1. What appears in its place is measured by hiding the
canvas and comparing the slide with the normal run, also with its canvas hidden.

| Answer | Meaning | Exit |
| --- | --- | --- |
| `live` | The canvas draws a picture | 0 |
| `still` | The canvas draws nothing, and the slide shows something it doesn't show in the normal run | 0 |
| `blank` | The canvas is on the slide with a lost context, or draws a single colour where it drew a picture before, or draws nothing and leaves one flat colour | 1 |
| `check` | The canvas draws nothing and nothing new appears, but there is artwork there. This may be a poster that was behind the canvas all along, or a missing scene | 0, and listed at the end |

It also exits 1 on an uncaught page error. Console errors are printed and don't fail it, because three.js
logs one when WebGL is missing even if the deck handles that well. If the normal run isn't `live`, it says
that the scene doesn't run on this machine and exits 1, since there is nothing to compare with.

Each `live` line has a frame rate, and says `not moving` when the normal run moved and this one doesn't.
Neither fails the command. A scene may have come to rest, and a slow computer isn't a bug in the slide. A
`live` at 2 frames a second is still something to fix.

It runs in real time, since a paused clock would hide a slow machine.

It won't find everything. Of the six bugs listed under "Evidence", it shows three as text or in the sheet:
the machine without a GPU that never fell back (the frame rate), the soft picture after going full screen,
and the slide with nothing on it while the room opened. It misses a single black frame, a graphics card
that refuses a texture format, and `settled()` resolving too early. A division by zero turned the room
black only at widths from 1333 to 1344 pixels, or partway through a move at 1366, and it would miss that
too. The agent has to look at the sheet.

This is a new command because `inspect` measures layout in one normal browser. It will pass the 150
lines at which `AGENTS.md` says to stop and ask. This RFC is that question, here and for the host.

### 3. Knowing what good looks like: the skill

`plugins/decks/skills/deck-scenes/` covers a scene from the first mock to the last check:

1. Decide whether the slide needs a scene, using `deck-design`'s cover test.
2. Mock three or four slides and get the direction approved.
3. For a realistic look, render one slide in a path tracer and match the scene to that picture. The skill
   carries a short Blender script to adapt. It needs Python 3.11 and downloads about 650 MB, so the skill
   says so and asks first. For any other look, the reference is the approved mock.
4. Build it in the library that fits. Before the first click is written, decide what Back does and what
   the still is for every state, and handle the conditions `stress` tries. The skill lists them.
5. Look at it with `shot --live` and `film --seconds` next to the reference, and write down the
   differences before changing anything.
6. Run `stress` on every slide with a scene, and `film --all` and `inspect` on the deck.

It lists what to look for in the pictures, and the shader mistakes the room made: a division by zero that
turned the whole screen black at a few window widths, texture reads inside branches without
`textureGrad`, `smoothstep` with its edges reversed, too few steps along a low sun, and a tone curve that
turned orange to yellow. It carries the 20-line script that times frames with the browser's frame limit
off.

### 4. Not writing it again: the host

About 300 lines move into `@steamfield/decks/motion` as `createLiveCanvas` and `useLiveCanvas`. The host
opens the canvas, decides when to show a still, picks a resolution the machine can keep up with, and falls
back when the context is lost. Everything drawn on it stays in the deck. A deck that doesn't use it loses
nothing in sections 1 to 3. It also covers bugs the tools can't show, such as the black
frame on a resize and `settled()` resolving while the page is dark.

This is the design from the first draft, checked against the room and the night drive. The physics deck
from phase 2 may change it, and that is why it comes last.

#### What the deck writes

A scene is created once, in a module, and slides ask for it:

```ts
// scene/live-room.ts
export const room = createLiveCanvas({
  name: "The live room",
  async open(canvas) {
    const graphics = openGraphics(canvas); // first, so a machine without WebGL fails at once
    const [surfaces] = await Promise.all([loadSurfaces(), loadFaces()]);
    return createRoom(graphics, surfaces);
  },
});
```

```tsx
// components/Room.tsx
const { state, scene, ref } = useLiveCanvas(room);
return (
  <div data-state={state}>
    {state !== "live" && <img src={plateUrl(id, clicks)} alt="" />}
    <div ref={ref} aria-hidden="true" />
  </div>
);
```

`open` returns the scene. The host calls three methods on it, and the deck calls whatever else it has,
such as the room's `show(key, scene)`:

```ts
export interface LiveScene {
  /** Called before the first frame, and again whenever the scene takes over from a still.
   *  `seen` is true when the still is on screen. */
  start(seen: boolean): void;
  /** Called just before `draw` when the size has changed. `ratio` is drawn pixels per canvas unit. */
  resize(size: { width: number; height: number; ratio: number }): void;
  /** Draws a frame, or returns false when there is nothing to draw yet. `seconds` counts only the
   *  time the scene has been on screen, and `step` is how much of it is new: 0.1 at most. */
  draw(seconds: number, step: number): boolean;
}
```

- `state` is `opening`, `live` or `still`. The deck keeps its still mounted while `opening`, hidden, so
  the picture has loaded by the time it's needed, and fades it in within `duration.slow`. Which still to
  show, and having it loaded, is the deck's job. The host only says when. A context lost on a later click
  needs a still that hasn't been on the page yet, so a deck that wants it at once loads it ahead.
- `scene` is defined only on the slide that holds the canvas, from the moment `open` resolves. That is a
  little before `live`, because the room can't draw until its slide has told it what to show.
- `ref` marks where the canvas goes. The canvas is in the page before `open` is called, because the
  night drive reads its colours from the canvas's computed style.
- The scene applies the size itself. three.js keeps its own copy of it, and setting `canvas.width` from
  outside leaves its viewport wrong.
- `start(seen)` exists because both decks open with a sunrise and their stills show daylight. A scene
  that takes over from a still has to begin in daylight, with no move from whatever it drew last. It isn't
  called when a slide is left and shown again with the scene still open. A simulation that should start
  over then has to do that itself, and phase 2 shows whether the host should.

`createLiveCanvas` takes one option, `stillAfter`: how long the slide may stay dark before the still
comes up, 1.2 s unless set. The night drive needs 3 s, its limit today. Its cover plays a sunrise that
takes a minute, and a visitor whose three.js arrives after 1.2 s would otherwise never see it.

#### What the host does

```mermaid
stateDiagram-v2
  [*] --> opening: the active slide asks for it
  opening --> live: first frame drawn
  opening --> late: stillAfter passes first
  late --> live: still has faded in, first frame drawn
  opening --> failed: open() throws
  late --> failed: open() throws
  live --> failed: context lost, draw throws, or too slow
```

A slide sees `late` and `failed` as `still`.

| What happens | What the host does |
| --- | --- |
| The active slide uses the canvas, in play view, with live motion | Opens it once and keeps it until the page closes |
| `open` resolves before `stillAfter` | Calls `start(false)`. The timer runs on until `draw` first returns true |
| `stillAfter` passes with nothing drawn, whether or not `open` has resolved | The still comes up. `settled()` goes on waiting for the scene. `start(true)` is called before the next `draw`, once the still has faded in |
| The canvas isn't `live` | It is in the page with `visibility: hidden`, so an empty canvas never covers the still |
| The window is hidden while it opens | The timer stops until the window is visible |
| The view is the overview, presenter or print, or motion is instant | `still`. An open canvas stops drawing. Going live again on the same slide calls `start(true)`, and so does going live on a slide picked in the overview. |
| The next slide uses the same canvas before the scene has drawn | The timer runs on, and once the still has come up on one slide the next one's is up at once |
| The scene opens after `stillAfter`, on a slide without the canvas | The next slide with the canvas starts as if the scene had been on time |
| A neighbour is mounted off screen | `opening`, or `still` while the scene is late or once the canvas has failed, and never `scene` |
| Opening fails, a frame throws, or the context is lost | `still` until the page reloads. The canvas is taken out of the page, with one console warning: "The live room is not available, so slides show stills." and the cause. |
| Frames are slow | Draws fewer pixels in steps of 0.75 of each side, down to 1280 × 720 in total. A step that doesn't help is undone. |
| Frames take over 125 ms, at the smallest size or where a smaller size doesn't help | The same as a failure |
| The next slide uses the same canvas | Moves it there. The scene keeps running. |
| Two slides are active, during a live transition | The arriving slide has it and the leaving one shows its still. A deck that shares a canvas between slides sets `transition: "cut"`. |
| The next slide doesn't use it | Stops drawing and keeps the scene open |
| The scene's module is edited in dev | The hook is passed a new canvas and lets go of the old one, which stays in memory until a reload |

The canvas is never closed. The room works this way today. The night drive frees its context when its
slide is left, so moving it costs graphics memory for the rest of the talk. An earlier draft closed the
canvas after 30 seconds unused, and that rule caused most of the ordering problems the review found. Our
limit was 256 MB, which is a guess. The night drive keeps 90 to 155 MB more than before: on slide 3 after
leaving the cover, Chromium's GPU process holds 609 to 667 MB, and it held 512 to 518 MB when the scene
was freed (a Mac, 2026-12-27). So there is no closing.

The size is that of the `ref` element, times `useSlideScale()`, times `devicePixelRatio`, up to 2560 ×
1440 pixels in total. The room limits its width today, which is the same thing at 16:9. The size is
compared every frame and applied just before drawing. The element can be larger than the slide: the
night drive's covers the whole window and can hang over its edges.

`settled()` waits until the canvas is live or has failed, through `registerSettleProbe`, as long as the
active slide wants it. The first draft stopped waiting when the still came up. The physics deck did that,
and `decks film` then pressed the key for a scene that hadn't loaded. Drawing runs on
`gsap.ticker`, so `decks film` steps it like everything else. In a deck played in a frame, `settled()` stops
waiting once the still is up: the site's player covers the deck and holds its keys until then.

The code goes in `packages/motion/src/live-canvas/`. It needs gsap, the slide hooks and the settle
probe, which `motion` already has. The room's deck doesn't import the kit, and the kit's index pulls in
the chart library. At about 300 lines this is over the 150 at which `AGENTS.md` says to stop and ask.
This RFC is that question.

`@pmndrs/detect-gpu` was considered for the slow-machine check. It looks a GPU up in a table of
benchmark results that it downloads. A talk may have no network, and the table can't say how long this
scene takes, so the host measures its own frames.

One canvas behind all the slides, as a deck-level layer, was also considered. Layers are rendered inside
each slide today (`slide-host.tsx`), so it needs a new kind of layer in the runtime, and the night drive
sits inside a `StoryCover` with content above and below it.

### 5. What stays in the decks, for now

These parts of the room look reusable, and have one caller each:

- `moves.ts` (139 lines) plays one state into the next, turns round on Back, and hurries when a key is
  pressed mid-move.
- `measure.ts` (78 lines) reads laid-out text as lines a scene can draw, so slide text stays real text.
- `plates.mjs`, `render-plate.ts` and `plates.ts` (146 lines) render the still for each state. A
  browser test compares each slide's measured layout with the one its still was rendered from. It
  doesn't notice a shader change.

Each moves to the framework when a second scene needs it. `graphics.ts`, the WebGL helpers, stays in the
deck. three.js and smaller libraries already do that job.

`Scene3D` doesn't change. It draws only when its timeline moves, so a loop that draws every frame would
be a step back.

## Plan

Tests of the tools use small fixture scenes, which run fast without a GPU, so they pass on the Linux host.
Checks on the two real decks are made by hand on a Mac with a GPU, and the results are written down. No
gate depends on whether a real deck is `live` on a machine without one.

### Phase 1: the tools

1. Finding out what a canvas draws, and `shot --live`. Done when it answers `live` for the ball on white
   and on artwork, `blank` and `still` for scenes built to be those, and waits for a scene that loads a
   file `settled()` doesn't know about. On the Mac, slide 19 of `agent-experience` is `live`.
2. `film --seconds`. Done when the ball is at the places its equation gives for each frame's time, two runs
   match, and it works on a slide whose probe is always busy, on a click from such a slide, on slide 1 and
   past 10 s. On the Mac, the room and the night drive are filmed twice, and the cause of any difference is
   written in the guide.
3. `stress`. Its fixture deck has a scene that handles every condition, one that handles none, the second
   one on artwork, one that draws solid black behind a headline and an SVG, one that stops moving after
   being hidden, one whose fallback is only text, one that catches a renderer failure after it is logged,
   and a 2D canvas. Done when each gets the answer in section 2 for every condition, and `skipped` where one
   can't be applied. On the Mac, the two real decks give the answers in the evidence table.
4. The guide: `cli.md`, `agents.md` and "Custom motion" in `motion.md`, which gains the list of what a
   live canvas has to handle. Done when it says what each answer means and what `stress` misses.

Phase 1 changes no deck, and ships as a minor release on its own.

### Phase 2: the skill, tested on a physics deck

5. The skill, as above. Done when item 6 has been run with it.
6. An agent in an empty folder, with the packed package and the skill, builds a five-slide deck around one
   3D physics simulation, in a library it chooses. The brief asks for a click that changes the simulation,
   Back from that click, a second slide that shows the same simulation, and a slide that looks right when
   opened directly at its last click and in print. It gets no pointer to the room, the night drive or this
   RFC. It commits its first working version before it runs `stress`, and commits again after.
   Done when `stress` has no `blank` on any slide with a scene and Riley has seen the deck. We then write
   down here the scripts the agent still wrote, what `stress` found that the skill hadn't prevented, how it
   did Back, how long its canvas code is, and for each difficulty whether it changes the host, the skill or
   nothing. If the library owns its canvas, as React Three Fiber does, we say so, because the host can't
   serve that deck.

### Phase 3: the host

7. The host's interface is checked against the physics deck, and this RFC is updated with what changed.
   Its logic is tested in jsdom with fake timers and a scene that records its calls, since the host never
   creates a context itself. One test has `open` resolve at once and `draw` return false past `stillAfter`,
   and another has the slide left before the first draw. What jsdom can't show is tested in a browser: the
   picture isn't stretched, no frame is black when the size changes, and the still has loaded before it's
   shown. Done when each row of the host's table and each of those has a test.
8. All three decks are ported on a branch to test the interface. The room's port is only a trial, and merges
   with item 10. Done when they run. Stop and rethink if any of them needs a second option, or if the host passes
   400 lines.
9. The night drive and the physics deck merge with the host. Three things change for the night drive: a
   failure on the cover also puts the closing slide on its still, a scene that loads late takes over from
   the still, and the closing slide shares the cover's scene. Because of the last one the scene gets a
   `restart`, which the closing slide calls on its first visit. `e2e/building-for-agents.spec.ts` changes
   where it checks how the canvas is hidden and sized, and keeps what the audience sees. Done when that
   spec passes, new tests go cover, closing slide, cover, closing slide and fail the cover first, `stress`
   has no `blank`, both slides have been compared with today's by eye, and the memory after leaving the
   cover is written down here.
10. The room moves to the host, as its pilot. This text first held it until after the talk on March 5, 2027.
    Riley moved it forward on December 28, 2026, because there is time to find what goes wrong. Done when `live-room.ts` holds only the call above and its fonts,
    `pacer.ts` is gone, its browser tests pass unchanged, and `film --seconds` at the same times gives the
    same pictures before and after, for the opening and for ten moves. Today two runs match exactly, so any
    difference has to be explained. The opening and twelve moves match to within one level of 255, with the
    old room's clock started at its first frame, as the host's is. The pilot found that the host
    did worse than the old room while a scene is slow to load: each key left the next slide dark for another
    1.2 seconds, and the site's player waited for the room and not for its still. Both are fixed in the host.
    One browser test changed: it checked `settled()` with a room that never loads, and now does so in a frame.
11. A section in the guide, linked from "Custom motion", marked as new and likely to change. Done when an
    agent given only the guide builds a scene on the host whose `stress` has no `blank`.

### What the physics deck showed

The deck is `examples/hanging-arch` (alias `arch`): five slides on why an arch stands, with 21 loose stones
in Rapier, drawn by three.js. An agent built it from the packed package and the skill alone. `stress` has no
`blank` on any of its nine clicks. On December 27 it was compared with what this RFC expected:

- Scripts it still wrote: one that draws the still for each click from the scene, one that presses keys the
  way a nervous speaker does, one that compares a click reached by pressing with the same click opened
  directly, and a check of the physics without a browser. The second and third are now part of `stress`. The
  first is a recipe in the skill, and the last belongs to the talk.
- Its worst fault passed every command. Opening slide 4 at click 1 looked right. Pressing to it left the
  wooden frame stuck halfway down, because the loop that moved it stopped once the stones were at rest.
  `stress` now goes there both ways and says when they differ.
- One fault neither the agent nor a command noticed: the hanging chain sank into the floor on two slides. It
  was plain in `shot --live`. The skill's list of what to look for now has it, and `stress` ends by asking
  for a look at every picture.
- `stress` could only say `check` for its stills, 27 times, because they sat behind the canvas from the
  start, as the skill advised. The skill now says to hide the still while the canvas is live. The host's
  interface already works that way.
- Back never runs the physics. It glides from what is on screen to the earlier click's end pose in 0.3 s.
  Pressing forward always starts the run from the same pose, in fixed steps of 1/240 s, so every visit looks
  the same.
- About 255 lines hold the canvas, against 890 for the stones, the look and the physics. Nothing in the 255
  is about arches.
- three.js draws into a canvas it is given and Rapier has none, so the host can serve this deck.
- For the host, one change: `settled()` waits for the scene and not for the still. The deck didn't need
  `start` to restart anything, because it tells its scene which state to play.
- For nobody: `useSlide()` telling a component whether it was reached by Back, and a `stress --all`.

## Scope

In: two flags, one command, one skill, one physics deck, the host, and the decks moved onto it.

Out:

- `film --seconds` with `--video`. Thirty seconds would be 1,800 screenshots, and agents read sheets.
- MCP versions of the tools. The MCP server has a screenshot tool and no film tool today. Add these once
  the CLI versions have proved useful.
- `decks perf`. The timing script answers the one question we have, which is Windows.
- A promise that `settled()` is right. Each deck and the host test that, in the same turn as it resolves.
- A decision on `moves.ts`, `measure.ts` and the stills. One physics deck can't show whether they're
  needed.
- A sweep over every window width, and `stress` for a whole deck in one run.
- Firefox and Safari in `stress`.
- A physics engine, a renderer, a shader or lighting library, or a scene editor. The agent picks its own.
- `decks new --scene`, a starter copied from the room. Its scans alone would add about 870 KB to a 2.5 MB
  package.
- Closing a canvas, and reopening one after a lost context. If that happens on a stage, the talk goes on
  with stills.

## Risks

| Risk | What we do |
| --- | --- |
| `stress` fails a slide that is fine | It fails only for the reasons in section 2, and each has a fixture. Anything it can't tell is `check`, which doesn't fail |
| `stress` passes and the slide still looks wrong | It writes the sheet for that reason, and the skill says to look at it |
| `stress` gives different answers on different machines | Its fixtures are small enough to be the same everywhere. For a real deck, "on the CPU" may be `live` or `still`, and both pass |
| Agents pass `stress` and skip judging the look | Step 5 of the skill asks for the differences from the reference in writing |
| The host fits these three decks and no fourth | The guide says the API may change, and it ships as a minor release |
| Performance is known on one machine | Frame times so far are from an M3 Max: about 2.5 ms at 1080p. The timing script runs the decks on a Windows laptop with integrated graphics before the release that contains the host |
| Something else changes the talk's deck before March 4 | Build today's deck to a static folder and keep it with the talk's files |
| Agents reach for WebGL on slides that don't need it | The skill's first step is the cover test, and `deck-motion` still points at the templates and `Scene3D` first |

## Verification

`rr rd-check`, and the WebGL specs on one core of the Linux host, as `AGENTS.md` asks. After phases 2 and
3 the decks are also opened from the live site and pressed through forward and back.

## Open questions

1. Is `stress` the right name? Recommended: yes. It says what it does, and the command takes one slide.
2. Is there a Windows laptop with integrated graphics to test on? Recommended: hold the host's release for
   it, and nothing else.
3. Are `createLiveCanvas` and `useLiveCanvas` the right names? Recommended: yes. `Scene` and `Stage` are
   taken, and `LiveTerm` already uses "live" for something that runs on the slide and has a fallback
   elsewhere.

## Decisions already made

Riley decided on December 27 that the goal is agents working on any 3D or physics slide, that the tools
come before the host, and that the host is still built.

The two reviews of this version agreed with that order. Four of their suggestions weren't taken:

- Cutting the Blender script from the skill. Matching a reference improved the room more than anything
  else did.
- Cutting the slow load from `stress`. It now takes a picture while everything is held, which was the
  objection.
- Releasing the host without a test on a Windows laptop. Slow machines are what the host is for.
- Asking the agent in phase 2 for a library that fits the host. It chooses, and we learn from that.

A devil's advocate review of the first draft settled these points about the host. Don't reopen them
without new evidence.

- The room merges after the talk. (Reopened by Riley on December 28, 2026: it is the host's pilot. Item 10.)
- The canvas is never closed. An earlier rule that closed it after 30 seconds could dispose a scene
  another slide was waiting for, and could leave one open for good.
- `scene` reaches only the slide that holds the canvas. Otherwise hidden neighbours tell the room to show
  their own state.
- `start` is called each time the scene takes over from a still. That review also had the still's timer
  stop when `open` resolves. The later reviews showed that this could leave a slide dark for good, so it
  now runs until the first frame.
- `stillAfter` is an option, so the night drive keeps its sunrise on a slow connection.
- The canvas is sized from its own element. Sizing it from the slide would stretch the night drive on a
  portrait screen.
- The host lives in `motion`, not in the kit.
- The rule for two active slides stays. No deck here shares a canvas across a live transition, but
  `carry` is the default transition, so the next one would meet it.
