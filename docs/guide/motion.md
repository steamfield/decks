# Motion

Animate a slide click by click, set the transition between slides, or write your own motion.

Each slide has a number of clicks, and each key press moves one click forward or back. Components decide what to show from the current click. Unless a section says otherwise, everything on this page is exported by `@steamfield/decks/motion`, and the components are available in slides without an import.

## Click steps

A slide with a click total of 3 has four states: click 0 (as it first appears), then 1, 2 and 3. The right arrow goes to the next click and, after the last one, to the next slide. The left arrow reverses that and enters the previous slide at its last click.

The click is in the URL (`#/5?clicks=2`), so a reload or a shared link lands on the same state.

### How clicks are counted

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

The count comes from reading the source, without running it, so these rules apply:

- `at`, `until` and `from` must be literal whole numbers: `at={2}`. An expression, a string or a negative number is an error.
- `until` must be greater than `at`.
- On `Camera`, `ShapeMorph` and `RouteMarker`, `at` is at least 1, because their first stop shows when the slide opens.
- No spread attributes on a counted element (`<Step {...props}>`).
- No counted element inside a JavaScript expression (`{show && <Step at={1} />}`, a `.map()`).
- Children of `Steps` must be JSX elements or a single markdown list.
- A renamed motion component is still counted if a file in `components/` re-exports it from `@steamfield/decks/motion` (`export { Step as Reveal } from "@steamfield/decks/motion"`) or the slide imports it from there. The same goes for the kit's `ChartSteps` and `MotionTemplate`, re-exported or imported from `@steamfield/decks/kit` (`export { ChartSteps } from "@steamfield/decks/kit"`).
- A deck component that only shares a name with a motion component (`components/Step.tsx`) is not counted.

Steps inside a component you wrote are not counted, and neither is a component that follows the click with `useSlide().clicks` or `useTimeline`. Set `clicks:` on a slide that uses one:

```mdx
---
title: useTimeline
clicks: 3
---

<TimelineScene />
```

When `clicks:` is set, it is used instead of the count, and none of the rules above raise an error.

## Step components

Every step component takes `at`, the click at which it appears, except `Steps`, which takes `from`, the click of its first child. The ones that can disappear again also take `until`, the click at which they do.

A step is always rendered, so it keeps its place in the layout while hidden. A hidden step is `aria-hidden` and `inert`.

Going back a click plays the same transition in reverse, but faster: a step that took 0.6 s to appear is gone in 0.3 s or less. If you press again partway through, the motion continues from the visible position.

`enter` and `exit` take one of these presets, and both default to `fade`. To draw attention to a line of text as it appears, use `enter="mask"`, which keeps the text at full colour throughout.

| Preset | Start pose |
| --- | --- |
| `fade` | Transparent. |
| `rise` | Transparent, 52px below. |
| `drop` | Transparent, 24px above. |
| `scale` | Transparent, scaled to 0.92. |
| `blur` | Transparent, blurred 12px. |
| `wipe` | Clipped from the right. |
| `mask` | Hidden below its own line. It rises into view from behind a fixed edge, with no fade. As `exit`, it leaves through the top. |

On the docs site, pick a preset to see one line appear with it:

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

To swap one line for another, like a departure board, put two `mask` steps in the same grid cell and set `until` on the first to the same click as `at` on the second. `examples/motion/slides/92-masked-type.mdx` is an example.

To write your own preset, pass any other name to `enter` or `exit`. The name is set on the element as `data-step-enter` or `data-step-exit`, and your CSS defines how the element looks while hidden. The step already transitions `opacity`, `transform`, `filter` and `clip-path` with the deck's easing curves, so one rule is enough:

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

If the motion needs more than one moving element, keep the step's wrapper visible and still, and animate its children yourself. The `bloom` flowers in `examples/motion` open petal by petal this way (`slides/76-bloom.mdx`, with its rules in `styles/index.css`).

On the docs site, each example below plays live above its code. The slides are in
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

Shows one child per click, starting at `from`. A markdown list as its only child reveals one item per click.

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

Shows a whole group on one click. The children enter one after another, 60ms apart. In a long group the gap is shorter, so that the last one starts within 0.9 s.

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

Shows the number `from` until click `at`, then counts to `to`. Going back counts down again in 0.3 s, or at once with `motion: "classic"`.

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

