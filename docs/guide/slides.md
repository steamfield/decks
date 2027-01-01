# Writing slides

A slide is one MDX file under `slides/`: optional YAML frontmatter, then markdown and JSX. The filename sets its order and its id.

```mdx demo="guide-demos/three-steps" lines="|13|15|17"
---
title: Three steps
clicks: 3
---

<h1>Three steps</h1>

<StepList />

<Notes>
Start here.

[click] First point.

[click] Second point.

[click] Third point.
</Notes>
```

That is `examples/basic/slides/02-steps.mdx`. `StepList` comes from `examples/basic/components/StepList.tsx` and is used without an import.

You can mix Markdown and JSX. MDX needs blank lines around Markdown inside a JSX element:

```mdx demo="guide-demos/markdown-in-jsx" lines="|3|4"
<Steps from={1} enter="rise">

1. Frame the question.
2. Reveal the evidence.

</Steps>
```

A slide can also import and declare things at the top, as any MDX file can:

```mdx
---
title: Building for agents
---
import { StoryCover } from '@steamfield/decks/kit'
import { BYLINE } from '../data/01-cover'

export const month = new Date(`${BYLINE.month}-01`).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })
```

## Frontmatter

| Key | Accepted values | Default | Meaning |
| --- | --- | --- | --- |
| `title` | string | the slide's id | Shown in the overview and used as the tile's accessible name. |
| `clicks` | whole number, 0 or greater | counted from the slide | Number of clicks after the initial state. Set it when a component reads the current click itself, or when the count cannot be read from the MDX. See [motion.md](motion.md). |
| `hide` | `true`, `false` | `false` | A hidden slide gets no slide number and is never compiled. |
| `transition` | non-empty string | the deck's `transition`, else `carry` | Transition between this slide and the next one, in both directions. Built in: `carry`, `cut`, `fade`, `push`, `zoom`, `rise`, `cover`, `reveal`, `wipe`, `iris`, `blur`, `flip`, `cube` (see [motion.md](motion.md#slide-transitions)). |
| `morphSteps` | `true`, `false` | `false` | Clicks on this slide run through a view transition, so a `Morph` can move between clicks. |
| `time` | positive number of minutes | an even share of the talk length | How much of the deck's `duration` this slide gets. The presenter window uses it to work out your pace. See [presenting.md](presenting.md#presenter-window). |
| `layers` | `false`, `"above"`, `"below"` | both layers | Which of the deck's [layers](config.md#layers) this slide shows. `false` shows neither. It does not affect the credit. |

Any other key is kept and reaches components through `useSlide().frontmatter`. A value of the wrong type is an error naming the file and the key. A deck where every slide is hidden is an error.

## Speaker notes

Put notes in one `<Notes>` block. It is removed from the slide at compile time and shown in the presenter window. Its content is markdown.

A line that starts with `[click]` begins the notes for the next click. `[click:3]` skips ahead three clicks. Text before the first marker belongs to click 0. The presenter window marks the notes for the current click.

```mdx
<Notes>
Say this when the slide appears.

[click] Say this after the first click.

[click:2] Say this after the third click.
</Notes>
```

Rules:

- One `<Notes>` per slide. A second one is an error.
- Write it as a block of its own, not inside a JSX expression such as `{cond && <Notes>...</Notes>}`.
- A marker only counts at the start of a line. `Say [click] here` is plain text.
- Notes do not add clicks. Markers describe clicks the slide already has.
- Steps and code blocks inside `<Notes>` are neither counted nor rendered.

## Available components

Every slide can use these names with no import.

| Source | Names |
| --- | --- |
| The deck's `components/*.tsx` | Every named export under its own name; a default export under the file's basename. |
| Motion (`@steamfield/decks/motion`) | `Step`, `Steps`, `Stagger`, `TextReveal`, `Highlight`, `CountUp`, `Draw`, `Morph`, `Mark`, `Camera`, `Drift`, `RouteMarker`, `ShapeMorph` |
| Layouts (`@steamfield/decks`) | `Center`, `Cover`, `Section`, `TwoCol`, `ImageSide` |
| Navigation (`@steamfield/decks`) | `Toc`, `Link` |
| Media (`@steamfield/decks`) | `Video` |
| Built in | `Notes`; fenced code blocks render through `CodeBlock` |

