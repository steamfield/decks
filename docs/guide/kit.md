# Kit

`@steamfield/decks/kit` is an optional set of components for decks that present data: a theme, story stages, a chart wrapper and a stylesheet.

A story stage is one visualization that stays on the slide while each click advances it, with a card of text beside it. Two example decks use the kit, and this page quotes them throughout: `examples/tides-slide` (two slides, the smallest working story deck) and `examples/building-for-agents` (19 slides with its own design system).

```mdx demo="building-for-agents"
```

## Setup

A deck that names a built-in theme (`"extends": "planes"` in `theme.json`, which `decks new` writes) already has the kit's tokens and styles. Skip to the `story` transition below.

A deck with its own design installs the kit itself. Install the tokens in `setup.ts` (`examples/tides-slide/setup.ts`):

```ts
import { installTheme, resolveTheme } from "@steamfield/decks/kit";

installTheme(resolveTheme());
```

Import the stylesheet first in `styles/index.css` (`examples/tides-slide/styles/index.css`):

```css
@import "@steamfield/decks/kit/styles.css";
```

For a story deck, set the `story` transition in `deck.config.ts` (`examples/tides-slide/deck.config.ts`):

```ts
import { defineDeck } from "@steamfield/decks/node";
export default defineDeck({ title: "Tides", transition: "story" });
```

Kit components are not available in slides automatically. Import them in your stage components, and re-export any you want to write directly in MDX from a file in `components/` (`examples/tides-slide/components/chrome.tsx`):

```tsx
export { StoryCover } from "@steamfield/decks/kit";
```

`ChartSteps` and `MotionTemplate` still add their clicks to the slide's total when you re-export them this way (see [motion.md](motion.md#how-clicks-are-counted)).

## Exports