Draws a hand-drawn mark around inline text on click `at`, and removes it at `until`. The text itself is always visible. Going back plays the drawing in reverse.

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
The fix was <Mark kind="underline" at={1}>one line</Mark> and nobody had read it.
```

```mdx demo="guide-options/mark-circle" option="kind: circle"
The fix was <Mark kind="circle" at={1}>one line</Mark> and nobody had read it.
```

```mdx demo="guide-options/mark-box" option="kind: box"
The fix was <Mark kind="box" at={1}>one line</Mark> and nobody had read it.
```

```mdx demo="guide-options/mark-strike" option="kind: strike"
The fix was <Mark kind="strike" at={1}>one line</Mark> and nobody had read it.
```

```mdx demo="guide-options/mark-cross" option="kind: cross"
The fix was <Mark kind="cross" at={1}>one line</Mark> and nobody had read it.
```

```mdx demo="guide-options/mark-bracket" option="kind: bracket"
The fix was <Mark kind="bracket" at={1}>one line</Mark> and nobody had read it.
```

`color` takes any CSS colour, including a theme token (`color="var(--accent)"`); the default is the text colour. Set the stroke width with the `--deck-mark-width` CSS variable (default `3px`).

Keep marked phrases short. If the text wraps onto two lines, the mark surrounds the whole box, and an `underline` goes under the last line only.

The strokes come from [Rough.js](https://roughjs.com) with a fixed seed, so a mark looks the same on every load and in every view.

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

Returns a stable object of numbers that gsap can tween. The component re-renders as the values change, so you can read them in JSX like any other value.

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

`beat(n)` adds the label for click `n`: the point where the timeline stops on that click. The tweens between `beat(1)` and `beat(2)` play on the second click.

Rules for the build function:

- Call `beat(0)` first, before adding any tween, then `beat(1)`, `beat(2)` in order. Anything else throws, naming the label.
- Two beats need time between them. A zero-duration tween alone between `beat(1)` and `beat(2)` puts both at the same moment, so it throws. Give the tween a duration.
- Set the slide's `clicks:` to the number of the last beat. A click past the last beat stays on the last beat.

How it plays:

- One click forward on the active slide plays to the next label. One click back plays the same motion in reverse in at most 0.3 s.
- A second press during a tween continues from the visible position at its current speed, forward or back.
- Everything else moves to the label with no animation: the first positioning, a jump of more than one click, an inactive slide, a context other than `slide`, and instant motion.
- Going back always reverses the forward motion. If you want a different motion on the way back (a weight that falls going forward and is lifted going back), use gsap in your own effect, as in [Custom motion](#custom-motion).

The timeline is rebuilt when `deps` change, and the new one is placed at the current click with no animation. A click that also changes a dep therefore cuts to its end state instead of playing. Use `fromTo` in a timeline whose `deps` change, because `.to()` tweens in a rebuilt timeline start from whatever values the last one left.

`useTimeline` returns a ref to the gsap timeline, for anything the click position does not cover: `timeline.current?.time()`, a callback, a nested timeline. The ref is `null` before the first build and after unmount.

### `shouldTweenStep(previous, click, active, context)`

Returns true when a change of click should animate: it is one click from the last one, on the active slide, in the `slide` context, with live motion. In any other case (a jump, a reload, the overview), show the end state at once. Use it in your own effect that starts a tween per click:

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

Waits for the slide transition in progress before calling `run`, or calls it at once when there is none. Use it to start an entrance that would be missed while the slide is still moving. With `carry`, `run` is called while the last lines of text are still moving into place; with the other built-in transitions, when they finish. It returns a function that cancels the wait.

```tsx
useLayoutEffect(() => {
  if (!isActive || renderContext !== "slide") return;
  if (arrivedByBack()) return showEnd(el.current);
  return afterTransition(() => play(el.current));
}, [isActive, renderContext]);
```

`arrivedByBack()` is true while `carry` or a transition you wrote in JavaScript is going back to a slide. That slide's entrance is already over, so show its end state. Call it in a layout effect, as above.

## Motion tokens

Use these tokens instead of raw durations and curves. JavaScript and CSS have the same values.

| JavaScript | CSS variable | Value |
| --- | --- | --- |
| `duration.quick` | `--deck-dur-quick` | 0.14 s / 140ms |
| `duration.base` | `--deck-dur-base` | 0.3 s / 300ms |
| `duration.slow` | `--deck-dur-slow` | 0.6 s / 600ms |
| `duration.long` | `--deck-dur-long` | 0.9 s / 900ms |
| `stagger` | `--deck-stagger` | 0.06 s / 60ms |
| `ease.soft` | `--deck-ease-soft` | a spring that passes its target by 1.5%, then returns to it |
| `ease.land` | `--deck-ease-land` | a spring that stops on its target |
| `ease.heavy` | `--deck-ease-heavy` | a spring with a slower start, for something large |
| `ease.enter` | `--deck-ease-enter` | `cubic-bezier(0.16, 1, 0.3, 1)` |
| `ease.exit` | `--deck-ease-exit` | `cubic-bezier(0.7, 0, 0.84, 0)` |
| `ease.settle` | `--deck-ease-settle` | `cubic-bezier(0.32, 0.72, 0, 1)` |
| `ease.draw` | `--deck-ease-draw` | `cubic-bezier(0.65, 0, 0.35, 1)` |

The JavaScript `ease` values are gsap ease names, and `ease.settle` is gsap's default ease.

Start with the first three, which the step components use. They speed up gradually from rest, while `enter` and `settle` start fast.

- Use `soft` for things that move.
- Use `land` for anything that shows a value, because it never passes the number.
- Use `heavy` for a panel or a picture that fills much of the slide, usually with `duration.long`.

`spring({ bounce, duration })` makes your own curve for gsap, CSS and Web Animations. `bounce` runs from 0 (stops on its target) up to but not including 1.

<!-- demo: motion-curve -->

```tsx
import { gsap, spring } from "@steamfield/decks/motion";

