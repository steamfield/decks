# Motion

Motion in a deck is driven by clicks. A slide has a click total; each key press moves one click forward or back; components decide what to show from the current click. Everything on this page is exported by `@steamfield/decks/motion`, and the components are available in slides without an import.

## Click steps

A slide with a click total of 3 has four states: click 0 (as it first appears), then 1, 2 and 3. The right arrow goes to the next click and, after the last one, to the next slide. The left arrow reverses that and enters the previous slide at its last click.

The click is in the URL (`#/5?clicks=2`), so a reload or a shared link lands on the same state.

### How the total is counted

When a slide's frontmatter has no `clicks`, the total is read from the MDX source at build time. It is the largest of these contributions, or 0:

| Written in the slide | Contributes |
| --- | --- |
| `Step`, `Stagger`, `Highlight`, `Draw`, `Mark` with `at` and optional `until` | `until` if present, else `at` |
| `TextReveal`, `CountUp` with `at` | `at` |
| `Steps` with `from` and `k` children (JSX elements, or one list with `k` items) | `from + k - 1` |
| A fenced code block with `k` highlight steps and `at=<n>` | `at + k - 1` (see [code-blocks.md](code-blocks.md)) |
| A magic-move fence | `at` plus each version's highlight steps (at least 1 each), minus 1 (see [code-blocks.md](code-blocks.md)) |
| `Camera` or `RouteMarker` with a literal `stops` array, `ShapeMorph` with a literal `paths` array | `at + length - 2` |
| `ChartSteps` from the kit with a literal `specs` array | `at + specs.length - 2` (see [kit.md](kit.md#chartsteps)) |
| `MotionTemplate` from the kit with a literal `template` | `at` (default 0) plus the template's clicks, minus 1 (see [motion-templates.md](motion-templates.md#clicks)) |

So this slide has two clicks with no `clicks:` line:

```mdx demo="guide-demos/counted-clicks" lines="|1|2"
<Step at={1}>First</Step>
<Step at={2}>Second</Step>
```

The count is static. It reads the source and never runs it, which sets these rules:

- `at`, `until` and `from` must be literal whole numbers: `at={2}`. An expression, a string or a negative number is an error.
- `until` must be greater than `at`.
- On `Camera`, `ShapeMorph` and `RouteMarker`, `at` is at least 1, because arrival shows their first stop.
- No spread attributes on a counted element (`<Step {...props}>`).
- No counted element inside a JavaScript expression (`{show && <Step at={1} />}`, a `.map()`).
- Children of `Steps` must be JSX elements or a single markdown list.
- A motion component counts under another name when a file in `components/` re-exports it from `@steamfield/decks/motion` (`export { Step as Reveal } from "@steamfield/decks/motion"`), or when the slide imports it from there. The kit's `ChartSteps` and `MotionTemplate` count the same way when a `components/` file re-exports them from `@steamfield/decks/kit` (`export { ChartSteps } from "@steamfield/decks/kit"`), or when the slide imports them from there.
- A deck component that only shares a name with a motion component (`components/Step.tsx`) is not counted.

Steps inside a deck component are not seen, and neither is a component that paces itself from `useSlide().clicks` or `useTimeline`. Such a slide sets the total itself:

```mdx
---
title: useTimeline
clicks: 3
---

<TimelineScene />
```

When `clicks:` is present it wins, and none of the rules above raise an error.

## Step components

Every step component takes `at`, the click at which it appears, except `Steps`, which takes `from`, the click of its first child. The ones that can leave take `until`, the click at which they go.

A step is always rendered, so it keeps its place in the layout while hidden. A hidden step is `aria-hidden` and `inert`. Going back a click plays the same transition in reverse.

Going back is quicker than going forward: a step that took 0.6 s to arrive is gone in 0.3 s or less. Pressing again mid-move continues from the visible position.

Presets, used by `enter` and `exit`. Both default to `fade`; for a line of type the audience should watch arrive, `enter="mask"` keeps it at full colour:

| Preset | Start pose |
| --- | --- |
| `fade` | Transparent. |
| `rise` | Transparent, 52px below. |
| `drop` | Transparent, 24px above. |
| `scale` | Transparent, scaled to 0.92. |
| `blur` | Transparent, blurred 12px. |
| `wipe` | Clipped from the right. |
| `mask` | Below its own line, behind an edge that stays still. It rises into view with no fade; as `exit` it leaves through the top. |

On the docs site, pick a preset to see one line arrive with it:

```mdx demo="guide-options/enter-fade" option="enter: fade"
<Step at={1} enter="fade">
  <p className="od-title">Open on Sundays.</p>
</Step>
```

```mdx demo="guide-options/enter-rise" option="enter: rise"
<Step at={1} enter="rise">
  <p className="od-title">Open on Sundays.</p>
</Step>
```

```mdx demo="guide-options/enter-drop" option="enter: drop"
<Step at={1} enter="drop">
  <p className="od-title">Open on Sundays.</p>
</Step>
```

```mdx demo="guide-options/enter-scale" option="enter: scale"
<Step at={1} enter="scale">
  <p className="od-title">Open on Sundays.</p>
</Step>
```

```mdx demo="guide-options/enter-blur" option="enter: blur"
<Step at={1} enter="blur">
  <p className="od-title">Open on Sundays.</p>
</Step>
```

```mdx demo="guide-options/enter-wipe" option="enter: wipe"
<Step at={1} enter="wipe">
  <p className="od-title">Open on Sundays.</p>
</Step>
```

```mdx demo="guide-options/enter-mask" option="enter: mask"
<Step at={1} enter="mask">
  <p className="od-title">Open on Sundays.</p>
</Step>
```

Two lines with `mask` in one grid cell swap like a departure board: `until` on the first, the same click as `at` on the second. `examples/motion/slides/92-masked-type.mdx` does it.

`enter` and `exit` also take any name of your own. The name lands on the element as `data-step-enter` or `data-step-exit`, and your CSS gives it a hidden pose. The step already transitions `opacity`, `transform`, `filter` and `clip-path` on the deck's curves, so one rule is a working preset:

```mdx
<Step at={1} enter="swing"><Card /></Step>
```

```css
[data-step-state="before"][data-step-enter="swing"],
[data-step-state="gone"][data-step-exit="swing"] {
  opacity: 0;
  transform: translateX(-80px) rotate(-6deg);
}
```

For motion the wrapper cannot do, keep the wrapper visible and still, and move its children yourself. The `bloom` flowers in `examples/motion` unfold petal by petal this way (`slides/76-bloom.mdx`, with its rules in `styles/index.css`).

On the docs site each example below plays live above its code; the slides are in
`examples/guide-demos/slides/`.

### `Step`

Shows its children from click `at`, and hides them again from `until` if given.

```mdx demo="guide-demos/step" lines="|1-3|4-6"
<Step at={1} until={2} enter="rise" exit="rise">
  <p className="od-lede">Waiting on the district's privacy review.</p>
</Step>
<Step at={2} enter="rise">
  <p className="od-lede">The review cleared this week.</p>
</Step>
```

Props: `at`, `until`, `enter`, `exit`, `as` (`"div"` by default; also `"span"`, `"li"`, `"p"`, `"g"` for use inside an SVG), `className`.

### `Steps`

One click per child, starting at `from`. A markdown list as its only child reveals one item per click.

```mdx demo="guide-demos/steps" lines="|3|4|5|6"
<Steps from={1} enter="rise" className="od-bullets">

1. Interview the teachers who plan lessons.
2. Build the planner they sketched.
3. Pilot it in two schools.
4. Roll it out to the district.

</Steps>
```

Props: `from`, `enter`, `as` (`"div"` by default; `"ul"` or `"ol"` wraps each child in an `li`), `className`.

### `Stagger`

One click for the whole group. The children enter one after another, 60ms apart, closer together in a long group so the last one starts within 0.9 s.

```mdx demo="guide-demos/stagger"
<Stagger at={1} enter="rise" as="ul" className="od-bullets">
  <span>Support, for moving old tickets.</span>
  <span>Sales, for loading trial accounts.</span>
  <span>Onboarding, for whole-school rosters.</span>
</Stagger>
```

Props: `at`, `until`, `enter`, `exit`, `as` (`"div"`, `"ul"`, `"ol"`), `className`.

### `TextReveal`

Reveals text word by word or character by character on one click. Its child must be a plain string. Screen readers get the whole text at once.

```mdx demo="guide-demos/text-reveal"
<TextReveal at={1} by="word" enter="rise">The library now opens on Sundays.</TextReveal>

<TextReveal at={1} by="char" enter="blur">Ten to six.</TextReveal>
```

Props: `at`, `by` (`"word"` by default, or `"char"`), `enter`.

### `Highlight`

Sweeps a marker stroke behind inline text from click `at`. The text itself is always visible.

```mdx demo="guide-demos/highlight" lines="|1|2"
Reading scores rose in <Highlight at={1} until={2}>every grade</Highlight>, and fastest
in <Highlight at={2}>third grade</Highlight>.
```

Props: `at`, `until`. Set the color with the `--deck-highlight` CSS variable; the default is a translucent version of the text color.

### `CountUp`

Shows `from` before click `at` and counts to `to` on it. Going back counts down again in 0.3 s (with `motion: "classic"`, at once).

```mdx demo="guide-demos/count-up"
<CountUp at={1} from={0} to={8849} />
```

Props: `at`, `from` (default 0), `to`, `format` (a function from the number to a string; the default rounds and adds thousands separators).

### `Draw`

Draws the strokes of its SVG shape children on click `at`. It renders a `<g>`, so it goes inside an `<svg>`. Direct children that are `path`, `line`, `polyline`, `polygon`, `circle`, `ellipse` or `rect` are drawn; give them a stroke (an attribute, as here, or CSS).

```mdx demo="guide-demos/draw" lines="|3-5|6-8"
<svg viewBox="0 0 1400 500" width="1400" height="500" role="img" aria-label="The planned route over the ridge, then the valley road the crew took">
  <g fill="none" strokeWidth="10" strokeLinecap="round">
    <Draw at={1} until={2}>
      <path d="M 80 400 C 340 400 220 150 520 260 S 890 450 1320 60" stroke="var(--od-text-muted)" />
    </Draw>
    <Draw at={2}>
      <path d="M 80 400 C 300 330 520 330 760 300 S 1100 180 1320 60" stroke="var(--od-cyan)" />
    </Draw>
  </g>
</svg>
```

Props: `at`, `until`.

### `Mark`

Draws a hand-drawn mark around inline text on click `at`, and removes it at `until`. The text is always visible and readable; only the mark comes and goes. Going back un-draws it.

```mdx demo="guide-demos/mark"
The fix was <Mark kind="circle" at={1}>one line</Mark> and <Mark at={2}>nobody</Mark> had read it.
```

Props: `at`, `until`, `kind` and `color`.

| `kind` | Draws |
| --- | --- |
| `underline` (default) | A line under the text. |
| `circle` | An ellipse around it. |
| `box` | A rectangle around it. |
| `strike` | A line through its middle. |
| `cross` | Two diagonals across it. |
| `bracket` | A bracket either side. |

On the docs site, pick a kind to see it drawn:

```mdx demo="guide-options/mark-underline" option="kind: underline"
The fix was <Mark kind="underline" at={1}>one line</Mark>, and nobody had read it.
```

```mdx demo="guide-options/mark-circle" option="kind: circle"
The fix was <Mark kind="circle" at={1}>one line</Mark>, and nobody had read it.
```

```mdx demo="guide-options/mark-box" option="kind: box"
The fix was <Mark kind="box" at={1}>one line</Mark>, and nobody had read it.
```

```mdx demo="guide-options/mark-strike" option="kind: strike"
The fix was <Mark kind="strike" at={1}>one line</Mark>, and nobody had read it.
```

```mdx demo="guide-options/mark-cross" option="kind: cross"
The fix was <Mark kind="cross" at={1}>one line</Mark>, and nobody had read it.
```

```mdx demo="guide-options/mark-bracket" option="kind: bracket"
The fix was <Mark kind="bracket" at={1}>one line</Mark>, and nobody had read it.
```

`color` takes any CSS colour, including a theme token (`color="var(--accent)"`); the default is the text colour. Set the stroke width with the `--deck-mark-width` CSS variable (default `3px`). The strokes come from [Rough.js](https://roughjs.com) with a fixed seed, so the same mark looks the same on every load and in every view. A mark over text that wraps onto two lines surrounds the whole box, and an `underline` sits under the last line only, so keep marked phrases short.

`Mark` is the counterpart of Slidev's `v-mark`.

## Hooks

### `useStepState(at, until?)`

Returns the state of a step on the current slide: `"before"`, `"current"`, `"after"` or `"gone"`. Use it to build a step component of your own.

```tsx
import { useStepState } from "@steamfield/decks/motion";

export function Callout({ at }: { at: number }) {
  const state = useStepState(at);
  return <aside className={state === "before" ? "callout is-waiting" : "callout"}>Look here</aside>;
}
```

A component like this is not counted, so its slide sets `clicks:`.

### `useTween(initial)`

Returns a stable object of numbers that gsap can tween. The component re-renders as the values change, so you read them in JSX like any other value.

```tsx
const value = useTween({ radius: 48 });
// ...
<circle cx="750" cy="260" r={value.radius} />
```

Only the fields present in `initial` cause a render. Use it with `useTimeline`, or with `gsap.to(value, { ... })` in an effect.

### `useTimeline(build, deps?)`

Builds a paused gsap timeline with one label per click and keeps it positioned at the slide's click. `examples/motion/components/TimelineScene.tsx`:

```tsx
import { duration, useTimeline, useTween } from "@steamfield/decks/motion";

export function TimelineScene() {
  const value = useTween({ x: 0, turn: 0, color: 0 });
  useTimeline(
    (tl, beat) => {
      beat(0);
      tl.to(value, { x: 320, duration: duration.slow });
      beat(1);
      tl.to(value, { x: 640, color: 1, duration: duration.slow });
      beat(2);
      tl.to(value, { x: 960, turn: 90, color: 2, duration: duration.slow });
      beat(3);
    },
    [value],
  );
  // render from value.x, value.turn, value.color
}
```

`beat(n)` marks where click `n` rests. The tweens between `beat(1)` and `beat(2)` play on the second click.

- Call `beat(0)` first, before adding any tween, then `beat(1)`, `beat(2)` in order. Anything else throws, naming the label.
- Two beats need time between them. A zero-duration tween alone between `beat(1)` and `beat(2)` puts both at the same moment, so it throws; give the tween a duration.
- A click past the last beat stays on the last beat.
- One click forward on the active slide plays to the label. One click back plays the same motion in reverse in at most 0.3 s.
- A second press mid-tween continues from the visible position at the speed it was moving, forward or back.
- Back is always the forward motion in reverse. A way back of its own (a weight that falls forward and is lifted going back) needs gsap in your own effect, as in [Your own motion](#your-own-motion).
- Everything else seeks with no animation: the first positioning, a jump of more than one click, an inactive slide, a context other than `slide`, and instant motion.
- The timeline is rebuilt when `deps` change. A rebuilt timeline of `.to()` tweens starts from whatever the last one left, so a timeline whose `deps` change uses `fromTo`. The new timeline is placed at the current click with no animation, so a click that also changes a dep cuts to its pose instead of playing.
- The slide must set `clicks:` to the number of the last beat.
- It returns a ref to the gsap timeline, for anything the click position does not cover: `timeline.current?.time()`, a callback, a nested timeline. The ref is `null` before the first build and after unmount.

### `shouldTweenStep(previous, click, active, context)`

True when a change of click should play: one click away from the last one, on the active slide, in the `slide` context, with live motion. Anything else (a jump, a reload, the overview) should show the pose at once. Use it in an effect of your own that starts a tween per click:

```tsx
const { clicks, isActive, renderContext } = useSlide();
const previous = useRef(-1);
useLayoutEffect(() => {
  const from = previous.current;
  previous.current = clicks;
  const angle = 30 * clicks;
  if (!shouldTweenStep(from, clicks, isActive, renderContext)) {
    gsap.set(wheel.current, { rotation: angle });
    return;
  }
  const back = clicks < from;
  const tween = gsap.to(wheel.current, { rotation: angle, duration: back ? duration.base : duration.slow });
  return () => {
    tween.kill();
  };
}, [clicks, isActive, renderContext]);
```

### `useMotionMode()`

Returns `"live"` or `"instant"` and renders the component again when it changes. Use it in a component that runs its own loop (a canvas, `requestAnimationFrame`, a video). `motionMode()` reads the same thing once, for an effect or a handler. See [Motion mode](#motion-mode).

### `afterTransition(run)`

Calls `run` when the slide change in progress lets entrances start, or at once when there is none. Under `carry` that is while the last type is still landing; under the other transitions it is when they finish. It returns a function that cancels the wait. An entrance that would be lost under a moving slide starts here:

```tsx
useLayoutEffect(() => {
  if (!isActive || renderContext !== "slide") return;
  if (arrivedByBack()) return showEnd(el.current);
  return afterTransition(() => play(el.current));
}, [isActive, renderContext]);
```

`arrivedByBack()` is true while `carry` or a transition of your own brings a slide back. Its entrance is over, so show the end state. Read it in a layout effect, as above.

## Motion tokens

Use the tokens instead of raw durations and curves, in JavaScript and in CSS. They are the same values.

| JavaScript | CSS variable | Value |
| --- | --- | --- |
| `duration.quick` | `--deck-dur-quick` | 0.14 s / 140ms |
| `duration.base` | `--deck-dur-base` | 0.3 s / 300ms |
| `duration.slow` | `--deck-dur-slow` | 0.6 s / 600ms |
| `duration.long` | `--deck-dur-long` | 0.9 s / 900ms |
| `stagger` | `--deck-stagger` | 0.06 s / 60ms |
| `ease.soft` | `--deck-ease-soft` | a spring that passes its mark by 1.5% and settles |
| `ease.land` | `--deck-ease-land` | a spring that stops on its mark |
| `ease.heavy` | `--deck-ease-heavy` | a slower pickup, for something large |
| `ease.enter` | `--deck-ease-enter` | `cubic-bezier(0.16, 1, 0.3, 1)` |
| `ease.exit` | `--deck-ease-exit` | `cubic-bezier(0.7, 0, 0.84, 0)` |
| `ease.settle` | `--deck-ease-settle` | `cubic-bezier(0.32, 0.72, 0, 1)` |
| `ease.draw` | `--deck-ease-draw` | `cubic-bezier(0.65, 0, 0.35, 1)` |

The JavaScript `ease` values are gsap ease names, and `ease.settle` is gsap's default ease.

Start with the first three. They gather speed from rest the way an object does, where the bezier curves below them leave at full speed. Use `soft` for things that move, `land` for anything that shows a value (it never passes the number), and `heavy` for a panel or a picture that fills much of the slide, usually with `duration.long`. The step components use all three.

`spring({ bounce, duration })` makes a curve of your own that works in gsap, CSS and Web Animations alike. `bounce` runs from 0 (stops on its mark) up to but not including 1.

<!-- demo: motion-curve -->

```tsx
import { gsap, spring } from "@steamfield/decks/motion";

const drop = spring({ bounce: 0.5, duration: 0.8 });
gsap.to(ball, { y: 0, ease: drop.ease, duration: drop.duration });
card.animate({ transform: ["scale(0.8)", "none"] }, { duration: drop.duration * 1000, easing: drop.css });
```

A deck that prefers how steps moved in 1.4 sets `motion: "classic"` in `deck.config.ts`. The three spring curves then become the 1.4 ones, and the step components go back to their old timing.

Four more curves have a harder attack and are named by the role a tween plays. The templates used
them before 1.5 and now move on `land`, `heavy` and `draw`. They exist only in JavaScript,
because three of them are multi-segment curves CSS cannot express.

| JavaScript | Use it for |
| --- | --- |
| `ease.snap` | Type arriving: a fast attack, then a long soft settle. Use `land` for a value |
| `ease.punch` | An accent that encodes nothing (a plate, a marker, a rule, a label's scale): it runs past its mark once, about 13%, then settles back |
| `ease.leave` | Something leaving: a small gather, then away |
| `ease.slam` | A plate or band crossing the canvas, at even speed through the middle |

The same plate crosses the same track on each curve, one click each, then a word rises through
its mask on `rise` (`examples/guide-demos/components/RoleCurves.tsx`):

```mdx demo="guide-demos/role-curves"
---
clicks: 5
---

<RoleCurves />
```

The curves and tweens in that component:

```tsx
const CURVES = [
  { token: "ease.snap", role: "Type arrives", ease: ease.snap },
  { token: "ease.punch", role: "An accent lands", ease: ease.punch },
  { token: "ease.leave", role: "Something leaves", ease: ease.leave },
  { token: "ease.slam", role: "A band crosses", ease: ease.slam },
];

// one plate per curve, one click each
tl.fromTo(
  plates.current[index] ?? null,
  { x: 0 },
  { x: TRACK - PLATE, duration: duration.slow, ease: curve.ease },
);

// the word on the rise tokens
tl.fromTo(
  word.current,
  { yPercent: rise.clear, skewY: rise.lean },
  { yPercent: 0, skewY: 0, duration: duration.slow, ease: ease.snap },
);
```

Never put `ease.punch`, or `soft`, on a value. An overshooting bar shows a number it does not have while
the axis is on screen.

`rise` holds the two constants masked type uses: `rise.clear` (135, how far a word travels to
clear its mask, as a percentage of its own height) and `rise.lean` (5, the degrees it arrives
leaning before it settles upright).

A deck that wants another feel in the templates re-creates their curves in its `setup.ts`; every
template then moves on them:

```ts
import { CustomEase, ease } from "@steamfield/decks/motion";

CustomEase.create(ease.land, "0.16,1,0.3,1");
CustomEase.create(ease.heavy, "0.32,0.72,0,1");
CustomEase.create(ease.draw, "0.65,0,0.35,1");
```

```tsx
import { duration, ease, gsap } from "@steamfield/decks/motion";

gsap.to(target, { opacity: 1, duration: duration.base, ease: ease.enter });
```

```css
.panel {
  transition: opacity var(--deck-dur-base) var(--deck-ease-settle);
}
```

Import `gsap` from `@steamfield/decks/motion` (or from the kit, which re-exports it), not from the `gsap` package, so a deck has one instance with the eases registered. When motion is instant the CSS durations and the stagger are `0ms`, so a CSS transition written on the tokens needs no special case.

## Slide transitions

Set a deck's default transition in `deck.config.ts` and override it per slide in frontmatter.

```ts
export default defineDeck({ title: "Motion gallery", transition: "fade" });
```

```mdx
---
title: Transition / push
transition: push
---
```

A slide's `transition` applies to the boundary between it and the next slide, in both directions. Going from slide 4 to 5, or back from 5 to 4, uses slide 4's `transition`, then the deck's, then `carry`. A jump of more than one slide uses the deck's, then `carry`.

| Name | What happens |
| --- | --- |
| `carry` | The default. The slide's own content moves: headlines leave and arrive word by word, bullets follow in reading order, a chart starts drawing while the last lines land, and an object named with [`Morph`](#morph) travels to its new place. 1.1 s forward, 0.3 s back. |
| `fade` | Cross-fade over `--deck-dur-base`. |
| `push` | The old slide slides out and the new one in, horizontally, over `--deck-dur-slow`. The direction follows the navigation. |
| `zoom` | The old slide scales up and fades while the new one scales in, reversed going back, over `--deck-dur-slow`. |
| `rise` | Pushes both slides up, or down when going backward, over `--deck-dur-slow`. |
| `cover` | The new slide enters over the stationary old slide from the right, or from the left when going backward, over `--deck-dur-slow`. |
| `reveal` | The old slide exits left over the stationary new slide, or right when going backward, over `--deck-dur-slow`. |
| `wipe` | Unclips the new slide from left to right, or right to left when going backward, over `--deck-dur-slow`. |
| `iris` | Opens a circle from the centre of the new slide to its corners over `--deck-dur-slow`. |
| `blur` | Cross-fades as the old slide blurs and the new slide sharpens over `--deck-dur-base`. |
| `flip` | Turns the old slide edge-on, then the new slide face-on, over `--deck-dur-slow`; the rotation reverses going backward. |
| `cube` | Turns the slides around a shared vertical edge over `--deck-dur-slow`; the turn reverses going backward. |
| `cut` | No transition. |
| `story` | Provided by the kit's stylesheet. See [kit.md](kit.md). |

On the docs site, pick a name to play it across a pair of slides. The first slide of the pair
carries the `transition`.

```mdx demo="guide-demos/carry-from..carry" option="transition: carry"
---
transition: carry
---
```

```mdx demo="guide-demos/fade-from..fade" option="transition: fade"
---
transition: fade
---
```

```mdx demo="guide-demos/push-from..push" option="transition: push"
---
transition: push
---
```

```mdx demo="guide-demos/zoom-from..zoom" option="transition: zoom"
---
transition: zoom
---
```

```mdx demo="guide-demos/rise-from..rise" option="transition: rise"
---
transition: rise
---
```

```mdx demo="guide-demos/cover-from..cover" option="transition: cover"
---
transition: cover
---
```

```mdx demo="guide-demos/reveal-from..reveal" option="transition: reveal"
---
transition: reveal
---
```

```mdx demo="guide-demos/wipe-from..wipe" option="transition: wipe"
---
transition: wipe
---
```

```mdx demo="guide-demos/iris-from..iris" option="transition: iris"
---
transition: iris
---
```

```mdx demo="guide-demos/blur-from..blur" option="transition: blur"
---
transition: blur
---
```

```mdx demo="guide-demos/flip-from..flip" option="transition: flip"
---
transition: flip
---
```

```mdx demo="guide-demos/cube-from..cube" option="transition: cube"
---
transition: cube
---
```

```mdx demo="guide-demos/cut-from..cut" option="transition: cut"
---
transition: cut
---
```

A change is applied with no animation when motion is instant, the window is hidden, or the view is not the play view. When the next slide's code has not loaded yet, the current slide stays up until it has.

`carry` moves the real elements, so a video keeps playing and a canvas keeps drawing on the slide being left. Press Back halfway and it goes back the way it came; press Right again and it hurries to the slide you asked for. The other names use the browser's View Transitions API, which animates a picture of each slide; a second press skips to the end, and a browser without it cuts. Going back through any of them takes at most `--deck-dur-base` (0.3 s), and so does a `morphSteps` click. With `motion: "classic"` the default is `fade` and Back takes as long as forward.

Slides built from the [layout components](slides.md), headings, paragraphs and lists give `carry` the most to work with: each is a piece it can move. Anything else at the top level of a slide, such as a chart, a card or a `div` around several things, moves as one piece.

### Write a transition in JavaScript

`defineTransition` registers a slide change under a name, with any animation engine. `carry` is made this way and has no access a deck does not have. Call it in `setup.ts`:

```ts
import { defineTransition, duration, ease, gsap } from "@steamfield/decks/motion";

defineTransition("harbor", ({ from, to, direction, restore }) => {
  const back = direction === "backward";
  const seconds = back ? duration.base : duration.slow;
  for (const scene of [from, to]) restore(scene.root, ["transform", "translate", "rotate", "scale"]);
  const tl = gsap.timeline({ paused: true, defaults: { duration: seconds, ease: ease.heavy } });
  tl.fromTo(from.root, { xPercent: 0 }, { xPercent: back ? 100 : -100 }, 0);
  tl.fromTo(to.root, { xPercent: back ? -100 : 100 }, { xPercent: 0 }, 0);
  return {
    durationMs: seconds * 1000,
    seek: (ms) => tl.time(ms / 1000),
    dispose: () => tl.revert(),
  };
});
```

Then use the name in `transition`. In a file of its own, the types are `SlideChange` (what the function receives), `Track` (what it returns), `Scene` and `Piece`. The function runs once per change with both slides in the page, and returns a track:

| Field | Meaning |
| --- | --- |
| `durationMs` | How long the change takes. More than 5 s is cut off. |
| `seek(ms)` | Show the change at this time. The deck calls it every frame. Time counts up from 0 on a Back press too, so a change that should run in reverse reads `direction`; it counts down only when the viewer turns round partway. Build animations paused and set their time here; do not start them. |
| `dispose()` | Undo what the change made: revert tweens, remove elements. Use gsap's `revert()`: after `kill()` gsap still remembers the last transform it wrote, and the next change of the same slide starts from it. |
| `entranceAtMs` | Optional. When the new slide's own entrance and charts may start. Without it they wait for the end. |

It receives:

| Field | Meaning |
| --- | --- |
| `from`, `to` | The two slides: `root` (the slide's element), `ground` (its background, on a layer behind both slides) and `pieces`. |
| `pieces` | What the slide is made of, in reading order. Each has its element `el`, a `role` (`"heading"`, `"text"`, `"item"` or `"figure"`) and its `box` in canvas pixels, measured before anything moved. Steps not revealed yet are left out. |
| `shared` | A map from `Morph` name to its `from` and `to` pieces, for the names on both slides. These are not in `pieces`. |
| `direction`, `budgetMs` | `"forward"` with 1500 or `"backward"` with 300: the longest the change should take. |
| `restore(el, properties)` | Call it before writing inline styles. The deck puts those properties back when the change is over. Names may be written as in CSS or as in gsap (`z-index`, `zIndex`). |

An object on both slides is two elements, one per slide. Hide the old one and bring the new one in from the old one's box. In this change the slides themselves stay put, so the boxes are the whole distance, while everything else fades over:

```ts
defineTransition("handover", ({ from, to, shared, direction, restore }) => {
  const seconds = direction === "backward" ? duration.base : duration.slow;
  const tl = gsap.timeline({ paused: true, defaults: { duration: seconds, ease: ease.heavy } });
  for (const { el } of from.pieces) {
    restore(el, ["opacity"]);
    tl.fromTo(el, { opacity: 1 }, { opacity: 0, duration: seconds / 3 }, 0);
  }
  for (const { el } of to.pieces) {
    restore(el, ["opacity"]);
    tl.fromTo(el, { opacity: 0 }, { opacity: 1, duration: seconds / 2 }, seconds / 2);
  }
  for (const { from: old, to: next } of shared.values()) {
    restore(old.el, ["visibility"]);
    restore(next.el, ["transform", "translate", "rotate", "scale", "transform-origin", "z-index"]);
    gsap.set(old.el, { visibility: "hidden" });
    tl.fromTo(
      next.el,
      {
        x: old.box.x - next.box.x,
        y: old.box.y - next.box.y,
        scaleX: old.box.width / next.box.width,
        scaleY: old.box.height / next.box.height,
        transformOrigin: "0 0",
        zIndex: 1,
      },
      { x: 0, y: 0, scaleX: 1, scaleY: 1 },
      0,
    );
  }
  return {
    durationMs: seconds * 1000,
    seek: (ms) => tl.time(ms / 1000),
    dispose: () => tl.revert(),
  };
});
```

Prefer `el.animate()` over inline styles on an element that its own component also animates: a paused Web Animation, moved by its `currentTime`, leaves the component's styles alone. That includes a slide left in the middle of a beat: its own tweens keep writing until they land. The later slide in the deck is painted over the earlier one, in both directions, so artwork that fills it hides the other; to keep something of the earlier slide in sight, clone it into the later one and remove the clone in `dispose`. If the function or its track throws, the error is reported and the new slide shows at once.

An object that crosses from one slide to the other while both slides move, such as a line that runs through a pan, is still two elements, each inside a slide that is itself moving. Work out one position on the canvas for each moment, then subtract from each copy the offset of the slide it sits in, so the two copies meet at the seam. Measure everything before returning the track: inside `seek`, the boxes have already moved. At 0 and at `durationMs` each copy has to be where its slide rests it. `examples/how-a-key-press-moves/setup.ts` in the repository carries one light through a whole talk this way.

### Write a transition in CSS

Pick a name, use it in `transition`, and style the root snapshots. While a transition runs, `<html>` has `data-deck-transition="<name>"` and `data-deck-nav="forward"` or `"backward"`.

```css
html[data-deck-transition="lift"]::view-transition-old(root) {
  animation: lift-out var(--deck-dur-slow) var(--deck-ease-settle) both;
}
html[data-deck-transition="lift"]::view-transition-new(root) {
  animation: lift-in var(--deck-dur-slow) var(--deck-ease-settle) both;
}
```

A name with no CSS gets the browser's default cross-fade.

A deck's `layers/above.tsx` holds still while slides transition under it. See [config.md](config.md).

Most talks use one transition throughout and save a second for one moment (an `iris` into the reveal, a `cube` between two halves of the talk). `decks film <deck> <slide> 0` shows what a transition looks like as a contact sheet.

## `Camera`

`Camera` frames one region of a large picture per click, like a camera panning and zooming across a diagram or a map. Give its container a width and a height. Each stop is the centre of the frame in the children's own CSS pixels, from their top-left corner, and a zoom (1 keeps their natural size).

```mdx demo="guide-demos/camera"
<div style={{ width: 1200, height: 600 }}>
  <Camera at={1} stops={[{ x: 600, y: 300, zoom: 1 }, { x: 260, y: 450, zoom: 2 }, { x: 940, y: 250, zoom: 2.5 }]}>
    <RouteMap />
  </Camera>
</div>
```

A stop can name what to look at instead: `{ target: ".docklands" }` frames the first element inside the camera that matches the selector, filling 70% of the frame and never past 4 times its size. Add `zoom` to choose the size yourself. It is measured in the picture's own pixels, and again when the frame or the element changes size, an image inside the camera loads, or another element takes its place. If the element goes away, the camera holds its last shot. `examples/motion/slides/94-camera-stops.mdx` tours a rail map this way.

The camera moves the way an operator would: a far stop pulls back, travels and pushes in, a near one glides across. The move takes 0.6 s to 1.2 s, longer for a longer trip.

Stop 0 shows before click `at`, stop 1 arrives on click `at`, and stop `i` on click `at + i - 1`; the last stop holds. One click forward or back moves the camera from where it is now to the new stop; a jump, instant motion and every other view show the stop for the click directly. A literal `stops` array is counted (`at + stops.length - 2`); for an array from data or a spread, set `clicks` in the frontmatter. Props: `stops`, `at`, `children`.

## `ShapeMorph`

`ShapeMorph` is one SVG `<path>` that morphs from one outline to the next per click, so the audience follows the same shape as it changes. Put it inside an `<svg>` and set the fill or stroke there.

```mdx demo="guide-demos/shape-morph"
<svg viewBox="0 0 100 100" width="480" height="480" fill="var(--od-cyan)" role="img" aria-label="The play button becomes a stop button">
  <ShapeMorph at={1} paths={["M30 15L85 50L30 85Z", "M20 20H80V80H20Z"]} />
</svg>
```

It indexes and counts like `Camera`. An outline that is empty or only moves the pen appears at once instead of morphing. Props: `paths`, `at`.

## `RouteMarker`

`RouteMarker` draws a line up to a point and carries something at its tip: a ferry on its crossing, a parcel between depots, a value along a curve. It goes inside an `<svg>`; the line takes its stroke from there, and the children are drawn at `0,0`.

```mdx
<svg viewBox="0 0 500 300" stroke="var(--od-cyan)" strokeWidth="6" role="img" aria-label="The ferry crosses in two legs">
  <RouteMarker d="M10 50Q120 270 460 120" at={1} stops={[0, 0.4, 1]}>
    <circle r="12" />
  </RouteMarker>
</svg>
```

`stops` are fractions of the line's length, from 0 to 1. They index and count like `Camera`: the first shows before click `at`, the next arrives on click `at`. Props: `d`, `at`, `stops`, `children`. For more than one marker on a line, or something that turns with it, `examples/motion/components/PathFollow.tsx` does the same with gsap's `DrawSVGPlugin` and `MotionPathPlugin`.

## Your own motion

The components on this page are a library, and a deck can go around any of them. The deck needs to know three things about custom motion: which click it belongs to (`useSlide().clicks`), whether it should play at all (`isActive`, `renderContext` and the motion mode), and when it has stopped. gsap tweens, CSS animations and transitions, and Web Animations report the last one by themselves, so `decks film`, `shot` and `export` wait for them. Anything else, such as a canvas loop, reports with [`registerSettleProbe`](#window__decksettled).

`examples/motion/components/Flight.tsx` is a complete case with no gsap in it: a flock flown by `element.animate()`, with its own Back and its own answer to a second press mid-flight.

## Motion graphics with gsap

For motion beyond the primitives, write a deck component on `useTimeline` (above) and use gsap's plugins, which `@steamfield/decks/motion` registers and exports: `SplitText`, `MorphSVGPlugin`, `MotionPathPlugin`, `DrawSVGPlugin`, `ScrambleTextPlugin` and `CustomEase`. A build can return a cleanup function, which runs when the timeline is rebuilt or the slide unmounts; return `() => split.revert()` after splitting text so the original text comes back. Because `useTimeline` seeks every beat, the motion steps with clicks, reverses, and shows its finished state in the presenter, overview and print without extra code. For 3D, `Scene3D` in the kit (see [kit.md](kit.md)) puts a three.js scene on the same timeline. Ready-made motion graphics are in [motion-templates.md](motion-templates.md).

## `Morph`

`Morph` gives an element an identity that survives a slide change. Put a `Morph` with the same `name` on two neighbouring slides and the element moves and resizes from its old place to its new one while the rest of the slide transitions.

Two neighbouring slides, the first with a small card and the second with a large one:

```mdx demo="guide-demos/morph-from..morph"
<Morph name="release-card">
  <div style={{ width: 420, padding: 32, borderRadius: 24, background: "var(--od-surface-raised)" }}>
    <p className="od-eyebrow">Next release</p>
    <p className="od-h3">Offline mode</p>
  </div>
</Morph>
```

```mdx
<Morph name="release-card">
  <div style={{ width: 1100, padding: 64, borderRadius: 24, background: "var(--od-surface-raised)" }}>
    <p className="od-eyebrow">Next release</p>
    <p className="od-title">Offline mode</p>
  </div>
</Morph>
```

Props: `name`, `as` (`"div"` by default; also `"span"`, `"h1"`, `"h2"`, `"h3"`, `"p"`, `"figure"`, `"g"`), `className`.

- `name` must be a CSS identifier starting with a letter or underscore. CSS keywords (`none`, `auto`, `root`, `inherit` and the like) and `deck-layer-above` are reserved. A bad name throws.
- Use each name once per slide.
- The morph works under any transition except `cut`. Under `carry` it travels on a slight curve above both slides. Give the `Morph` nothing but the object: under `carry` a `Morph` inside a card, or in a line with other text, moves with that card or line.

To morph between clicks of one slide, set `morphSteps: true` in its frontmatter. Each click then runs through a view transition in which only named elements move. The slide, and its component in outline:

```mdx demo="guide-demos/morph-steps"
---
clicks: 1
morphSteps: true
---

<MorphSteps />
```

```tsx
export function MorphSteps() {
  const { clicks } = useSlide();
  return (
    <Morph name="step-card" className={`morph-card ${clicks ? "expanded" : "compact"}`}>
      <strong>Keep the thread.</strong>
    </Morph>
  );
}
```

## Motion mode

Motion is either `live` or `instant`. The mode is the `data-deck-motion` attribute on `<html>`. It is `instant` when any of these holds, and `live` otherwise:

- the view is not the play view (the presenter window and the overview never animate);
- the system asks for reduced motion (`prefers-reduced-motion: reduce`);
- the URL's search string has `motion=instant`, as in `http://localhost:3030/?motion=instant#/4`.

In instant mode every state is shown at its end pose: steps do not transition, slide changes cut, `useTimeline` seeks, `CountUp` shows the number for its click.

In your own components, read the mode with `motionMode()`. It reads the DOM, so call it in an effect or a handler, never during render:

```tsx
import { gsap, motionMode } from "@steamfield/decks/motion";
import { useSlide } from "@steamfield/decks";

const { isActive, renderContext } = useSlide();
useLayoutEffect(() => {
  if (!isActive || renderContext !== "slide" || motionMode() === "instant") {
    gsap.set(el.current, { opacity: 1 });
    return;
  }
  const tween = gsap.fromTo(el.current, { opacity: 0 }, { opacity: 1 });
  return () => {
    tween.kill();
  };
}, [isActive, renderContext]);
```

In CSS, select on `html[data-deck-motion="instant"]`, or just use the duration tokens.

Use `?motion=instant` for screenshots and for checking the end state of each click.

## `window.__deck.settled()`

`window.__deck.settled()` returns a promise that resolves when the deck has stopped moving: no slide transition in flight, no gsap tween or `useTween` update pending, no finite CSS animation or transition running, and every image on the slide loaded or failed, for two animation frames in a row. Animations that loop forever are ignored, so a spinning logo does not block it. It never rejects.

Use it in browser automation instead of sleeping:

```ts
await page.keyboard.press("ArrowRight");
await page.evaluate(() => window.__deck?.settled());
await page.screenshot({ path: "slide.png" });
```

After a change made in another window, wait for the URL to change first; the sync message may not have arrived yet.

A component that animates outside gsap and CSS (a canvas loop, a chart library) can report itself busy with `registerSettleProbe` from `@steamfield/decks`:

```tsx
import { registerSettleProbe } from "@steamfield/decks";

useEffect(() => registerSettleProbe(() => busy.current, "route animation"), []);
```

The second argument is an optional label. `window.__deck.busy()` returns the fonts and probes holding `settled()` back right now, as a list of strings: `"loading fonts"` while fonts load, and each busy probe's label (or its function's name). `window.__deck.loadingImages()` returns the URL of each image it is waiting for. A capture that gives up waiting can print both to say why. `window.__deck.preload(slide)` loads the code for a slide (1-based) and the slides either side of it, and resolves when they have loaded, so a capture can arrive at a slide without waiting on its module.