| Export | What it is |
| --- | --- |
| `resolveTheme`, `installTheme`, `theme`, `ink`, `defaultAccent`, `HUE_NAMES`<br>Types: `Theme`, `Hue` | The theme, and the names of its six hues. |
| `StoryStage`, `StoryLayer`, `StoryCard`, `StoryCover`, `StoryLink`, `STAGE` | Story stage components and the stage's 1920x1080 box. |
| `useStage`, `useScriptedDemo` | Hooks that drive a stage from clicks. |
| `OpenChart`, `ChartSteps`, `slideChartTheme`, `scaleChartTheme`, `slideChartAnimation`, `useFrameScale` | Charts, and a chart whose data changes per click. |
| `MotionTemplate`, `useTemplateMotion`<br>Types: `MotionTemplateProps`, `MotionTemplateName`, `TemplateProps` | Ready-made motion graphics and the hook they are built on. See [motion-templates.md](motion-templates.md). |
| `DataTemplate`<br>Types: `DataTemplateProps`, `DataTemplateName`, `DataProps` | Ready-made animated charts that build one click at a time. See [data-templates.md](data-templates.md). |
| `buildBeats`, `TEMPLATE_BUILDS`<br>Type: `TemplateBuild` | The `build` modes of `line-trend`, `column-growth` and `bar-board`, and how many beats (click steps) each takes, for a copied template. |
| `Scene3D` | A three.js scene that moves with the slide's clicks, and shows a still poster wherever it can't run live. |
| `OdQrCard`, `OdByline`, `OdCoverHead`, `OdEyebrow`, `OdLogo` | A QR code card, a byline row, the cover's brand row, a small overline label, and the theme's brand mark. |
| `InkLine`, `InkBars`, `InkTimeline`, `InkTimelineCursor`, `InkRule`, `InkNumber`, `InkChip`, `InkCardRect`, `InkPing`, `UnitGrid`, `Underline`, `CodeInk`, `Graph3D`<br>Handle types: `LineHandle`, `BarsHandle`, `GrowHandle`, `RuleHandle`, `UnitGridHandle`<br>Data types: `InkBarRow`, `InkStep`, `DrawOptions` | Marks for story stages: lines, bars, timelines, rules, figures that count up, chips, card outlines, focus rings, unit grids (waffles), underlines, SQL code panels, and a 3D graph (live WebGL on the slide, an SVG still everywhere else). A mark with its own drawing animation exposes a handle through a ref, so the stage can add that animation to its timeline. |
| `useStageEntrance`, `useStageMap`, `entrance`, `fadeIn`, `fadeOutInPlace`, `riseIn`, `easeHeight`, `RISE`, `prefersReducedMotion`, `resolvePosition` | Lower-level stage helpers: a one-shot entrance, stage-to-overlay coordinates, gsap tween presets, the reduced-motion check, and timeline position resolution. |
| `brushRibbon`, `inkStyle`, `polylinePath`, `STORY_STYLE`, `STROKE`, `hash`, `hashRange`, `hashSigned`, `rippleProgress`, `parliament`, `tokenizeSql`, `UNIT_GRID_DEFAULTS`, `unitCellCenter`, `unitCellHeight`, `lerp`, `stackEndLabels`, `CATEGORICAL_COLORS`, `CANVAS` | Drawing primitives for custom marks: hand-drawn ribbons seeded by data identity, stroke styles, seeded hashes, ripple and hemicycle layouts, SQL tokens, unit-grid geometry, and the theme's categorical palette and canvas color. |
| `DUR`, `SETTLE`, `DRAW`, `TRACE`, `SETTLE_CSS`, `DRAW_CSS`, `TRACE_CSS`, `easedStagger` | The story duration table (seconds), three gsap ease names, the same curves as CSS strings, and an eased stagger offset. |
| `xScale`, `yScale`, `clamp01`, `stagger`<br>Type: `LinearScale` | Linear scales (d3-scale) for stage coordinates, a 0 to 1 clamp, and the progress of each item in a staggered group. |
| `FILTER_IDS`, `filterUrl` | SVG filters every `StoryStage` defines (marker textures and a glow), referenced as `filter={filterUrl(FILTER_IDS.glow)}`. |
| `LiveTerm`<br>Type: `LiveTermStatus` | A real shell on a slide, one command per click, with a fallback wherever a shell can't run. See [terminal.md](terminal.md). |
| `gsap` | The motion package's gsap instance, re-exported. |

The package also exports `@steamfield/decks/kit/styles.css`. Nothing else is public.

## Theme

The theme is a set of tokens: surfaces, text colors, borders, six color ramps, accents, glows, fonts, shape values, chart colors, data template tokens and a brand. To get a complete design, name a built-in theme in the deck's `theme.json` ([themes.md](themes.md)). To build your own, install the classic tokens and override the ones you want to change, as below.

### Classic tokens

Only a deck that names no theme needs this. `examples/building-for-agents/setup.ts`:

```ts
import { installTheme, resolveTheme } from "@steamfield/decks/kit";
import deckTheme from "./theme.json";

installTheme(resolveTheme(deckTheme));
```

| Function | Does |
| --- | --- |
| `resolveTheme(deckTheme?)` | Merges the deck's tokens over the theme they `extend`, resolves aliases, validates, and returns a `Theme`. With no `extends`, or no argument, that is the classic look. A built-in theme has to be named in the deck's `theme.json`, where the build can load its styles. |
| `installTheme(theme)` | Makes it the active theme: writes its `--od-*` CSS variables into a `<style>` element in `<head>`. Safe to call again; it replaces the previous one. |
| `theme()` | Returns the active theme. Throws if none is installed. |
| `ink(hue, step)` | One color of a ramp. `hue` is `"cyan"`, `"amber"`, `"rose"`, `"emerald"`, `"violet"` or `"slate"`; `step` is 1 to 4, darkest to lightest. |
| `defaultAccent()` | The hue a component uses when its author names none: the named theme's `data.accent`, or `cyan` in a deck with no theme. |

