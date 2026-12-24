# Slide recipes

These need a Decks version newer than 1.1.0, which added `ChartSteps`, the MDX `Camera` component
and the `rise` and `iris` presets. Paste one complete MDX block into a file under `slides/` in a
conventional `decks new` deck. The snippets use the scaffold’s kit theme and stylesheet and
include their own demo content. In the Decks repository, `bun run decks dev recipes` serves them
as a deck.

## Big number

Use this when one measured quantity carries the argument. Show a comparison or a range when the audience needs a benchmark or needs to see uncertainty.

~~~~mdx
---
title: The median wait exceeds half an hour.
---

<div className="od-slide">
  <h1 className="od-h2">The median wait exceeds half an hour.</h1>
  <Step at={1}>
    <div style={{ display: "flex", alignItems: "baseline", gap: 40 }}>
      <span className="od-title" style={{ fontSize: "calc(560px * var(--deck-text-scale, 1))", color: "var(--od-cyan)" }}>
        <CountUp at={1} to={42} />
      </span>
      <span className="od-title">minutes</span>
    </div>
  </Step>
  <small className="od-caption">Demo data · Median wait before routing</small>
</div>
~~~~

## Ranked bars

Use this when the audience needs to compare several categories and then focus on the leader. Show the complete chart on arrival when the group needs the full ranking to make sense of the first point.

~~~~mdx
---
title: West handles the most requests.
clicks: 2
---

import { ChartSteps, ink, scaleChartTheme, slideChartTheme, theme, useFrameScale } from "@steamfield/decks/kit";

export function RankedBars() {
  const scale = useFrameScale();
  const rows = [
    { desk: "West", requests: 84 },
    { desk: "North", requests: 60 },
    { desk: "East", requests: 36 },
  ];
  const labelColor = theme().text.secondary;
  const specs = [rows.slice(1), rows, rows].map((data, click) => ({
    mark: "bar",
    data,
    encoding: {
      x: { field: "requests", type: "quantitative", scale: { domain: [0, 100] }, axis: { labelColor, tickCount: 5 } },
      y: {
        field: "desk",
        type: "nominal",
        sort: null,
        scale: { domain: rows.map(({ desk }) => desk), reverse: true },
        axis: { labelColor, values: data.map(({ desk }) => desk) },
      },
      key: { field: "desk", type: "nominal" },
      color: {
        condition: { test: { field: "desk", equal: rows[0].desk }, value: ink(click === 2 ? "cyan" : "slate", 3) },
        value: ink("slate", 3),
      },
    },
    legend: { show: false },
    responsive: false,
    watermark: false,
    labels: { density: "all", placement: "outside", fontSize: 38 * scale },
    theme: scaleChartTheme({
      ...slideChartTheme,
      fonts: { ...slideChartTheme.fonts, sizes: { ...slideChartTheme.fonts.sizes, axisTick: 52 } },
    }, scale),
    animation: { enter: false, update: true },
  }));

  return (
    <div style={{ width: "100%", height: 600 }}>
      <ChartSteps specs={specs} at={1} />
    </div>
  );
}

<div className="od-slide">
  <h1 className="od-h2">West handles the most requests.</h1>
  <RankedBars />
  <small className="od-caption">Demo data · Requests by desk during the pilot</small>
</div>
~~~~

## Before and after

Use this when two states share a frame of reference and the audience needs to see what changed. Take a sequence of three or more states through a timeline. The `rise` override applies to the boundary with the next slide. Keep it if the next slide continues the sequence.

~~~~mdx
---
title: Routing rules give each request an owner.
transition: rise
---

<TwoCol align="center">
  <div>
    <h1 className="od-title">Routing rules give each request an owner.</h1>
    <h2 className="od-h3" style={{ marginTop: 96 }}>Before</h2>
    <p className="od-body">A dispatcher manually picks a queue.</p>
  </div>
  <Step at={1}>
    <h2 className="od-h3">After</h2>
    <p className="od-body">The rules assign an owner at intake.</p>
  </Step>
</TwoCol>
~~~~

## Timeline

Use this when the order of a few dated events explains an outcome. Use a time-scaled chart when the gaps between events are part of the evidence. The `iris` override plays into the next slide in the fixture, where the dispatcher’s quote is revealed.

~~~~mdx
---
title: The pilot ended manual sorting.
transition: iris
---

export function Milestone({ date, children }) {
  const label = new Intl.DateTimeFormat("en-US", {
    month: "short", day: "numeric", timeZone: "UTC",
  }).format(new Date(date));

  return (
    <div style={{ display: "grid", gridTemplateColumns: "6ch 1fr", gap: 48, paddingBlock: 20, fontSize: "calc(76px * var(--deck-text-scale, 1))" }}>
      <time className="od-mono" dateTime={date} style={{ color: "var(--od-cyan)" }}>{label}</time>
      <span>{children}</span>
    </div>
  );
}