A deck component with the same name as a framework one replaces it for that deck. A replaced motion component no longer adds clicks.

Rules for `components/`:

- Only `.tsx` files directly in the folder are scanned. Put helpers in other folders or in `.ts` files.
- Two files exporting the same name is an error naming both.
- `export * from "..."` is an error. Re-export by name.
- Type-only exports are ignored.

Kit components are not provided automatically. Re-export the ones you want, as `examples/tides-slide/components/chrome.tsx` does:

```tsx
export { StoryCover } from "@steamfield/decks/kit";
```

or import them in the slide. Either way, `ChartSteps` and `MotionTemplate` add their clicks to the slide's total.

A capitalized JSX name that is not provided, exported from `components/`, or imported or declared in the slide is a compile error:

```
slides/03-x.mdx:3:1: <Nonexistent> is not defined. Export it from a file in components/ or import it in the slide.
```

Lowercase elements and member names such as `<motion.div>` are not checked.

## Math

Set `math: true` in `deck.config.ts` and write TeX between double dollar signs:

```mdx
The wave travels at $$v = \lambda f$$ in open water.

$$
\eta(x, t) = A \cos(kx - \omega t)
$$
```

`$$...$$` inside a line is inline math. On its own lines, or alone in a paragraph on one line, it is display math, centred. A single `$` is never math, so "$4.2M to $6M" stays text.

