# RFC 0014: A live canvas for custom WebGL scenes

Status: Ready, 2026-12-27. Revised after a devil's advocate review; what it changed is listed under
"Review changes". Nothing here has been started. It waits for Riley's go-ahead.

## TL;DR

The `agent-experience` deck is one WebGL room that stays up for a whole talk. Some of its code would
serve any scene that draws all the time, such as a 3D model, a particle field or a physics simulation:
it opens the graphics context, decides when to show a still, picks a resolution the machine can keep up
with, and falls back when the context is lost. The `building-for-agents` deck has its own version of
part of the same code.

This RFC moves the shared part, about 300 lines, into `@steamfield/decks/motion` as `createLiveCanvas`
and `useLiveCanvas`. It adds a live `shot`, and a skill that records the order of work that got the room
looking real. The room's look stays in the deck. The host pays for itself on the next deck of this kind,
so the first open question is whether there will be one.

## Terms

A still is the picture that stands in for a live scene: an image in the room, an SVG in the other deck.
A state is one slide at one click. The night drive is the animated sunset on the cover and the closing
slide of `building-for-agents`.

## Problem

The framework has one way to put custom WebGL on a slide: `Scene3D` in the kit, a three.js scene that
belongs to one slide and draws when that slide's timeline moves. A scene that runs all the time, stays
up between slides, or isn't three.js gets nothing. The guide tells authors of custom motion to "handle
three things" (`docs/guide/motion.md`), and a full-slide canvas has about a dozen.

The author of such a deck is usually a coding agent. It can write a good shader. What it gets wrong
shows up only on another machine: a laptop without a GPU, a window that opens behind another, a
projector plugged in halfway through.

## Evidence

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
scratch: a cover opened in a hidden window stayed on its still for good. The room had met and fixed the
same problem in its own host, and nothing carried that fix across.

The room's version took several rounds to get right. Of the deck's 17 commits on 2026-12-26, five fix
the host (`a6c0be81`, `558fa3f4`, `11e68b07`, `5760dbbd`, `c015cdd4`). Among what they fixed:

- A machine without a GPU never fell back, because frames longer than 1.5 s were ignored.
- A slow machine that went full screen stayed at the size the small window had settled on.
- Text went blurry after going full screen, and each change of size showed one black frame.
- No headline showed while the room opened.
- `settled()` resolved while the page was still dark, so a capture could be black.
- When the graphics card refused a texture format, the room was black with no fallback.

CI failed twice on the same subject, because its runners have no GPU.

The work also showed gaps in the tools. The agent that built the deck wrote 22 capture and timing
scripts and never ran `decks shot`, which always passes `?motion=instant`
(`packages/node/src/cli/commands/shot.ts`) and so can't show a live scene. `decks film` can, but took
12.7 s for one step of slide 19 against 4.4 s for a `shot`.

The first shader was tuned by eye, and Riley found its cut edges cartoonish. Rendering the same slide
in Blender's path tracer then gave a picture to match. The first reference took 12 minutes to set up,
and 25 minutes later the shader held on all 41 states. Next time the reference should come first.

## Options

A. Write the advice down and stop. Both decks work as they are. This is cheap, and it's the right answer
if no other deck like this is coming. Two decks in two months each wrote their own host, and the
second one had nothing to start from, so the third would do the same.

B. Use React Three Fiber. It has a `fallback` for browsers without WebGL and, in drei, a
`PerformanceMonitor` that raises or lowers the resolution. The room isn't a three.js scene, and the
night drive is about 600 lines of imperative three.js that would have to be rewritten. A `Canvas` also
belongs to one component, and `PlayView` mounts up to four slides, so a scene shared between slides
still needs an owner outside React. The docs we checked don't say what happens when a context is lost.

C. Publish the room as a component, `<ConcreteRoom>`. Every deck that used it would be the same deck.
Its shader has the panel size, tie holes and page size written into it, and an upgrade of the package
could change how a finished talk looks.

D. One canvas behind all the slides, as a deck-level layer. Nothing would move between slides. Layers
are rendered inside each slide today (`slide-host.tsx`), so this needs a new kind of layer in the
runtime, and the night drive sits inside a `StoryCover` with content above and below it.

E. A host in the framework, with everything drawn on it left in the deck. A fix to the host reaches
every deck, and a deck's look stays its own. This is the proposal.

`@pmndrs/detect-gpu` was considered for the slow-machine check. It looks a GPU up in a table of
benchmark results that it downloads. A talk may have no network, and the table can't say how long this
scene takes, so the host measures its own frames.