<div className="od-slide">
  <h1 className="od-h2">The pilot ended manual sorting.</h1>
  <Steps from={1} className="od-h3">
    <Milestone date="2025-04-07">Pilot opened.</Milestone>
    <Milestone date="2025-04-14">West joined.</Milestone>
    <Milestone date="2025-04-21">Rules went live.</Milestone>
    <Milestone date="2025-04-28">Manual sorting ended.</Milestone>
  </Steps>
  <small className="od-caption">Demo data · Dispatch pilot milestones</small>
</div>
~~~~

## Quote

Use this when a speaker’s wording is itself evidence. Highlight a single phrase after the room has had time to read it. Paraphrase in your own voice when the exact wording adds little.

~~~~mdx
---
title: Dispatchers need to see who owns the next request.
---

<div className="od-slide">
  <h1 className="od-h3">Dispatchers need to see who owns the next request.</h1>
  <figure style={{ margin: "auto 0" }}>
    <blockquote className="od-title" style={{ margin: 0, fontSize: "calc(132px * var(--deck-text-scale, 1))" }}>
      “Show me <Highlight at={1}>who goes next</Highlight>.”
    </blockquote>
    <figcaption className="od-caption" style={{ marginTop: 56 }}>
      Demo data · Dispatcher in a simulated handoff
    </figcaption>
  </figure>
</div>
~~~~

## Three-step process

Use this when consecutive actions each need a moment of explanation. Show actions together when the audience can perform them in any order.

~~~~mdx
---
title: Dispatch confirms the owner before handoff.
---

# Dispatch confirms the owner before handoff.

<Steps from={1}>
  <ol>
    <li>Read the request.</li>
    <li>Pick a route.</li>
    <li>Confirm the owner.</li>
  </ol>
</Steps>
~~~~

## Diagram tour

Use this when the audience needs the whole diagram for orientation and separate views to read its details. Use a static diagram when all labels are already readable at presentation distance.

~~~~mdx
---
title: Every request passes through a routing desk.
---

<div className="od-slide">
  <h1 className="od-h2">Every request passes through a routing desk.</h1>
  <div role="region" aria-label="Routing diagram" style={{ width: 1288, height: 672, background: "var(--od-surface)" }}>
    <Camera at={1} stops={[
      { x: 644, y: 336, zoom: 1 },
      { x: 336, y: 210, zoom: 1.35 },
      { x: 644, y: 336, zoom: 1.35 },
      { x: 952, y: 476, zoom: 1.35 },
    ]}>
      <svg width="1288" height="672" viewBox="0 0 920 480" role="img" aria-label="Request flow from intake to dispatch" style={{ display: "block" }}>
        <desc>Web and phone requests meet at intake, pass through the routing desk, and leave dispatch in the general or priority queue.</desc>
        <g fill="none" stroke="var(--od-text-muted)" strokeWidth="3">
          <path d="M60 65V105H240V115M60 225V195H240V185M340 150H370V240H395M525 240H555V340H580M780 340H820V265H860M780 340H820V415H860" />
        </g>
        <g fill="var(--od-canvas)" stroke="var(--od-cyan-soft)" strokeWidth="3">
          <rect x="140" y="115" width="200" height="70" rx="12" />
          <rect x="395" y="195" width="130" height="90" rx="12" />
          <rect x="580" y="305" width="200" height="70" rx="12" />
        </g>
        <g fill="var(--od-text)" textAnchor="middle" dominantBaseline="central" style={{ fontSize: "calc(42px * var(--deck-text-scale, 1))" }}>
          <text x="240" y="150">Intake</text>
          <text x="460" y="240">Rules</text>
          <text x="680" y="340">Dispatch</text>
        </g>
        <g fill="var(--od-text)" textAnchor="middle" dominantBaseline="central" style={{ fontSize: "calc(30px * var(--deck-text-scale, 1))" }}>
          <text x="60" y="48">Web</text>
          <text x="60" y="245">Phone</text>
          <text x="860" y="247">Priority</text>
          <text x="860" y="435">General</text>
        </g>
      </svg>
    </Camera>
  </div>
</div>
~~~~

## Code walkthrough

Use this when successive edits to the same snippet explain a change in behavior. Put two independent implementations side by side for direct comparison.

~~~~mdx
---
title: Urgent requests take the priority route.
---

<div className="od-slide">
  <h1 className="od-h2">Urgent requests take the priority route.</h1>
  <div style={{ width: "100%" }}>

````md magic-move "route.ts"
```ts
const queue = "general";
```

```ts {1}
const queue = request.urgent ? "priority" : "general";
```

```ts {all}
const queue = request.urgent ? "priority" : "general";
dispatch(queue, request);
```
````

  </div>
</div>
~~~~