const drop = spring({ bounce: 0.5, duration: 0.8 });
gsap.to(ball, { y: 0, ease: drop.ease, duration: drop.duration });
card.animate({ transform: ["scale(0.8)", "none"] }, { duration: drop.duration * 1000, easing: drop.css });
```

To get the step motion from version 1.4, set `motion: "classic"` in `deck.config.ts`. It restores the 1.4 versions of the three spring curves and the old timing of the step components.

Four more curves are named for what they are used for. The motion templates used
them before 1.5 and now use `land`, `heavy` and `draw`. They exist only in JavaScript,
because `snap` and `punch` have several segments, which a CSS `cubic-bezier()` cannot express.

| JavaScript | Use it for |
| --- | --- |
| `ease.snap` | Text appearing: a fast start, then a long slowdown. Use `land` for a value |
| `ease.punch` | Decoration that shows no value (a colour block, a marker, a rule, a label's scale): it passes its target once, by about 13%, then returns |
| `ease.leave` | Something leaving: it pulls back slightly, then goes |
| `ease.slam` | A block or band crossing the canvas, at even speed through the middle |

In this example a block crosses the same track once per curve, one click each. On the last click a word
rises into view using the `rise` constants described below (`examples/guide-demos/components/RoleCurves.tsx`):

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

Never use `ease.punch` or `ease.soft` on a value. Both pass their target, so a bar would briefly show
the wrong number against its axis.

`rise` has the two constants for text that rises from behind a mask. `rise.clear` (135) is how far a word
travels to clear the mask, as a percentage of its own height. `rise.lean` (5) is how many degrees the word
is skewed when it starts; it straightens as it rises.

To change how every motion template moves, redefine their curves in the deck's `setup.ts`:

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

Import `gsap` from `@steamfield/decks/motion` (or from the kit, which re-exports it), not from the `gsap` package, so the deck has one instance with the eases registered.

When motion is [instant](#motion-mode), the CSS durations and the stagger are `0ms`, so a CSS transition that uses the tokens needs no special case.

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
| `carry` | The default. The slide's content moves piece by piece: headlines leave and enter word by word, bullets follow in reading order, a chart starts drawing while the last lines are still moving, and an object named with [`Morph`](#morph) moves to its new place. 1.1 s forward, 0.3 s back. |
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

On the docs site, pick a name to play it across a pair of slides. The `transition` is set on the first
slide of the pair.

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

`carry` moves the real elements, so a video keeps playing and a canvas keeps drawing on the slide being left. If you press Back halfway, it reverses. If you press Right again, it speeds up and goes on to the slide you asked for.

With `carry`, each heading, paragraph and list item moves separately, including those inside the [layout components](slides.md). Anything else at the top level of a slide, such as a chart, a card or a `div` around several things, moves as one piece.

The other names in the table use the browser's View Transitions API, which animates a picture of each slide. A second press skips to the end. In a browser without the API, the slides cut.

Going back takes at most `--deck-dur-base` (0.3 s) with any of these transitions, and so does going back a [`morphSteps`](#morph) click. With `motion: "classic"`, the default transition is `fade` and going back takes as long as going forward.

### Write a transition in JavaScript

`defineTransition` registers a transition under a name. You can use any animation library in it, and `carry` is built with the same function. Call it in `setup.ts`:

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

Then use the name in `transition`. If you write the function in a separate file, the types to import are `SlideChange` (what the function receives), `Track` (what it returns), `Scene` and `Piece`.

The function runs once per slide change, with both slides in the page, and returns a track:

| Field | Meaning |
| --- | --- |
| `durationMs` | How long the change takes. More than 5 s is cut off. |
| `seek(ms)` | Show the change at this time. The deck calls it every frame, so build animations paused and set their time here instead of starting them. Time counts up from 0 on a Back press too; read `direction` if the change should run in reverse. It counts down only when the presenter reverses partway through. |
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

An object that appears on both slides is two elements, one per slide. To make it look like one, hide the old element and start the new one from the old one's box. In this example the slides themselves do not move, so the difference between the boxes is the whole distance to travel. Everything else fades:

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

If the element's own component also animates it, use `el.animate()` instead of inline styles. A paused Web Animation, moved by setting its `currentTime`, leaves the component's styles alone. This also matters when the presenter leaves a slide partway through a click, because the slide's own tweens keep writing styles until they finish.

The later slide in the deck is painted over the earlier one, in both directions, so artwork that fills the later slide hides the earlier one. To keep part of the earlier slide visible, clone it into the later slide and remove the clone in `dispose`.

If the function or its track throws, the error is reported and the new slide shows at once.

If both slides move while an object crosses between them, such as a line that runs through a pan, the object is still two elements, each inside a moving slide. To make the two copies line up:

1. Measure everything before returning the track. Inside `seek`, the boxes have already moved.
2. Work out one position on the canvas for each moment.
3. For each copy, subtract the offset of the slide it is in.
4. Check that at 0 and at `durationMs` each copy is at its normal position on its slide.

`examples/how-a-key-press-moves/setup.ts` in the repository moves one light through a whole talk this way.

### Write a transition in CSS

Pick a name, use it in `transition`, and style the browser's snapshots of the two slides, `::view-transition-old(root)` and `::view-transition-new(root)`. While a transition runs, `<html>` has `data-deck-transition="<name>"` and `data-deck-nav="forward"` or `"backward"`.

```css
html[data-deck-transition="lift"]::view-transition-old(root) {
  animation: lift-out var(--deck-dur-slow) var(--deck-ease-settle) both;
}
html[data-deck-transition="lift"]::view-transition-new(root) {
  animation: lift-in var(--deck-dur-slow) var(--deck-ease-settle) both;
}
```

A name with no CSS gets the browser's default cross-fade.

A deck's `layers/above.tsx` does not move while slides transition under it. See [config.md](config.md).

Use one transition for most of the deck, and save a second for one moment, for example an `iris` into the main result or a `cube` between two halves of the talk. `decks film <deck> <slide> 0` shows what a transition looks like as a contact sheet.

## `Camera`

`Camera` pans and zooms across a large picture, such as a diagram or a map, and shows one region per click. Give its container a width and a height. Each stop has an `x` and `y`, the centre of the frame in the children's own CSS pixels from their top-left corner, and a `zoom` (1 keeps their natural size).

```mdx demo="guide-demos/camera"
<div style={{ width: 1200, height: 600 }}>
  <Camera at={1} stops={[{ x: 600, y: 300, zoom: 1 }, { x: 260, y: 450, zoom: 2 }, { x: 940, y: 250, zoom: 2.5 }]}>
    <RouteMap />
  </Camera>