## Which decks it serves

The host knows nothing about walls, text or lighting. It hands the deck a canvas, calls `draw` with the
seconds the scene has been on screen, and handles the failures around it. The two scenes it is designed
from share no rendering code: one is a hand-written shader, the other is three.js with post-processing.

| Slide | What the host gives it | What the deck still does |
| --- | --- | --- |
| A 3D model or scene in three.js, turning or lit over time | Everything in the table under "What the host does" | The scene, its camera and its assets |
| A physics simulation, for example Rapier or matter.js | The same, and time that stops while the window is hidden, so bodies don't jump when it comes back | Steps the engine at a fixed rate from `draw`, and decides what Back does |
| Particles, fluids, shader backgrounds | The same, and lower resolution on a slow machine | The shader |
| A 3D figure that moves only on a click | Nothing it needs | Use `Scene3D` |
| Charts, SVG and DOM motion | Nothing | Use the motion templates |

Two limits matter for physics. The host lowers the resolution when frames are slow, which doesn't help a
simulation that is slow on the CPU; that one ends on its still. And a simulation can't be run backwards,
so a slide that steps through one has to restart it from a saved state on each click, or play a recorded
run. Neither is solved here, and no physics slide has been built on this design yet. Phase 2 builds one
to find out.

## Design

### 1. What the deck writes

A scene is created once, in a module, and slides ask for it:

```ts
// scene/live-room.ts
export const room = createLiveCanvas({
  name: "The live room",
  async open(canvas) {
    const [surfaces] = await Promise.all([loadSurfaces(), loadFaces()]);
    return createRoom(canvas, surfaces);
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
  /** Draws a frame, or returns false when there is nothing to draw yet.
   *  `seconds` counts only the time the scene has been on screen. */
  draw(seconds: number): boolean;
}
```

- `state` is `opening`, `live` or `still`. The deck keeps its still mounted while `opening`, hidden, so
  the picture has loaded by the time it's needed, and fades it in within `duration.slow`.
- `scene` is defined only on the slide that holds the canvas, from the moment `open` resolves. That is a
  little before `live`, because the room can't draw until its slide has told it what to show.
- `ref` marks where the canvas goes. The canvas is in the page before `open` is called, because the
  night drive reads its colours from the canvas's computed style.
- The scene applies the size itself. three.js keeps its own copy of it, and setting `canvas.width` from
  outside leaves its viewport wrong.
- `start(seen)` exists because both decks open with a sunrise and their stills show daylight. A scene
  that takes over from a still has to begin in daylight, with no move from whatever it drew last.

`createLiveCanvas` takes one option, `stillAfter`: how long the slide may stay dark before the still
comes up, 1.2 s unless set. The night drive needs 3 s, its limit today. Its cover plays a sunrise that
takes a minute, and a visitor whose three.js arrives after 1.2 s would otherwise never see it.

### 2. What the host does

```mermaid
stateDiagram-v2
  [*] --> opening: the active slide asks for it
  opening --> live: open() resolves, first frame drawn
  opening --> late: stillAfter passes first
  late --> live: open() resolves, still has faded in, first frame drawn
  opening --> failed: open() throws
  late --> failed: open() throws
  live --> failed: context lost, draw throws, or too slow
```

A slide sees `late` and `failed` as `still`.

| What happens | What the host does |
| --- | --- |
| The active slide uses the canvas, in play view, with live motion | Opens it once and keeps it until the page closes |
| `open` resolves before `stillAfter` | Cancels the timer, then calls `start(false)`, so the still can't appear after the scene was told it hadn't |
| The window is hidden while it opens | The timer stops until the window is visible |
| The view is the overview, presenter or print, or motion is instant | `still`. An open canvas stops drawing. Going live again calls `start(true)`. |
| A neighbour is mounted off screen | `opening`, or `still` once the canvas has failed, and never `scene` |
| Opening fails, a frame throws, or the context is lost | `still` until the page reloads. The canvas is taken out of the page, with one console warning that gives its name and the cause. |
| Frames are slow | Draws fewer pixels in steps of 0.75, down to 1280 × 720 in total. A step that doesn't help is undone. |
| Frames take over 125 ms at the smallest size | The same as a failure |
| The next slide uses the same canvas | Moves it there. The scene keeps running. |
| Two slides are active, during a live transition | The arriving slide has it and the leaving one shows its still. A deck that shares a canvas between slides sets `transition: "cut"`. |
| The next slide doesn't use it | Stops drawing and keeps the scene open |
| The scene's module is edited in dev | The hook is passed a new canvas and lets go of the old one, which stays in memory until a reload |