`setup.ts` runs before any component module, so a component can call `ink()` at module level, as `examples/opendata-pitch/components/BootstrapStage.tsx` does:

```tsx
const RULE_INK = ink("slate", 1);
const DISK_WALL = ink("amber", 3);
```

### `theme.json`

Write only the tokens that differ from the theme you build on. That is the built-in theme named in `"extends"`, or the classic tokens if there is none, as in this one from `examples/building-for-agents/theme.json`:

```json
{
  "surfaces": {
    "canvas": "#170d21",
    "canvas-cover": "{surfaces.canvas}",
    "surface": "#24143a"
  },
  "ramps": {
    "rose": ["#e23c80", "#ff5798", "#ff86b5", "#ffb9d4"]
  },
  "accents": {
    "pink": "{ramps.rose.2}",
    "screen-black": "#0c0612"
  },
  "fonts": {
    "sans": "'VT323', ui-monospace, monospace"
  },
  "brand": {
    "name": "Steamfield",
    "url": "steamfield.io",
    "logo": null
  }
}
```

Objects merge key by key. Arrays (`ramps.<hue>`, `categorical`) are replaced whole. `{group.token}` is an alias to another token, resolved after the merge, so `{ramps.rose.2}` is the same color as `ink("rose", 2)`.

A theme that breaks one of these rules throws when it is resolved:

- Each of the six ramps must be four `#rrggbb` colors. The hue names are fixed, so recolor a ramp instead of adding or renaming one.
- `surfaces.canvas` and every `glows` value must be `#rrggbb`.
- `shape` may only hold `radius` and `hairline` (CSS lengths), and `card-width` and `dim` (unitless numbers as strings).
- `data` may only hold the keys listed below. `accent` and `neutral` are each one of the six hue names, `radius` is a CSS length, and the weights and step-back opacities are unitless numbers as strings.

These are the groups and the CSS variables they become. The step-back keys in `data` set the opacity of dimmed marks and text.

| Group | Keys | CSS variable |
| --- | --- | --- |
| `surfaces` | `canvas`, `canvas-cover`, `surface`, `surface-raised`, `muted` | `--od-<key>` |
| `text` | `primary`, `secondary`, `muted`, `faint`, `dim`, `highlight` | `--od-text` for `primary`, else `--od-text-<key>` |
| `borders` | `default`, `subtle`, `rule`, `axis` | `--od-border` for `default`, else `--od-border-<key>` |
| `accents` | `cyan`, `cyan-bright`, `cyan-soft`, `blue`, `blue-soft`, `violet`, `violet-dim`, `emerald`, `amber`, `amber-soft`, `rose`, `pink`, `slate`, plus any key you add | `--od-<key>` |
| `glows` | `primary`, `secondary`, `amber`, `violet`, `emerald`, `rose` | `--od-glow-<key>-rgb`, an `r, g, b` triplet for `rgba()` |
| `fonts` | `sans`, `serif`, `mono` | `--od-font-<key>` |
| `shape` | `radius`, `hairline`, `card-width`, `dim` | `--od-<key>` |
| `data` | `accent` (a hue name), `panel`, `radius`, `title`, `title-weight`, `value`, `value-weight`, `label`, `label-weight`, `source`, `mark`, `fall`, `rule`, `baseline`, `mark-width`, `mark-cap`, `mark-radius`, `line-weight`, `step-back`, `text-step-back`, `neutral` (a hue name) | `--od-data-<key>`, all but `accent` and `neutral`. Data templates take their colours, weights, mark sizes and step-back opacities from these, plus the ramp of their accent and `--od-font-sans`. |
| `ramps`, `categorical`, `chart` | | Not emitted as CSS. Read them with `ink()` and `theme()`. |
| `brand` | `name`, `url`, `wordmark-gradient`, `logo` | `--od-wordmark-gradient`; the rest is read by `OdCoverHead`. |

Use the variables in deck CSS, and `ink()` and `theme()` in components. Do not write hex colors in either. An accent key you add (`screen-black` above) becomes `--od-screen-black`.