</div>
```

A stop can point at an element instead: `{ target: ".docklands" }` frames the first element inside the camera that matches the selector. The element fills 70% of the frame, at up to 4 times its size; add `zoom` to choose the size yourself. `examples/motion/slides/94-camera-stops.mdx` tours a rail map this way.

The target is measured in the picture's own pixels. It is measured again when the frame or the element changes size, when an image inside the camera loads, and when another element takes its place. If the element is removed, the camera stays where it was.

Stop 0 shows before click `at`, stop 1 on click `at`, and stop `i` on click `at + i - 1`. After the last stop the camera stays there. A literal `stops` array is counted (`at + stops.length - 2`); for an array from data or a spread, set `clicks` in the frontmatter.

One click forward or back moves the camera from where it is now to the new stop, in 0.6 s to 1.2 s depending on the distance. For a far stop it zooms out, travels and zooms in; for a near one it moves straight across. A jump, instant motion and every other view show the stop for the click with no movement.

Props: `stops`, `at`, `children`.

## `Drift`

`Drift` moves a whole slide very slowly for as long as it's up, like a camera that's never quite still in film footage. It's new after Decks 1.7.0. Put it around everything on the slide, the layout included:

```mdx
<Drift>
  <Center>
    # The harbour at low tide
  </Center>