The canvas is never closed. The room works this way today. The night drive frees its context when its
slide is left, so moving it costs graphics memory for the rest of the talk. An earlier draft closed the
canvas after 30 seconds unused, and that rule caused most of the ordering problems the review found. We
measure the night drive's memory in phase 1 and add closing only if the number is a problem.

The size is that of the `ref` element, times `useSlideScale()`, times `devicePixelRatio`, up to 2560 ×
1440 pixels in total. It is compared every frame and applied just before drawing. The element can be
larger than the slide: the night drive's covers the whole window and can hang over its edges.

The host sets `data-deck-canvas` on the `ref` element to its state, so the CLI can tell a live picture
from a still. That is a new row in architecture section 3.

`settled()` waits while the canvas is `opening`, through `registerSettleProbe`. Drawing runs on
`gsap.ticker`, so `decks film` steps it like everything else.

The code goes in `packages/motion/src/live-canvas/`. It needs gsap, the slide hooks and the settle
probe, which `motion` already has. The room's deck doesn't import the kit, and the kit's index pulls in
the chart library. At about 300 lines this is over the 150 at which `AGENTS.md` says to stop and ask.
This RFC is that question.

### 3. What stays in the decks, for now

These parts of the room look reusable, and have one caller each:

- `moves.ts` (139 lines) plays one state into the next, turns round on Back, and hurries when a key is
  pressed mid-move.
- `measure.ts` (78 lines) reads laid-out text as lines a scene can draw, so slide text stays real text.
- `plates.mjs`, `render-plate.ts` and `plates.ts` (146 lines) render the still for each state. A
  browser test compares each slide's measured layout with the one its still was rendered from. It
  doesn't notice a shader change.

They move to the framework if a second scene needs them, which phase 2 finds out. `graphics.ts`, the
WebGL helpers, stays in the deck. three.js and smaller libraries already do that job.

`Scene3D` doesn't change. It draws only when its timeline moves, so a loop that draws every frame would
be a step back.

### 4. Checks

`decks shot --live` leaves out `?motion=instant`, waits for `settled()` and captures. When the slide has
a live canvas it prints the state, and exits 1 if that isn't `live`, because a still from the same
shader looks right in a picture. It waits for the slide's opening move, 1.8 s in the room and 5.5 s on
its first slide. A scene with motion of its own is caught wherever it is: the night drive's sunrise will
be just starting.

### 5. The skill

`plugins/decks/skills/deck-scenes/` covers a scene from the first mock to the last check:

1. Decide whether the slide needs a scene, using `deck-design`'s cover test.
2. Mock three or four slides and get the direction approved.
3. Render one of them in a path tracer, then match the shader to that picture. The skill carries a
   short Blender script to adapt. It needs Python 3.11 and downloads about 650 MB, so the skill says so
   and asks first.
4. Build on `createLiveCanvas`, with a still for every state. The skill names the files in
   `examples/agent-experience` worth copying.
5. Check with `shot --live`, `film --all` and `inspect`, at 16:9, 4:3 and a portrait phone's size, with
   the window hidden while it loads, with the context lost, and on the CPU. The skill carries the
   20-line script that times frames with the browser's frame limit off.

It also lists the shader mistakes this deck made: a division by zero that turned the whole screen black
at a few window widths, texture reads inside branches without `textureGrad`, `smoothstep` with its edges
reversed, too few steps along a low sun, and a tone curve that turned orange to yellow.

## Plan

### Phase 1: the live canvas

1. The host. Its logic is tested in jsdom with fake timers and a scene that records its calls, since the
   host never creates a context itself. What jsdom can't show is tested in a browser: the picture isn't
   stretched, no frame is black when the size changes, and the still has loaded before it's shown. Done
   when each row of the table has a test.
2. Both decks are ported on the branch, to test the interface before anything merges. Stop and rethink
   if either needs a second option, or if the host passes 400 lines.
3. The night drive merges with the host. The closing slide shares the cover's scene and has its own
   sunrise, so the scene gets a `restart` that slide calls on its first visit. Done when
   `e2e/building-for-agents.spec.ts` still passes, a machine without a GPU gets the still, both slides
   have been compared with today's by eye, and its graphics memory after leaving the cover is written
   down here.
