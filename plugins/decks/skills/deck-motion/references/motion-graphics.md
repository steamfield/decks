# Motion graphics on clicks

## Draw an eclipse

The audience should see why a bright rim appears. Hold the Sun still.
Start the Moon just touching it, stop in the middle to discuss the corona,
then let the crescent open on the opposite side. Keep the title fixed so
the viewer has a reference even at the darkest point.

Use a deck with the kit stylesheet and theme installed (see the installed
`docs/kit.md`). Save this as `components/Eclipse.tsx`.

```tsx
import { duration, ease, useTimeline, useTween } from "@steamfield/decks/motion";

export function Eclipse() {
  const sky = useTween({ x: -456, rays: 0 });
  useTimeline((tl, beat) => {
    const drift = { duration: duration.long, ease: ease.heavy };
    beat(0);
    tl.fromTo(sky, { x: -456 }, { x: 0, ...drift });
    tl.fromTo(sky, { rays: 0 }, { rays: 1, duration: duration.slow, ease: ease.land },
      duration.base + duration.quick);
    beat(1);
    tl.fromTo(sky, { x: 0 }, { x: 456, ...drift, immediateRender: false });
    tl.fromTo(sky, { rays: 1 }, {
      rays: 0, duration: duration.slow, ease: ease.heavy, immediateRender: false,
    }, "<");
    beat(2);
  }, [sky]);

  const corona = Array.from({ length: 240 }, (_, i) => {
    const angle = i * Math.PI / 120;
    const length = i % 2 ? 0 : i % 10 ? 48 : 104;
    const r = 226 + length * sky.rays;
    return `${i ? "L" : "M"}${r * Math.cos(angle)} ${r * Math.sin(angle)}`;
  }).join(" ");

  return (
    <svg viewBox="-900 -480 1800 960" width="100%" role="img"
      aria-label="The Moon crosses the Sun, exposing the corona at totality">
      <text fontFamily="system-ui" x="-790" y="-330" fill="var(--od-text)" fontSize="66">Solar eclipse</text>
      <g fill="var(--od-amber)">
        <path d={corona + "Z"} />
        <circle r="230" />
      </g>
      <circle cx={sky.x} r="226" fill="var(--od-canvas)" />
    </svg>
  );
}
```

Use this slide in `slides/01-eclipse.mdx`. The compiler cannot see the labels
inside the component.

```mdx
---
title: Solar eclipse
clicks: 2
---

<Eclipse />
```

## Read the timing

- The radii add up to 456. Starting at −500 wastes the first 44 units
  moving a dark disc across a matching background. At −456 the first
  movement takes a bite out of the Sun.
- The corona is one serrated outline. Its tips grow 440 ms into the
  900 ms crossing and finish 140 ms after the Moon stops. Keep those
  tips joined to the rim as you change the radii.
- On the second click, `"<"` starts the retreat of the rays with the
  departing Moon. Appending it would leave a halo around the full Sun.
  Both second-leg tweens use `immediateRender: false` so building them
  cannot write the middle pose over the opening frame.

Run `decks inspect <deck> --motion --slide 1` and
`decks film <deck> 1 --out eclipse` with your deck name. Look for a full
disc, a shrinking crescent and a thin continuous rim. Check that the
second crescent faces the other way. Film again with `--back` in a
different directory. [Press early](checking-motion.md#interrupt-the-move)
while the first crescent is still wide. The Moon should pass through
centre without teleporting there.

## Adapt a template

Read “Write a custom template” in the installed `docs/motion-templates.md`.
Copy the closest source from `docs/motion-templates/` into a subdirectory
of the deck's `components/`. Follow relative imports recursively, including
CSS modules and types. Preserve the directory structure. Keep public package
imports as shipped. Rename the component and set the slide's click total.

For masked type, start with `title-reveal.tsx`. Split the heading in a layout
effect before `useTemplateMotion`, save the split in a ref and revert it in
cleanup. Keep punctuation attached to its word as in `quote-card.tsx`.
With `useTemplateMotion`, an entrance at zero plays on arrival. A positive
`at` puts it on that click. Each following builder adds one click. Check
the [entrance and beat interaction](motion.md#react-stage-construction).

## Use another engine

For Web Animations, read the current painted transform before cancelling
the old animation. Set the underlying style to the destination, then animate
from the sampled transform to it. On a second press sample again. On a jump,
an inactive view or instant motion, cancel and paint the local click directly.
Cancel outstanding animations on cleanup. Finite Web Animations participate
in settlement automatically.

For a canvas, keep the last painted coordinates and retarget from there.
Register a busy predicate with `registerSettleProbe` from `@steamfield/decks`
for the lifetime of the component. Mark it busy before requesting a frame
and clear it after painting the exact destination. On cleanup cancel the frame
and unregister the probe. See “Custom motion” and “window.__deck.settled()”
in `docs/motion.md`. Film the pixels even with a clean report.