</Drift>
```

With no props, slides take turns. An odd slide starts as it's laid out and goes in to 1.05 times its size over a minute. An even slide starts close and comes back out. The close end leans toward a corner, by 24px across and 12px down, and no two slides in a row pan the same way. At the end of the minute the slide turns back, so it never goes further than that however long it's up. A click doesn't start it over.

Props:

| Prop | Default | What it does |
| --- | --- | --- |
| `from`, `to` | from the slide's number | The two poses, each `{ zoom, x, y }`. `zoom` is a multiple of the slide's size, and `x` and `y` are slide pixels to the right and down. Give both or neither. |
| `seconds` | 60 | The time from one pose to the other. Coming back takes as long. |
| `easeIn` | 5% of `seconds` | Seconds to get up to speed, at the start and after each turn. |
| `easeOut` | 75% of `seconds` | Seconds to slow down before each turn. `easeIn` and `easeOut` together have to fit in `seconds`. |

To choose the direction yourself, here to end on something in the top right:

```mdx
<Drift from={{ zoom: 1, x: 0, y: 0 }} to={{ zoom: 1.06, x: -40, y: 20 }} seconds={40} easeIn={4} easeOut={25}>
  <Center>
    # The harbour at low tide
  </Center>
</Drift>
```

Before you put it on every slide:

- Check the close pose. At 1.05 the slide loses 2.5% on each side, plus the pan, so text near the edge gets closer to it.
- Keep a full-slide picture or background past the edges. There's no gap while `x` is at most `(zoom - 1) * 960` either way and `y` at most `(zoom - 1) * 540`. A `zoom` under 1 always shows what's behind the slide.
- Keep it slow. If you notice the movement while you read the slide, lower the zoom or raise `seconds`.
- Don't put a `Drift` inside a `Camera`, or around a canvas that has its own camera. Use `useDrift` there.

It moves only in the play view with live motion. The presenter window, the overview, the PDF, `decks shot` and `?motion=instant` show the slide as it's laid out. It doesn't hold up `settled()`. To turn it off for a whole deck, or in the deck your browser tests open, set `htmlAttrs: { "data-deck-drift": "off" }` in `deck.config.ts`.

### `useDrift(range?)`

`useDrift` returns the same move as data, for a scene that runs it in its own camera. Text drawn on a canvas stays sharp that way, and near things can move more than far ones. It returns `{ from, to, seconds, easeIn, easeOut }`, or `undefined` where nothing should drift. `createDrift` turns that into a function from seconds to a pose.

```tsx
import { createDrift, useDrift } from "@steamfield/decks/motion";

const drift = useDrift({ wide: 1, close: 1.04, pan: [16, 8] });
useLayoutEffect(() => scene?.drift(drift), [scene, drift]);

// In the scene, where `path` is what drift() was given:
const poseAt = createDrift(path);
const { zoom, x, y } = poseAt(secondsOnThisSlide);
```

The range takes `wide` and `close` (the two zooms), `pan` (how far the close pose leans, `[x, y]`), `seconds`, `easeIn` and `easeOut`. For a slide number of your own, `driftFor(slide, range)` gives the same path without a hook. When one scene stays up across slides, begin each slide's move from where the camera is and head for its `to`, no faster than the move itself. Starting at `from` makes the picture jump, and catching up to it in a second or two shows as a quick zoom on every slide change. `examples/agent-experience/scene/camera.ts` does this.

## `ShapeMorph`

`ShapeMorph` is one SVG `<path>` that morphs from one outline to the next on each click. Put it inside an `<svg>` and set the fill or stroke there.

```mdx demo="guide-demos/shape-morph"
<svg viewBox="0 0 100 100" width="480" height="480" fill="var(--od-cyan)" role="img" aria-label="The play button becomes a stop button">
  <ShapeMorph at={1} paths={["M30 15L85 50L30 85Z", "M20 20H80V80H20Z"]} />