The tokens name fonts but do not load them. A built-in theme loads its own, and the kit's stylesheet loads Inter. If your deck names another font, import it from the deck's stylesheet or `setup.ts`.

The `mono` font is Inter by default, which is not fixed-width. For fixed-width text, ship a font in `public/fonts/`, load it with `@font-face` and set `fonts.mono`.

## Story stages

Each story slide is one stage component. The MDX file only names it and sets the click total (`examples/tides-slide/slides/02-two-a-day.mdx`):

```mdx
---
title: Boston gets two high tides a day.
clicks: 2
---
<TideDayStage />
```

This one plays live on the docs site; its stage is `examples/guide-demos/components/demo-pager-stage.tsx`:

```mdx demo="guide-demos/story-stage"
---
title: Runbooks cut the pages that wake people up.
clicks: 2
---

<PagerStage />
```

The stage component holds the copy, the timeline and the drawing. A condensed `examples/tides-slide/components/TideDayStage.tsx`:

```tsx
import { DUR, ink, StoryCard, StoryLayer, StoryLink, StoryStage, useStage } from "@steamfield/decks/kit";
import { useTween } from "@steamfield/decks/motion";

const COPY = [
  { lead: "Water level, hour by hour, for two days.", body: "NOAA prediction for Boston Harbor..." },
  { lead: "High tides arrive 12 h 25 min apart.", body: "That is the average gap..." },
  { lead: "The schedule follows the Moon.", body: "Two tides take 24 hours 50 minutes..." },
];

export function TideDayStage() {
  const line = useRef<LineHandle>(null);
  const rule = useRef<RuleHandle>(null);
  const s = useTween({ dots: 0, chip: 0 });
  const { clicks, copy, beats } = useStage({
    copy: COPY,
    enter: (tl) => {
      rule.current?.addDraw(tl, 0);
    },
    beats: (tl, beat) => {
      beat(0);
      line.current?.addDraw(tl);
      beat(1);
      tl.to(s, { dots: 1, duration: DUR.opacity });
      tl.to(s, { chip: 1, duration: DUR.card });
      beat(2);
    },
  });
  return (
    <StoryStage
      beats={beats}
      click={clicks}
      stage={<g>{/* SVG marks in 1920x1080 coordinates */}</g>}
      overlay={
        <>
          <StoryLayer>
            <InkRule ref={rule} x1={220} x2={1700} y={620} />
          </StoryLayer>
          <h2 className="od-story-head">Boston gets two high tides a day.</h2>
          <StoryLink
            href="https://tidesandcurrents.noaa.gov/stationhome.html?id=8443970"
            label="NOAA CO-OPS, station 8443970"
          />
        </>
      }
      card={<StoryCard lead={copy.lead} body={copy.body} />}
    />
  );
}
```

The tides example has its own small `InkLine`, `InkRule` and `InkChip` (`examples/tides-slide/components/`), to show how a mark adds its own tween to the stage's timeline through a ref. The kit exports full versions of these and the other Ink marks; see the export list in `packages/kit/src/index.ts`.

### `useStage({ copy, enter, beats })`

Runs a stage's animation from the slide's current click.

| Argument | Meaning |
| --- | --- |
| `copy` | One `{ lead, body? }` entry per click state, click 0 first. Needs at least one. |
| `beats` | Builds the click timeline, exactly as the motion package's `useTimeline`: call `beat(0)`, add tweens, `beat(1)`, and so on. The tweens between `beat(n - 1)` and `beat(n)` play on click `n`. |
| `enter` | Optional. Builds an entrance timeline that plays once when the slide is arrived at on click 0, as soon as the slide change lets entrances start. If the next click comes during it, the rest plays in 0.14 s. |

It returns `{ copy, beats, clicks, isActive, playCount, shown }`. `copy` is the entry for the current click, `beats` is `copy.length`, and the rest is what `useScriptedDemo()` returns.