Math is rendered with KaTeX. It takes the surrounding text colour and grows with the [text size keys](presenting.md#text-sizing). KaTeX's stylesheet and fonts are included in the deck, and in the single file that `decks export --html` writes.

An expression KaTeX cannot parse shows KaTeX's error in red where the math would be, and `decks check` lists it with the slide file and line. In speaker notes, math shows as its TeX source.

## Video

Put the file in the deck's `public/` folder and place it with `<Video>`:

```mdx
<Video src="/launch.mp4" label="The launch, filmed from the pad" start="0:12" end="0:40" at={1} />
```

| Prop | Default | Meaning |
| --- | --- | --- |
| `src` | required | The file, as a path under `public/` (`/launch.mp4`) or a URL. |
| `label` | required | The accessible name, read by screen readers. |
| `poster` | none | An image shown until the first frame loads. |
| `start`, `end` | the whole file | The part to play, in seconds (`12`) or `m:ss` (`"0:12"`). |
| `at` | plays when the slide opens | The click on which it starts. Going back before that click stops and rewinds it. With `at`, the video counts toward the slide's clicks. |
| `loop` | `false` | Go back to `start` at `end` and keep playing. |
| `muted` | `false` | Play without sound. |

The video plays only on the current slide of the audience window. The presenter window, the overview, print and PDF export show the frame at `start`. If you leave the slide and come back, the video starts over.

Press `k` to play or pause it. You can also control it from the presenter window (see [presenting.md](presenting.md#video-in-the-presenter-window)).

A viewer whose system asks for reduced motion gets a "Play video" button instead of autoplay. With `?motion=instant` in the URL, the video never starts.

In `<Video>`, both `/launch.mp4` and `launch.mp4` refer to the deck's own `public/launch.mp4`, even when you serve the deck under a path like `/talks/spring/`. The same rule applies to `poster`. For plain HTML elements such as `<img>`, use relative paths like `src="map.svg"` on a nested site.

A literal `src` with no file under `public/` fails `decks dev`, `decks build` and `decks check` with the slide's file and line. An invalid prop (an empty `label`, `start` after `end`, a `start` past the file's length) shows an error on the slide.

`decks export --html` inlines the video into the single file, and warns when the videos it inlines add up to more than 50 MB.

## Links between slides

`<Link to={5}>the results</Link>` links to slide 5 at click 0. It works in the play view and the presenter window, and any other windows [synced](presenting.md#window-sync) with the talk follow. A `to` that is not a slide number in the deck is an error naming it.

A `Cmd`- or `Ctrl`-click opens the slide in a new tab. The tab joins the synced windows and follows the talk's position from then on.

`<Toc />` is an agenda: a numbered list of every slide's title as a `Link`, with the current slide marked (`aria-current="page"`). Slides without a `title` in their frontmatter are listed by number, and hidden slides are left out.

In the overview, a preview and print, both render as plain text, so clicking a thumbnail never follows a link inside it.

```mdx
---
title: What this talk covers.
---

<h1>What this talk covers.</h1>

<Toc />
```

## Built-in layouts

Layouts only position their children. They set no fonts, colors or sizes. Each fills the slide and pads its content with `--deck-pad-x` (120px) and `--deck-pad-y` (96px); the gap between children is `--deck-gap` (80px). Override the variables in your CSS.

The kit's stylesheet sets the size of a slide's `h1`. To override it with your own heading class, include the slide in the selector: `[data-deck-slide] h1.cover`.

| Layout | Arrangement | Props |
| --- | --- | --- |
| `Center` | Children centered on both axes. | none |
| `Cover` | Children stacked, centered vertically, aligned to the start. A title slide. | none |
| `Section` | Children anchored to the bottom start corner. A section divider. | none |
| `TwoCol` | Two columns. Requires exactly two element children. | `ratio`: `"1:1"` (default), `"2:1"`, `"1:2"`, `"3:2"`, `"2:3"`. `align`: `"start"` (default), `"center"`, `"end"`. |
| `ImageSide` | An image filling one side edge to edge, children on the other. | `src` and `alt` (required; an empty `alt` marks the image decorative). `side`: `"left"` (default), `"right"`. `ratio`: `"1:1"` (default), `"2:1"`, `"1:2"`. |

On the docs site, pick a layout to see it live above its code. The slides are in
`examples/guide-demos/slides/`, and each has one click, which shows the second element.

```mdx demo="guide-demos/layout-center" option="layout: Center" lines="|3-5"
<Center>
  <p className="od-title">Every outage gets a written review.</p>
  <Step at={1} as="p" enter="rise" className="od-lede">
    Shared with the whole team, with no names attached.
  </Step>
</Center>
```

```mdx demo="guide-demos/layout-cover" option="layout: Cover" lines="|3-5"
<Cover>
  <p className="od-title">What a quarter of on-call<br />taught us about alerts.</p>
  <Step at={1} as="p" enter="rise" className="od-lede">
    How we cut the pages that wake people up at night.
  </Step>
</Cover>
```

```mdx demo="guide-demos/layout-section" option="layout: Section" lines="|3-5"
<Section>
  <p className="od-title">Automate the fix<br />before you page a person.</p>
  <Step at={1} as="p" enter="rise" className="od-lede">
    Restarts and rollbacks now run on their own.
  </Step>
</Section>
```

```mdx demo="guide-demos/layout-two-col" option="layout: TwoCol" lines="|3-5"
<TwoCol ratio="2:1" align="center">
  <p className="od-title">Write the runbook<br />before the alert.</p>
  <Step at={1} as="p" enter="rise" className="od-lede">
    A new alert ships only with a linked runbook, so whoever is paged knows the first step.
  </Step>
</TwoCol>
```

```mdx demo="guide-demos/layout-image-side" option="layout: ImageSide" lines="|3-5"
<ImageSide src="field.svg" alt="Mint paths converge around an amber circle on a dark field" side="right">
  <p className="od-title">Every alert routes<br />to one owner.</p>
  <Step at={1} as="p" enter="rise" className="od-lede">
    Escalations follow the service map, not the org chart.
  </Step>
</ImageSide>
```

`field.svg` is `examples/guide-demos/public/field.svg`. In a window that is not 16:9 the layouts use the extra canvas, so columns widen and centered content stays centered.

## `useDeck()` and `useSlide()`

Both come from `@steamfield/decks`. Use them in components rendered from a slide or a layer. Outside a deck or a slide they throw an error that says so.

```tsx
import { useDeck, useSlide } from "@steamfield/decks";

export function SlideStatus() {
  const { slide, total } = useDeck();
  const { no, clicks, clicksTotal, isActive } = useSlide();
  return (
    <p>
      Slide {no} of {total}, click {clicks} of {clicksTotal}
      {isActive && slide === no ? ", active" : ""}
    </p>
  );
}
```

`useDeck()` describes the whole deck:

| Field | Meaning |
| --- | --- |
| `slide`, `clicks` | The deck's current slide number and click. |
| `total` | Number of visible slides. |
| `clicksTotal` | Click total of the current slide. |
| `slides` | Every slide's `no`, `id`, `file`, `title`, `clicks`, and `transition` and `morphSteps` when set. |
| `view` | `"play"`, `"presenter"`, `"overview"` or `"print"`. |
| `isPrint` | `view === "print"`. |
| `embedded` | True when the page was opened with `?embedded`. |
| `next()`, `prev()` | One click forward or back, crossing slides at the ends. |
| `nextSlide()`, `prevSlide()` | To the neighbouring slide at click 0. |
| `go(slide, click?)` | To a slide, clamped to the deck. |

`useSlide()` describes the slide this component instance is rendered in:

| Field | Meaning |
| --- | --- |
| `no`, `id` | This slide's number and id. |
| `clicks` | The click this instance renders at. It can differ from the deck's click; see [Render contexts](#render-contexts). |
| `clicksTotal` | This slide's click total. |
| `isActive` | True for the current slide in the play view, and for the one being left until the slide change is over. |
| `isLeaving` | True only for the slide being left while the change to the next one plays. Use it for anything only one slide should do at a time, such as playing sound. |
| `renderContext` | Which of the five contexts this instance is in. |
| `frontmatter` | The slide's frontmatter as written, custom keys included. |

To change a component on each click, read `useSlide().clicks`, not `useDeck().clicks`. This is `examples/basic/components/StepList.tsx`:

```tsx
export function StepList() {
  const { clicks } = useSlide();
  return (
    <ol>
      {POINTS.slice(0, clicks).map((point) => (
        <li key={point}>{point}</li>
      ))}
    </ol>
  );
}
```

Clicks used this way are not counted automatically, so the slide sets `clicks: 3`.

## Render contexts

The same slide is rendered in several places, sometimes at once.

| `renderContext` | Where | `clicks` | `isActive` |
| --- | --- | --- | --- |
| `slide` | The play view. The current slide and the slides before and after it are mounted; the neighbours are hidden. | The deck's click on the current slide; the full total on the one before; 0 on the one after. | True on the current slide, and on the one being left until the slide change is over. |
| `presenter` | The presenter window's current slide. | The deck's click. | False |
| `preview` | The presenter window's "Next" box. | The click the next key press leads to. | False |
| `overview` | An overview tile. | The slide's last click. | False |
| `print` | The print view (`#/print`), which `decks export` captures. | The frame's click step, or the last click with `?print=final`. | False |

What a component must do:

- Render the finished state for its `clicks` whenever `renderContext` is not `"slide"`, or `isActive` is false, or motion is `instant`. Don't run animations, timers or WebGL there. The framework's motion components and hooks already do this.
- Never assume it is the only instance. Use `useId()` for ids (SVG filters, gradients, `aria-labelledby`), not fixed strings.
- Never read or write `window.location`. Get the position from the hooks.
- Start work that should happen once per visit (an entrance animation, a scripted demo) when `isActive` becomes true, not on mount, because a neighbouring slide is mounted before it is shown.

`examples/building-for-agents/layers/above.tsx` uses this check to run an expensive effect only on the slide being shown:

```tsx
const { view, embedded } = useDeck();
const { renderContext, isActive } = useSlide();
const on = renderContext === "slide" && isActive && view === "play" && !embedded;
```

For CSS, each slide root carries `data-deck-slide="<no>"`, `data-deck-context="<context>"`, and `data-deck-active` on the current slide of the play view.