</svg>
```

Its `paths` map to clicks, and are counted, the same way as the `stops` of `Camera`. An outline that is empty or only moves the pen appears at once instead of morphing. Props: `paths`, `at`.

## `RouteMarker`

`RouteMarker` draws a line up to a point and moves its children along at the tip, for example a ferry on its crossing or a value along a curve. Put it inside an `<svg>` and set the stroke there. Draw the children around `0,0`, which is placed at the tip.

```mdx
<svg viewBox="0 0 500 300" stroke="var(--od-cyan)" strokeWidth="6" role="img" aria-label="The ferry crosses in two legs">
  <RouteMarker d="M10 50Q120 270 460 120" at={1} stops={[0, 0.4, 1]}>
    <circle r="12" />
  </RouteMarker>
</svg>
```

`stops` are fractions of the line's length, from 0 to 1. They map to clicks, and are counted, the same way as in `Camera`: the first shows before click `at`, the next on click `at`. Props: `d`, `at`, `stops`, `children`.

For more than one marker on a line, or a marker that turns with it, see `examples/motion/components/PathFollow.tsx`, which uses gsap's `DrawSVGPlugin` and `MotionPathPlugin`.

## Custom motion

You don't have to use the components on this page. If you write your own motion, handle three things:

- Which click it belongs to: read `useSlide().clicks`.
- Whether it should play at all: check `isActive`, `renderContext` and the [motion mode](#motion-mode).
- When it has stopped, so that `decks film`, `shot` and `export` can wait for it. This is automatic for gsap tweens, CSS animations and transitions, and Web Animations. For anything else, such as a canvas loop, use [`registerSettleProbe`](#window__decksettled).

`examples/motion/components/Flight.tsx` is a complete example without gsap: a flock of birds animated with `element.animate()`, including going back and a second press partway through.

### A canvas that keeps drawing

A 3D scene, a simulation or a shader background has more to handle, because it can fail on a machine that isn't yours. [`useLiveCanvas`](#uselivecanvas) does much of it for you. Either way, decide what each of these shows before you write the scene:

- Where it runs. Draw only on the active slide, in the `slide` context, with live motion. Everywhere else (the overview, the presenter's window, print, a neighbouring slide) show a still picture.
- A still for every click. It's what the PDF, the overview and every failure below will show. Keep it in the page, hidden while the canvas is live, so it has loaded by the time it's needed.
- No WebGL, and a scene that throws while it opens. Show the still.
- A lost context. Listen for `webglcontextlost`, take the canvas off the slide and show the still.
- A slow load. Show the still after a second or so, and decide whether the scene may take over once it arrives.
- A window that is hidden while the scene opens. It gets no animation frames, so don't count that time as a failure to load.
- A machine that is too slow. Draw fewer pixels, and give way to the still when even that is too slow.
- Size. Draw at the canvas's size on screen, which is its layout size times `useSlideScale()` times `devicePixelRatio`, and put a limit on it. Setting a canvas's size clears it, so do that just before you draw.
- Settling. Register a [settle probe](#window__decksettled) that is busy until the scene has drawn or failed, and not after.
- Back. A simulation can't run backwards, so restart it from a saved state on each click, or play back a recorded run.
- Two ways in. Pressing to a click and opening the deck there have to end in the same picture.
- Leaving. Stop the loop when the slide isn't active, and either free the context or keep the scene for the next slide that uses it. A browser allows about sixteen contexts on a page.

In Decks 1.7.0 and later, `decks stress` shows you the scene reached by a press and by opening it there, without WebGL, with its context lost, on a slow load, in a hidden window, on a slow machine and at other window sizes. For the rest, look at the overview and at `decks inspect --every-click`, film the deck with `decks film --all`, and go back and forth in `decks dev`. The commands work on any canvas. See the [CLI reference](cli.md).

### `useLiveCanvas`

This is new, and it may still change. `createLiveCanvas` and `useLiveCanvas` run a canvas for you, whichever library draws on it. They decide when the scene runs and when a slide shows its still, share one canvas between slides, choose how many pixels to draw, and handle a hidden window, a slow load, a lost context and a slow machine. You write the scene, the stills, and what each click does.

Create the canvas once, in a module:

```ts
// scene/orbit.ts
import { createLiveCanvas } from "@steamfield/decks/motion";