Always set `clicks:` in the slide's frontmatter, because the click count is not read from a stage component. A slide with three copy entries has clicks 0 to 2, so it needs `clicks: 2`.

Keep animated values in `useTween({ ... })` from `@steamfield/decks/motion` and read them in JSX. Use `DUR` for durations and `SETTLE`, `DRAW` or `TRACE` for eases, not raw numbers.

Outside the play view, on a slide that is not active, and when motion is instant, the stage shows the finished state for its click with no animation. The hooks handle this as long as your marks render from the tweened values.

### `StoryStage`

The frame of a story slide: a 16:9 box centered in the slide that holds an SVG stage and an HTML overlay sharing one coordinate system.

| Prop | Meaning |
| --- | --- |
| `stage` | SVG children, drawn in a `0 0 1920 1080` viewBox. |
| `overlay` | HTML laid over the stage: the headline, labels, links, panels. |
| `card` | The prose card, normally a `StoryCard`. |
| `background` | Content behind the frame that fills the whole slide, such as a full-bleed scene. |
| `beats`, `click` | The number of click states and the current one. With more than one beat a progress rail is drawn at the lower left. Pass the values from `useStage`. |
| `fluid` | Let the frame grow wider than 16:9 (up to 12:5) for reflowable HTML and charts. Leave it off for scenes drawn in fixed coordinates. |
| `enterAfterTransition` | By default a stage reached through a slide transition skips its entrance, because the transition already brings it in. With this set, the parts the transition does not animate itself stay hidden during it and enter once it has finished. |
| `className` | Extra classes on the slide root. |

On arriving at click 0 in live motion, the stage fades its parts in, in this order: `.od-story-head` and `.od-enter-a`, then `.od-enter-b`, then the card and `.od-enter-c`, then the progress rail. To make your own overlay element enter with one of these groups, give it that group's class.

Write the headline as `<h2 className="od-story-head">`. The headline and the card stay in place across the `story` transition.

### Units and coordinates

Inside a story slide, size and position in units of the frame, not the window:

| Unit | Is |
| --- | --- |
| `--sw` | 1% of the frame's width: 19.2 stage units. |
| `--sh` | 1% of the frame's height: 10.8 stage units. |
| `--lw` | 1% of the layout width. Equal to `--sw` unless the stage is `fluid`. |

```css
.my-label {
  left: calc(5.7 * var(--lw));
  top: calc(6.2 * var(--sh));
  font-size: calc(1.2 * var(--sw) * var(--deck-text-scale, 1));
}
```

To place an overlay element at a stage coordinate, convert to a percentage of the frame. `STAGE` is `{ width: 1920, height: 1080 }`. `examples/building-for-agents/components/EvidenceTag.tsx`:

```tsx
style={{
  left: `${(x / STAGE.width) * 100}%`,
  top: `${(y / STAGE.height) * 100}%`,
}}
```

The frame ends above the "Created with Decks" credit, so nothing in a stage overlaps it.

### `StoryLayer`

A second full-frame SVG layer, in the same 1920x1080 coordinates, for use inside `overlay`. Use it for marks that must sit above overlay HTML, or on an element with a CSS box. Props: `children`, `className`.

### `StoryCard`

The card of text beside the stage. When `lead` or `body` changes, the old copy cross-fades out and the card's height eases to fit the new copy.

| Prop | Meaning |
| --- | --- |
| `lead` | The card's first line. Required. |
| `body` | Supporting sentence. Optional. |
| `anchor` | `"left"` (default) or `"right"`: which side of the frame it sits on. |
| `hue` | The card's highlight color, a theme hue. Default `"cyan"`. |

```tsx
card={<StoryCard anchor="left" hue="rose" lead={copy.lead} body={copy.body} />}
```

### `StoryCover` and `StoryLink`

`StoryCover` is a cover or closing slide built on `StoryStage`. `examples/tides-slide/slides/01-cover.mdx`:

