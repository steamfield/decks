# Canvas

Design every slide for a 1920x1080 canvas and write sizes in pixels of that canvas. The framework scales the canvas to fit the window.

For example, `font-size: 40px` is 40 of the design's 1080 vertical pixels on any screen.

## Scaling

The canvas is scaled so the 1920x1080 design area fits the window. If the window has a different shape, the canvas gets wider or taller to fill it, so there are never black bars.

```
scale  = min(windowWidth / 1920, windowHeight / 1080)
width  = windowWidth / scale
height = windowHeight / scale
```

| Window | Scale | Canvas size in design pixels |
| --- | --- | --- |
| 1920 x 1080 | 1 | 1920 x 1080 |
| 960 x 540 | 0.5 | 1920 x 1080 |
| 1600 x 1200 (4:3) | 0.833 | 1920 x 1440 |
| 2560 x 1080 (21:9) | 1 | 2560 x 1080 |

A slide always gets at least 1920x1080, and only one dimension can be larger than that. On a 4:3 projector, it gets 360 extra pixels of height to use or leave empty.

<!-- demo: canvas-fit -->

Slides scale the same way in the play view, the presenter's two boxes and each overview tile. The presenter's boxes use the audience window's aspect ratio, so the speaker sees each slide in the same shape as the audience does.

To design for a different size, set `canvas` in `deck.config.ts` (see [config.md](config.md)).

## CSS variables

The scaled element, called the frame, sets four variables that slide CSS can read.

| Variable | Value |
| --- | --- |
| `--deck-w` | Canvas width in design pixels (1920 or more). |
| `--deck-h` | Canvas height in design pixels (1080 or more). |
| `--deck-scale` | The scale factor applied to the canvas. |
| `--deck-text-scale` | The viewer's text size multiplier, 1 by default. |

The values have no unit, so add one with `calc`:

```css
.full-bleed {
  width: calc(var(--deck-w) * 1px);
  height: calc(var(--deck-h) * 1px);
}

/* One screen pixel wide at any window size. */
.hairline {
  border-top: calc(1px / var(--deck-scale)) solid currentColor;
}
```

The frame is also a CSS size container, so `cqw` and `cqh` are 1% of the canvas width and height. Use them where a slide would otherwise use `vw` and `vh`, which measure the window and not the canvas.

The main frame of a view has the id `deck-frame`.

Each slide also has `--deck-credit-space`, the height of the strip along the bottom edge that holds the "Created with Decks" credit. It is `0px` when the credit is off. The built-in layouts keep their content above the strip. If you position something against the bottom edge, add the variable to its offset:

```css
.footer-note {
  position: absolute;
  bottom: calc(24px + var(--deck-credit-space, 0px));
}
```

## `useSlideScale()`

`useSlideScale()` from `@steamfield/decks` returns the same scale factor in JavaScript. It returns 1 outside a frame.

You need it only when code measures or draws in screen pixels. `getBoundingClientRect()` returns screen pixels, and a canvas or chart library that sizes itself from its container sees the scaled size. Divide a measurement by the scale to get design pixels.

```tsx
import { useSlideScale } from "@steamfield/decks";

export function Measured() {
  const scale = useSlideScale();
  // rect.width / scale is the width in design pixels
}
```

Ordinary CSS inside a slide doesn't need the hook, because it is written in design pixels and scaled with everything else. For working uses, see `examples/building-for-agents/layers/above.tsx` and the kit's `OpenChart`.

## Other aspect ratios

The framework positions each slide root with `inset: 0`, so a slide always fills its frame. Your layout decides how to use a canvas larger than 1920x1080:

- Use flex or grid so the layout takes up the extra space. A centered block stays centered at 4:3 and 21:9, and a two-column grid gets wider columns on a wider canvas.
- Size full-slide elements with `width: 100%; height: 100%` or `inset: 0`, not `1920px` by `1080px`. A fixed-size background leaves a strip uncovered on a taller or wider canvas.
- To place something near an edge, use `position: absolute` and measure from that edge with `left`, `right`, `top` or `bottom`. On a 21:9 screen, `right: 120px` is near the right edge and `left: 1700px` is not.
- The built-in layouts (`Center`, `Cover`, `Section`, `TwoCol`, `ImageSide`) already behave this way.
- A scene that only makes sense at 16:9 (an SVG drawn in fixed coordinates) should sit in a centered 16:9 box inside the slide. The kit's `StoryStage` does that; see [kit.md](kit.md).

Set slide padding on the slide root, as `examples/basic` and `examples/motion` do. This is from `examples/basic/styles/index.css`:

```css
[data-deck-slide] {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  padding: 96px 120px;
  font-size: calc(40px * var(--deck-text-scale, 1));
}
```

To check a layout, resize the browser window to a 4:3 and a 21:9 shape and look at each slide.

## Text size

Write every `font-size` in slide CSS like this:

```css
h1 {
  font-size: calc(96px * var(--deck-text-scale, 1));
}
```

This lets a viewer change the text size with Cmd/Ctrl and `+`, `-` or `0`. A `font-size` written as a bare `40px` ignores those keys.

Each press of `+` or `-` multiplies or divides `--deck-text-scale` by 1.1, between 0.5 and 2.5, and `0` restores 1. The framework handles these keys itself because the canvas is scaled to fit, so the browser's own zoom would not make slide text larger.

Do the same with every other unit:

```css
.caption {
  font-size: calc(1.2cqw * var(--deck-text-scale, 1));
}
```

For an inline style or an SVG attribute, put the size in a class so it can use `calc`, or use an inline `style={{ fontSize: "calc(24px * var(--deck-text-scale, 1))" }}`.

Some details:

- Only text grows. Boxes, padding and images keep their size, so a tightly packed slide overflows after a step or two. Flex and grid layouts have more room for larger text than fixed heights do.
- The fallback `, 1` keeps the rule valid where the variable is not set.
- The kit's stylesheet and the framework's fenced code blocks already scale this way.
- The chosen size is stored per deck in the browser and applies to every window of that deck. See [presenting.md](presenting.md).