export const orbit = createLiveCanvas({
  name: "The orbit",
  async open(canvas) {
    const { createOrbit } = await import("./orbit-scene"); // imports three.js, so it loads only when needed
    return createOrbit(canvas);
  },
});
```

`open` runs the first time an active slide uses the canvas, and returns your scene. If the scene also has models or textures to load, get the graphics context before you wait for them, so a machine without WebGL shows the still at once. Read the canvas's styles, such as theme colors, before the first `await` too: leaving the slide while the scene loads can take the canvas out of the page. The scene has three methods that are called for you, and any others that your slides need:

```ts
// scene/orbit-scene.ts
import { PerspectiveCamera, Scene, WebGLRenderer } from "three";

export function createOrbit(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  const camera = new PerspectiveCamera(40);
  const scene = new Scene();
  let view: string | undefined;
  let moving = false;
  // ... lights and meshes

  return {
    // Yours: starts a move to the view of one slide and click, such as "3-1".
    show(next: string) {
      view = next;
      moving = true;
    },
    // Yours: true until that move has arrived.
    moving: () => moving,
    start(seen: boolean) {
      if (seen) moving = false; // ... and put everything where the move ends
    },
    resize({ width, height, ratio }: { width: number; height: number; ratio: number }) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },
    draw(seconds: number, step: number) {
      if (view === undefined) return false;
      // ... place everything for this time and view, and set moving to false when the move arrives
      renderer.render(scene, camera);
      return true;
    },
  };
}
```

| Method | When it's called |
| --- | --- |
| `start(seen)` | Before the first frame, and again when the scene takes over from a still. `seen` is true when the still is on screen, so begin from the state it shows, without a move or an opening. Your slide has usually told the scene what to show by then, so a move may already have begun: end it here |
| `resize({ width, height, ratio })` | Just before `draw`, when the size has changed. `width` and `height` are in slide pixels, and `ratio` is how many pixels to draw for each |
| `draw(seconds, step)` | Every frame while the slide is active. `seconds` counts only the time the scene has been on screen, and `step` is the part of it since the last frame, 0.1 at most. Move things by `step`, and a simulation or a click's move runs at the same speed on every screen. Return `false` while there's nothing to draw yet. That counts only until the scene's first picture, so load in `open` whatever any of its slides needs |

Then use it on any number of slides:

```tsx
// components/Orbit.tsx
import { registerSettleProbe, useSlide } from "@steamfield/decks";
import { useLiveCanvas } from "@steamfield/decks/motion";
import { useEffect, useLayoutEffect } from "react";
import { orbit } from "../scene/orbit";

const STILLS = import.meta.glob<string>("../stills/*.webp", { eager: true, query: "?url", import: "default" });