```mdx demo="guide-demos/story-cover"
<StoryCover brand
  title={<>Tides run on<br />the Moon's clock.</>}
  lede="Why the sea rises twice a day, and why some coasts get far more of it."
  byline={<><span>Drafted by Claude Code</span><span className="od-dim">•</span><span>Edited by Riley Hilliard</span></>}
/>
```

All props are optional:

| Prop | Meaning |
| --- | --- |
| `title`, `lede`, `eyebrow`, `byline` | The cover's text. |
| `children` | Content after the lede. |
| `brand` | Show the theme's brand row. |
| `url` | The address on the brand row. Also shows the row. |
| `head` | Replaces the brand row. |
| `field`, `aside` | Extra overlay content before and after the text frame. |
| `background`, `center`, `enterAfterTransition` | `background` and `enterAfterTransition` are as on `StoryStage`; `center` centers the text block vertically. |

`examples/building-for-agents/components/CloseStage.tsx` uses `field`, `head` and a QR code in `byline`.

`StoryLink` is a source link pinned to the frame. Props: `href`, `label` (defaults to the URL without its scheme), `opacity`.

## `useScriptedDemo()`

Use this hook in a component that plays something each time its slide is shown. It returns:

| Field | Meaning |
| --- | --- |
| `clicks` | The click this slide instance renders at. |
| `isActive` | True on the current slide in the play view. |
| `playCount` | How many times the slide has become active. Use it as a `key` or an effect dependency to restart a demo on each visit. |
| `shown(at)` | `clicks >= at`. |

```tsx
const { playCount, shown } = useScriptedDemo();
return shown(1) ? <Terminal key={playCount} /> : null;
```

`useStage` returns the same four fields, so a stage rarely needs to call this itself.

## `OpenChart` and chart themes

`OpenChart` renders an OpenChart spec (`@opendata-ai/openchart-react`) inside a slide. It fills its parent, so give the parent a size.

| Prop | Meaning |
| --- | --- |
| `spec` | A chart or layer spec. |
| `onMarkHover`, `onMarkLeave` | Passed through to the chart. |

The chart animates in when its slide is arrived at on click 0 in the play view, and renders with animation off everywhere else. It is always drawn in dark mode.

The chart draws at screen size, not canvas size, so font sizes in a spec are screen pixels and have to be multiplied by the frame scale. These exports help:

- `useFrameScale()` returns the frame scale.
- `scaleChartTheme(theme, scale)` applies it to a chart theme's font sizes and axis spacing.
- `slideChartTheme` is a chart theme that reads its colors and fonts from the installed kit theme.
- `slideChartAnimation` is the entrance timing for slides.

A stage that draws one chart from a module-level `SPEC`, colored with a module-level `DATA = ink("cyan", 2)`:

```tsx
const scale = useFrameScale();
const chartSpec = useMemo<ComponentProps<typeof OpenChart>["spec"]>(() => {
  const base = scaleChartTheme(slideChartTheme, scale);
  return {
    ...SPEC,
    data: [...(SPEC.data ?? [])],
    theme: { ...base, colors: { ...base.colors, categorical: [DATA] } },
    animation: slideChartAnimation,
  };
}, [scale]);

// in the overlay:
<div className="oc-chart" style={place(CHART)}>
  <OpenChart spec={chartSpec} />
</div>
```

A whole slide that defines its chart inline, playing live on the docs site:

```mdx demo="guide-demos/open-chart" lines="|37-39"
import { useMemo } from "react";
import { ink, OpenChart, scaleChartTheme, slideChartAnimation, slideChartTheme, theme, useFrameScale } from "@steamfield/decks/kit";
import { HOURLY_PAGES } from "../data/demo-hourly-pages";

export function HourlyPagesChart() {
  const scale = useFrameScale();
  const spec = useMemo(() => {
    const { fonts } = slideChartTheme;
    const base = scaleChartTheme({ ...slideChartTheme, fonts: { ...fonts, sizes: { ...fonts.sizes, axisTick: 28, body: 26 } } }, scale);
    return {
      mark: { type: "line", point: true, interpolate: "monotone" },
      data: HOURLY_PAGES,
      encoding: {
        x: { field: "hour", type: "ordinal", sort: null },
        y: { field: "pages", type: "quantitative", scale: { domain: [0, 6] }, axis: { title: "Pages per hour", tickCount: 4 } },
      },
      legend: { show: false },
      responsive: false,
      watermark: false,
      theme: { ...base, colors: { ...base.colors, categorical: [ink("cyan", 3)], axis: theme().text.secondary } },
      animation: slideChartAnimation,
    };
  }, [scale]);
  return (
    <div style={{ width: "100%", height: 440 }}>
      <OpenChart spec={spec} />
    </div>
  );
}

<Cover>
  <p className="od-h2">Night pages peak in the hour after the deploy.</p>
  <div style={{ width: "100%" }}>
    <HourlyPagesChart />
    <p className="od-caption">Pages per hour over four weeks; the deploy runs at midnight. Illustrative figures.</p>
  </div>
  <Step at={1} as="p" enter="rise" className="od-lede">
    The nightly deploy moves to 2 p.m. next sprint.
  </Step>
</Cover>
```

Use `useFrameScale()` only for values passed to `OpenChart`. Anything drawn in ordinary slide CSS or SVG is already scaled with the canvas.

`slideChartTheme` needs an installed theme, so the deck must call `installTheme` in `setup.ts`.

## `ChartSteps`

A chart whose data changes per click, for example one that shows 2019, then adds 2024, then highlights the leader. The marks move to their new values through OpenChart's update animation, and the chart does not enter again.

```mdx
---
clicks: 3
---

import { ChartSteps } from "@steamfield/decks/kit";
import { series } from "../data/regions";

<ChartSteps specs={series} at={1} />
```

The demo below plays on the docs site. It passes the frame scale to the function that builds its specs, so the chart's fonts stay in proportion in the small player:

```mdx demo="guide-demos/chart-steps"
---
clicks: 2
---

import { ChartSteps, useFrameScale } from "@steamfield/decks/kit";
import { monthlyPages } from "../data/demo-monthly-pages";

<Cover>
  <p className="od-h2">Night pages fell once runbooks shipped.</p>
  <div style={{ width: "100%", height: 560 }}>
    <ChartSteps specs={monthlyPages(useFrameScale())} at={1} />
  </div>
  <p className="od-caption">Night pages per month, July to December. Illustrative figures.</p>
</Cover>
```

`specs[0]` shows before click `at`, `specs[1]` on click `at`, and `specs[i]` on click `at + i - 1`. The last spec stays for any later click.

An inline array is counted into the slide's click total (`at + specs.length - 2`). Specs imported from a data module are not, so set `clicks` in the frontmatter.

Keep the mark type the same across specs, and the fields and types of the x, y, colour and key encodings. If they differ, `ChartSteps` throws and names the two specs. Give each datum a stable `key` so its mark can be followed from one spec to the next. Bars ignore `key` and are matched by category and colour.

The chart animates when you go one click forward or back. A jump, instant motion and every view other than the play view show the target spec directly. OpenChart itself also skips the animation in these cases:

- during the entrance
- under reduced motion
- for marks it cannot tween (ticks)
- when scale types or transforms change
- past 500 SVG marks

## `Scene3D`

A three.js scene whose camera and objects move on the slide's clicks. `examples/motion/components/SceneOrbit.tsx`, trimmed:

```tsx
import { Scene3D } from "@steamfield/decks/kit";
import { duration, ease } from "@steamfield/decks/motion";
import type { ComponentProps } from "react";

const setup: ComponentProps<typeof Scene3D>["setup"] = ({ three, scene, camera }, tl, beat) => {
  const cube = new three.Mesh(new three.BoxGeometry(1.4, 1.4, 1.4), new three.MeshStandardMaterial());
  scene.add(cube, new three.AmbientLight("white", 1.2));
  camera.position.z = 12;
  beat(0);
  tl.to(camera.position, { z: 8, duration: duration.base, ease: ease.settle });
  beat(1);
  return () => {
    cube.geometry.dispose();
    cube.material.dispose();
  };
};

export function SceneOrbit() {
  return (
    <div style={{ height: 600 }}>
      <Scene3D label="A cube seen up close" setup={setup} poster={<CubePoster />} />
    </div>
  );
}
```

This slide plays live on the docs site; its `setup` and poster are in `examples/guide-demos/components/demo-rack-scene.tsx`:

```mdx demo="guide-demos/scene-3d"
<Cover>
  <p className="od-h2">Checkout is the service that wakes people up.</p>
  <RackScene />
</Cover>
```

`Scene3D` takes three props:

- `setup({ three, scene, camera }, tl, beat)` builds the scene and its timeline. `three` is the three.js module, and `tl` and `beat` work as in `useTimeline` (see [motion.md](motion.md#usetimelinebuild-deps)): call `beat(0)` first, and the tweens between `beat(n - 1)` and `beat(n)` play on click `n`. The scene is drawn on every timeline update. Return a cleanup that disposes what you created; `Scene3D` disposes the renderer itself.
- `poster` is shown wherever the scene does not run: the presenter window, the overview, print, an inactive slide, instant motion, and a browser without WebGL 2 (which also logs a warning naming the slide). It is usually an SVG. Draw it as the scene looks at its last beat.
- `label` is the accessible name of the scene, which has the `img` role.

When you use it:

- Give the parent a size, because the scene fills it.
- Set `clicks:` to the last beat. The steps inside `setup` are not counted.
- Define `setup` outside the component. It is read once each time the scene starts running live, so a new function on each render does not rebuild the scene.

three.js loads the first time a scene runs live, and `window.__deck.settled()`, which resolves when the deck has stopped moving, waits for it.

## Stylesheet

A deck that names no theme imports `@steamfield/decks/kit/styles.css` at the top of its `styles/index.css`, as in [Setup](#setup). The stylesheet has everything the components need: the Inter font, a small reset scoped to slides, the `od-*` classes, the story frame and marks, and the `story` transition. A deck that names a theme already has all of this and must not import it ([themes.md](themes.md)).

Put your own rules after the import. `examples/building-for-agents/styles/index.css` imports it first and then restyles the headline, the cover and the card with the theme's variables.

The examples use these classes from it: `od-story-head` (stage headline), `od-stage-label` (SVG label text), `od-mono` (monospace text), `od-dim` (de-emphasized text), and `od-enter-a`, `od-enter-b` and `od-enter-c` (entrance groups).

Every `font-size` in the stylesheet is multiplied by the viewer's text scale. Write yours the same way: `calc(<size> * var(--deck-text-scale, 1))`.

## `story` transition

Set `transition: "story"` in `deck.config.ts`, or on one slide's frontmatter. It needs the kit stylesheet.

Between two slides the frame cross-fades while the new slide drifts a short way into place, downward going forward and upward going back. This takes 600ms going forward and 300ms going back (600ms both ways in a deck with `motion: "classic"`).

The headline (`.od-story-head`) and the card (`.od-story-card`) stay where they are and cross-fade in place, so consecutive story slides look like one picture changing. If the previous slide has no headline or card, they rise in with the frame, the card slightly after the headline.

Two story slides play live across the transition on the docs site (`examples/guide-demos/slides/91-story-transition-from.mdx` and `92-story-transition.mdx`). The first one sets it:

```mdx demo="guide-demos/story-transition-from..story-transition"
---
title: In July, most alerts had no runbook.
clicks: 1
transition: story
---

<CoverageJulyStage />
```

The transition only plays in the play view with live motion. With instant motion, or in the presenter window, slides change with a cut.
