/**
 * A themed deck whose own stylesheet and inline styles place every part and shape, so these tests do
 * not depend on how the theme looks.
 */
import { cp, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import type { Locator, Page } from "@playwright/test";
import { test as base } from "./deck.fixture";

/** Slide numbers by what each slide is for. */
export const slides = {
  opening: 1,
  rail: 2,
  bare: 3,
  aside: 4,
  secondRail: 5,
  entrance: 6,
  growing: 7,
  lateFont: 8,
  oldClaim: 9,
  newClaim: 10,
  steps: 11,
  agenda: 12,
  processFlow: 13,
  lineTrend: 14,
  columnGrowth: 15,
  wrapped: 16,
};

/** Where the shape stands on each slide, in canvas pixels. On a rail it follows the current stop. */
export const places = {
  opening: { x: 100, y: 100, width: 300, height: 300 },
  stop: (index: number) => ({ x: 130 + 500 * index, y: 400, width: 80, height: 80 }),
  aside: { x: 1200, y: 700, width: 200, height: 200 },
};

const kitImport = 'import { DataTemplate, MotionTemplate } from "@steamfield/decks/kit";';

const files = {
  "package.json": '{"private":true,"type":"module"}',
  "deck.config.ts": 'export default { title: "Theme test" };',
  "theme.json": '{"extends":"spot"}',
  // The id outranks any rule a theme can write for a kind of slide.
  "styles/index.css": `
@font-face { font-family: Late; src: url("/late.woff2"); font-display: swap; }
@keyframes arrive { from { translate: -600px 300px; transform: scale(2); } }
#deck-frame [data-deck-slide] > [data-deck-shape] {
  display: block; width: 80px; height: 80px; background: rgb(0, 0, 255); border-radius: 0;
  left: var(--deck-current-x, 1500px); top: var(--deck-current-y, 900px);
}
#deck-frame [data-deck-slide="1"] > [data-deck-shape] { left: 100px; top: 100px; width: 300px; height: 300px; }
#deck-frame [data-deck-slide="3"] > [data-deck-shape] { display: none; }
#deck-frame [data-deck-slide="4"] > [data-deck-shape] {
  left: 1200px; top: 700px; width: 200px; height: 200px; --deck-shape-away: 0 600px;
}`,
  "components/Rail.tsx": `
import { useSlide } from "@steamfield/decks";
const box = (left, top, width, height) => ({ position: "absolute", left, top, width, height });
/** Three stops 500 pixels apart, the second with a marker of no width, and a figure until the last. */
export function Rail() {
  const { clicks } = useSlide();
  return (
    <div style={{ ...box(80, 280, 1700, 400), border: "20px solid #333" }}>
      {["Read", "Tag", "Reply"].map((label, index) => (
        <div key={label} data-deck-part="item" aria-current={index === clicks} style={box(500 * index, 100, 300, 100)}>
          <span data-deck-part="marker" style={box(30, 0, index === 1 ? 0 : 60, 60)} />
          {label}
        </div>
      ))}
      {clicks < 2 && <strong data-deck-part="value" style={box(700, 300, 200, 60)}>42</strong>}
    </div>
  );
}`,
  "components/Growing.tsx": `
import { useState } from "react";
export function Growing() {
  const [height, setHeight] = useState(100);
  return (
    <>
      <button type="button" onClick={() => setHeight(500)} style={{ display: "block", flex: "none", height }}>Grow</button>
      <div data-deck-part="value" style={{ width: 200, height: 60 }}>42</div>
    </>
  );
}`,
  "slides/01-opening.mdx": "Opening",
  "slides/02-rail.mdx": "---\nclicks: 2\n---\n\n<Rail />",
  "slides/03-bare.mdx": "Nothing drawn",
  "slides/04-aside.mdx": "---\ntransition: cut\n---\n\nAside",
  "slides/05-second-rail.mdx": "---\nclicks: 2\n---\n\n<Rail />",
  "slides/06-entrance.mdx": `<div data-deck-part="title" style={{ position: "absolute", left: 900, top: 200, width: 400, height: 100, animation: "arrive 1s 1s paused both" }}>Still on its way</div>`,
  "slides/07-growing.mdx": "<Growing />",
  "slides/08-late-font.mdx": `<div style={{ position: "absolute", left: 100, top: 100, width: 1700, height: 300 }}><span data-deck-part="title" style={{ position: "absolute", left: 0, top: 0, whiteSpace: "nowrap", font: "160px/1 Late, monospace" }}>Illinois lilies</span></div>`,
  "slides/11-steps.mdx": `<Step at={0} as="p" data-deck-part="support">One step</Step>

<Steps from={0} data-deck-part="items"><span>First</span><span>Second</span></Steps>

<Steps from={0} data-deck-part="items"><ul data-deck-part="list"><li>Alpha</li><li>Beta</li></ul></Steps>

<Steps from={0}><ul data-deck-part="items"><li>Gamma</li><li>Delta</li></ul></Steps>

<Stagger at={0} as="ul" data-deck-part="items"><span>North</span><span>South</span></Stagger>`,
  "slides/12-agenda.mdx": `${kitImport}

<MotionTemplate template="agenda" items={["Read", "Tag", "Reply"]} current={2} />`,
  "slides/13-process-flow.mdx": `${kitImport}

<MotionTemplate template="process-flow" steps={["Read", "Tag", "Reply"]} />`,
  "slides/14-line-trend.mdx": `${kitImport}

<DataTemplate template="line-trend" source="Test" x={["Jan", "Feb", "Mar"]} series={[{ label: "Chat", values: [12, 20, 52] }, { label: "Email", values: [58, 40, 33] }]} />`,
  "slides/15-column-growth.mdx": `${kitImport}

<DataTemplate template="column-growth" source="Test" columns={[{ label: "2023", value: 40 }, { label: "2024", value: 55 }, { label: "2025", value: 90 }]} />`,
  // What decks new writes.
  "slides/16-wrapped.mdx": `<div className="od-slide">
  <h1 className="od-h2">One claim</h1>
  <ul className="od-body"><li>One point</li></ul>
</div>`,
  // The wrappers stop short of the frame, so only their parts make a transition open them.
  "slides/09-old-claim.mdx": `<div aria-label="Old wrapper" style={{ position: "absolute", inset: 40 }}><h1 data-deck-part="title" style={{ position: "absolute", left: 100, top: 100, margin: 0, "--od-text": "rgb(255, 0, 0)", fontSize: 160, lineHeight: 1 }}>Old claim</h1></div>`,
  "slides/10-new-claim.mdx": `<div aria-label="New wrapper" style={{ position: "absolute", inset: 40 }}><h1 data-deck-part="title" style={{ position: "absolute", left: 100, top: 100, margin: 0, "--od-text": "rgb(0, 255, 0)", fontSize: 160, lineHeight: 1 }}>New claim</h1><div data-deck-part="panel" aria-label="Panel" style={{ position: "absolute", left: 100, top: 500 }}><div data-deck-part="label">Inside the panel</div></div></div>`,
};

async function writeDeck(dir: string) {
  for (const [file, content] of Object.entries(files)) {
    await mkdir(dirname(join(dir, file)), { recursive: true });
    await writeFile(join(dir, file), content);
  }
  await mkdir(join(dir, "public"));
  await cp(
    resolve("packages/kit/src/themes/spot/fonts/hanken-grotesk-latin.woff2"),
    join(dir, "public/late.woff2"),
  );
  await mkdir(join(dir, "node_modules/@steamfield"), { recursive: true });
  await symlink(resolve("packages/decks"), join(dir, "node_modules/@steamfield/decks"), "dir");
}

export const test = base.extend<object, { themeURL: string }>({
  themeURL: [
    async ({ deckServer }, use) => {
      await mkdir(resolve(".tmp"), { recursive: true });
      const dir = await mkdtemp(resolve(".tmp/theme-"));
      try {
        await writeDeck(dir);
        const server = await deckServer(dir);
        try {
          await use(server.url);
        } finally {
          await server.close();
        }
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    },
    { scope: "worker" },
  ],
  // One canvas pixel is one page pixel.
  viewport: { width: 1920, height: 1080 },
  baseURL: async ({ themeURL }, use) => use(themeURL),
});

/** The box a slide publishes for one of its parts, or null when it publishes none. */
export function publishedBox(slide: Locator, part: "title" | "value" | "current" | "finding") {
  return slide.evaluate((el, name) => {
    const [x, y, width, height] = ["x", "y", "w", "h"].map((side) =>
      Number.parseFloat(getComputedStyle(el).getPropertyValue(`--deck-${name}-${side}`)),
    );
    return Number.isNaN(x) ? null : { x, y, width, height };
  }, part);
}

/** The boxes of the shapes a viewer can see, over every slide on screen. */
export function visibleShapes(page: Page) {
  return page.locator("#deck-frame > [data-deck-slide] > [data-deck-shape]").evaluateAll((shapes) =>
    shapes
      .filter((shape) => shape.checkVisibility({ opacityProperty: true }))
      .map((shape) => {
        const { x, y, width, height } = shape.getBoundingClientRect();
        return { x, y, width, height };
      }),
  );
}