export function Orbit({ describe }: { describe: string[] }) {
  const { no, clicks } = useSlide();
  const { state, scene, ref } = useLiveCanvas(orbit);
  const view = `${no}-${clicks}`; // The slides share the scene, so a click alone doesn't say which view.
  useLayoutEffect(() => scene?.show(view), [scene, view]);
  useEffect(() => {
    if (scene) return registerSettleProbe(scene.moving, "the orbit");
  }, [scene]);
  return (
    <div className="orbit">
      <img data-shown={state === "still"} src={STILLS[`../stills/${view}.webp`]} alt={describe[clicks]} />
      <div ref={ref} aria-hidden="true" />
    </div>
  );
}
```

```css
.orbit > * {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.orbit > img {
  opacity: 0;
}
.orbit > img[data-shown="true"] {
  opacity: 1;
  transition: opacity var(--deck-dur-slow);
}
```

The hook returns:

- `state`: `live` when the canvas shows the scene, `still` when the slide has to show its picture, and `opening` before either. A neighbouring slide that is mounted off screen is `opening` too, or `still` while the scene is late. Keep the still in the page all the time, hidden unless `state` is `still`, so it has loaded when it's needed. It has to be fully up within `duration.slow`, because the scene may take over after that.
- `scene`: what `open` returned, only on the slide that has the canvas. It can be there before `state` is `live`.
- `ref`: goes on the element the canvas fills. Give that element a size.

A few things to know:

- The still comes up when the scene hasn't drawn its first picture after 1.2 seconds. Set `stillAfter` to another number of seconds if the scene is worth waiting for. A scene that arrives later still takes over. If you press on before it does, the next slide with the canvas shows its still at once. The 1.2 seconds run on when you change slides.
- If the scene can't open, throws while drawing, loses its context or is too slow at any size, its slides show stills until the page is reloaded, and the console says why.
- The canvas moves to the next slide that uses it and the scene goes on running, so a camera can travel from slide to slide. Give those slides `transition: cut`, because a transition would show the slide that is leaving with its still. The scene stays open when you leave it, and keeps its graphics memory.
- `settled()` waits until the scene is live or has failed. In a deck that another page plays in a frame, it waits only until the still is up. If a click starts a move, register a [settle probe](#window__decksettled) for the move, as `Orbit` does above.

Drawing the stills and testing the slides is still up to you. [`examples/why-the-sky-is-blue`](https://github.com/steamfield/decks/tree/main/examples/why-the-sky-is-blue) is a complete deck built this way, in plain WebGL, with a script that draws its stills. Run `decks stress <deck> --all`, which goes through every click with a canvas.

## gsap plugins

For motion the components don't cover, write your own component with [`useTimeline`](#usetimelinebuild-deps) and gsap's plugins. `@steamfield/decks/motion` registers and exports `SplitText`, `MorphSVGPlugin`, `MotionPathPlugin`, `DrawSVGPlugin`, `ScrambleTextPlugin` and `CustomEase`.

A component built on `useTimeline` follows the clicks, reverses, and shows its finished state in the presenter, overview and print without extra code.

The build function can return a cleanup function, which runs when the timeline is rebuilt or the slide unmounts. After splitting text, return `() => split.revert()` to restore the original text.

For 3D, `Scene3D` in the kit (see [kit.md](kit.md)) puts a three.js scene on the same timeline. For ready-made motion graphics, see [motion-templates.md](motion-templates.md).

## `Morph`

`Morph` makes an element move and resize from its place on one slide to its place on the next, while the rest of the slide transitions. Put a `Morph` with the same `name` on two neighbouring slides.

Here the first slide has a small card and the second has a large one:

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
- The morph works under any transition except `cut`. With `carry`, it moves on a slight curve above both slides.
- With `carry`, a `Morph` inside a card, or in a line with other text, moves with that card or line. Keep the object separate from them if it should move on its own.

To morph between clicks of one slide, set `morphSteps: true` in its frontmatter. Each click then runs through a view transition in which only named elements move. Here is a slide that does this, and an outline of its component:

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

In instant mode every click shows its end state with no animation: steps do not transition, slide changes cut, `useTimeline` goes straight to the click's label, and `CountUp` shows the number for its click.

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

In CSS, select on `html[data-deck-motion="instant"]`, or use the duration tokens, which are `0ms` in this mode.

Use `?motion=instant` for screenshots and for checking the end state of each click.

## `window.__deck.settled()`

`window.__deck.settled()` returns a promise that resolves when the deck has stopped moving. All of these must be true for two animation frames in a row:

- no slide transition is in progress;
- no gsap tween or `useTween` update is pending;
- no finite CSS animation or transition is running;
- every image on the slide has loaded or failed.

Animations that loop forever are ignored, so a spinning logo does not block it. The promise never rejects.

Use it in browser automation instead of sleeping:

```ts
await page.keyboard.press("ArrowRight");
await page.evaluate(() => window.__deck?.settled());
await page.screenshot({ path: "slide.png" });
```

If the change was made in another window, wait for the URL to change before calling `settled()`, because the sync message may not have arrived yet.

A component that animates outside gsap and CSS (a canvas loop, a chart library) can report itself busy with `registerSettleProbe` from `@steamfield/decks`:

```tsx
import { registerSettleProbe } from "@steamfield/decks";

useEffect(() => registerSettleProbe(() => busy.current, "route animation"), []);
```

The second argument is an optional label.

Three more functions help a capture script:

- `window.__deck.busy()` returns the fonts and probes `settled()` is waiting for right now, as a list of strings: `"loading fonts"` while fonts load, and each busy probe's label (or its function's name).
- `window.__deck.loadingImages()` returns the URL of each image it is waiting for. If a capture times out, print this and `busy()` to see why.
- `window.__deck.preload(slide)` loads the code for a slide (1-based) and the slides either side of it, and resolves when they have loaded. Call it first so that a capture does not wait for the slide's code when it gets there.