4. The room merges after March 5. It already does everything in the table, so moving it before the talk
   would add risk and no benefit. Done when `live-room.ts` holds only the call above, `pacer.ts` is gone,
   its browser tests pass unchanged, and `film --all` from before and after differ by no more than two
   runs of the same build do, measured with `pixelmatch`. Slide 1's opening can't be filmed, so it's
   compared by eye.
5. `shot --live`. Done when it captures slide 19 of `agent-experience` live, and exits 1 with WebGL
   turned off.
6. A section in the guide, linked from "Custom motion", marked as new and likely to change. Done when
   an agent given only the guide builds a scene that survives a hidden window, a lost context and a
   machine without a GPU.

### Phase 2: the skill, tested by building a second scene

7. The skill. An agent in an empty folder, with the published package and the skill, builds a
   five-slide sample with a physics simulation in it, because that is the kind of scene the first two
   decks say least about. The motion skill was tested by building two decks from it
   (`7e408c85`, `0126f563`). Done when the sample passes the skill's checks, and we have a list of what
   the agent copied from the room and what it had to work out.
8. A decision on `moves.ts`, `measure.ts` and the stills, from that list. Anything both scenes use gets
   its own contract. Done when each is either promoted or recorded here as staying put.

## Scope

In: the host, two decks moved onto it, `shot --live`, one skill, one sample.

Out:

- `decks new --scene`, a starter copied from the room. The repo is public and the skill names the files.
  The room's scans alone would add about 870 KB to a 2.5 MB package.
- `decks perf`. A script answers the one question we have, which is Windows.
- Closing a canvas, and reopening one after a lost context. If that happens on a stage, the talk goes
  on with stills.
- WebGPU, a shader or lighting library, a scene editor, and video as a still.

## Risks

| Risk | What we do |
| --- | --- |
| The host fits these two decks and no third | Phase 2 builds a third. Until then the guide says the API may change, and it ships as a minor release. |
| Performance is known on one machine | Frame times so far are from an M3 Max: about 2.5 ms at 1080p. The timing script runs both decks on a Windows laptop with integrated graphics before the release that contains the host. |
| Something else changes the talk's deck before March 4 | Build today's deck to a static folder and keep it with the talk's files |
| Agents reach for WebGL on slides that don't need it | The skill's first step is the cover test, and `deck-motion` still points at the templates and `Scene3D` first |

## Verification

`rr rd-check`, and the WebGL specs on one core of the Linux host, as `AGENTS.md` asks. Then the decks are
opened from the live site with the window hidden for five seconds and pressed through forward and back.

## Open questions

1. Is another deck with a scene that draws all the time likely in the next few months? Riley's test
   (2026-12-27) is whether this helps with 3D and physics slides in general or only with the room. It is
   general, with the limits listed under "Which decks it serves". Recommended: build it.
2. Is there a Windows laptop with integrated graphics to test on? Recommended: hold the host's release
   for it, and nothing else.
3. Are `createLiveCanvas` and `useLiveCanvas` the right names? Recommended: yes. `Scene` and `Stage` are
   taken, and `LiveTerm` already uses "live" for something that runs on the slide and has a fallback
   elsewhere.

## Review changes

A devil's advocate review on 2026-12-27 checked the first draft against the code. It changed these:

- The night drive's bugs were to be fixed in place first. That is done, along with three smaller fixes
  the draft listed: contrast notes in `inspect`, the message for a missing package, and an audience
  review in `building-a-deck`. They are no longer part of this plan.
- The room merges after the talk. The draft moved it in January.
- The 30-second close is gone. It could dispose a scene another slide was waiting for, and could leave
  one open for good.
- `scene` reaches only the slide that holds the canvas. As drafted, hidden neighbours would have told
  the room to show their own state.
- The still's timer is cancelled when `open` resolves, and `start` is called each time the scene takes
  over from a still.
- `stillAfter` is an option, so the night drive keeps its sunrise on a slow connection.
- The still stays mounted while the canvas opens, and `draw` says whether it drew anything.
- The canvas is sized from its own element. The draft used the slide, which would have stretched the
  night drive on a portrait screen.
- The host lives in `motion`. The draft put it in the kit.
- `shot --live` reports the canvas's state.
- `decks perf` and the starter are out, and every "Done when" that could pass on a broken build was
  rewritten.

One suggestion wasn't taken: dropping the rule for two active slides. No deck here shares a canvas across
a live transition, but `carry` is the default transition, so the next one would meet it.
