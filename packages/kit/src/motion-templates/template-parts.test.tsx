/**
 * A theme designs a slide by its kind and by the parts in it, so every template has to name the
 * parts its kind promises. The kinds and their parts come from `core`, so a template added there
 * without parts fails here.
 */
import {
  COMPOSITION_PARTS,
  MOTION_TEMPLATE_NAMES,
  type MotionTemplateBeatName,
  TEMPLATE_COMPOSITIONS,
} from "@react-decks/core";
import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { setup } from "../kit.test-support";
import { installTheme, resolveTheme } from "../theme/theme";
import { MotionTemplate } from "./motion-template";
import type { MotionTemplateProps, TemplateProps } from "./motion-template-props";

/** Each template with no optional prop, and the parts it names, in the order they first appear. */
const templates: {
  readonly [Name in MotionTemplateBeatName]: { props: TemplateProps<Name>; parts: string[] };
} = {
  agenda: {
    props: { template: "agenda", items: ["Field notes", "Trial run"], current: 2 },
    parts: ["items", "item", "marker"],
  },
  "bar-board": {
    props: {
      template: "bar-board",
      rows: [
        { label: "North", value: 42 },
        { label: "South", value: 17 },
      ],
      source: "Harbour log",
    },
    parts: ["panel", "rule", "source"],
  },
  "command-line": {
    props: { template: "command-line", command: "bun add @steamfield/decks" },
    parts: ["panel"],
  },
  "comparison-split": {
    props: {
      template: "comparison-split",
      left: { title: "Paper tickets", points: ["Queue at the kiosk."] },
      right: { title: "Mobile passes", points: ["Book from home."] },
    },
    parts: ["side", "title", "items", "item", "rule"],
  },
  "device-mockup": {
    props: { template: "device-mockup", src: "/desk.svg", alt: "Trail Desk", device: "laptop" },
    parts: ["media"],
  },
  "donut-build": {
    props: {
      template: "donut-build",
      segments: [
        { label: "Mobile", value: 58 },
        { label: "Desktop", value: 42 },
      ],
    },
    parts: ["media", "items"],
  },
  "end-card": {
    props: { template: "end-card", title: "Take it with you." },
    parts: ["title", "rule"],
  },
  "icon-array": {
    props: { template: "icon-array", total: 4, filled: 2, label: "Two of four reviewers" },
    parts: ["media", "title"],
  },
  "list-cascade": {
    props: { template: "list-cascade", items: ["Read the notes", "Trace the handoff"] },
    parts: ["items", "item", "marker"],
  },
  "logo-reveal": {
    props: { template: "logo-reveal", src: "/inlet.svg", alt: "Inlet Press wordmark" },
    parts: ["rule"],
  },
  "lower-third": {
    props: { template: "lower-third", name: "Mira Chen", role: "Harbour pilot" },
    parts: [],
  },
  "metric-grid": {
    props: {
      template: "metric-grid",
      metrics: [
        { value: 42, label: "Crossings" },
        { value: 7, label: "Delays" },
      ],
    },
    parts: ["items", "item", "value", "support"],
  },
  "myth-fact": {
    props: { template: "myth-fact", myth: "The tide decides.", fact: "The ramp adjusts." },
    parts: ["before", "title"],
  },
  "photo-reveal": {
    props: { template: "photo-reveal", src: "/inlet.svg", alt: "Pines", caption: "Fog rolls in." },
    parts: ["media", "rule", "caption", "title"],
  },
  "process-flow": {
    props: { template: "process-flow", steps: ["Scan the pass.", "Assign a berth."] },
    parts: ["items", "item", "panel", "marker", "label", "rule"],
  },
  "quote-card": {
    props: { template: "quote-card", quote: "One missed handoff.", source: "Shift supervisor" },
    parts: ["mark", "title", "support"],
  },
  "scramble-text": { props: { template: "scramble-text", text: "Decoded" }, parts: ["title"] },
  "section-wipe": {
    props: { template: "section-wipe", number: "02", title: "Where the handoff breaks" },
    parts: ["rule", "label", "title"],
  },
  spotlight: {
    props: {
      template: "spotlight",
      src: "/f.svg",
      alt: "A buoy",
      x: 0.5,
      y: 0.5,
      label: "Entrance",
    },
    parts: ["media", "caption"],
  },
  "stat-burst": {
    props: { template: "stat-burst", value: 38, label: "Faster boarding" },
    parts: ["mark", "value", "support"],
  },
  "stat-compare": {
    props: { template: "stat-compare", from: 12, to: 9, label: "Minutes at the ramp" },
    parts: ["before", "mark", "value", "delta", "support"],
  },
  "team-grid": {
    props: {
      template: "team-grid",
      people: [
        { name: "Ada Reed", role: "Design lead" },
        { name: "Li Wu", role: "Field engineer" },
      ],
    },
    parts: ["items", "item", "media", "label", "support"],
  },
  "timeline-sweep": {
    props: {
      template: "timeline-sweep",
      events: [
        { date: "April", label: "Dock trials begin." },
        { date: "June", label: "Service opens." },
      ],
    },
    parts: ["rule", "items", "item", "marker", "label", "support"],
  },
  "title-reveal": { props: { template: "title-reveal", title: "The handoff" }, parts: ["title"] },
  "venn-overlap": {
    props: { template: "venn-overlap", sets: ["Workshop", "Field crew"], overlap: "Pilot" },
    parts: ["item", "label"],
  },
  "word-swap": {
    props: { template: "word-swap", lead: ["We ship"], words: ["quarterly", "weekly"] },
    parts: ["title"],
  },
};

/** Renders a template in its finished pose and returns its wrapper. */
async function show(props: MotionTemplateProps, options: { click?: number } = {}) {
  const view = await setup(
    () => (
      <section aria-label="Template">
        <MotionTemplate {...props} />
      </section>
    ),
    { click: 3, instant: true, ...options },
  );
  // jsdom never loads images, and the image templates place their parts once theirs has.
  for (const image of screen.queryAllByRole("img", { hidden: true })) {
    if (!(image instanceof HTMLImageElement)) continue;
    Object.defineProperties(image, { naturalWidth: { value: 640 }, naturalHeight: { value: 480 } });
    fireEvent.load(image);
  }
  const wrapper = screen.getByRole("region", { name: "Template" }).firstElementChild;
  if (!wrapper) throw new Error(`${props.template} rendered nothing`);
  return { ...view, wrapper };
}

const parts = (root: Element, name: string) =>
  Array.from(root.querySelectorAll(`[data-deck-part="${name}"]`));

/** The part names under `root`, each once, in the order they first appear. */
const partNames = (root: Element) => [
  ...new Set(
    Array.from(root.querySelectorAll("[data-deck-part]"), (part) =>
      part.getAttribute("data-deck-part"),
    ),
  ),
];

beforeEach(() => installTheme(resolveTheme({ extends: "classic" })));

describe.each(MOTION_TEMPLATE_NAMES)("%s", (name) => {
  it("carries its name on its wrapper and names its parts", async () => {
    const { wrapper } = await show(templates[name].props);
    expect(wrapper).toHaveAttribute("data-deck-template", name);
    expect(partNames(wrapper)).toEqual(templates[name].parts);
  });
});

it.each(Object.entries(TEMPLATE_COMPOSITIONS))(
  "%s has every part a %s slide requires",
  async (template, composition) => {
    const name = MOTION_TEMPLATE_NAMES.find((known) => known === template);
    if (!name) throw new Error(`${template} is not a template`);
    const { wrapper } = await show(templates[name].props);
    expect(partNames(wrapper)).toEqual(expect.arrayContaining([...COMPOSITION_PARTS[composition]]));
    if (composition !== "steps") return;
    for (const item of parts(wrapper, "item")) {
      expect(parts(item, "marker")).toHaveLength(1);
      expect(parts(item, "label")).toHaveLength(1);
    }
  },
);

it.each<[MotionTemplateProps, string[]]>([
  [{ ...templates["title-reveal"].props, subtitle: "A field study" }, ["title", "rule", "support"]],
  [{ ...templates["end-card"].props, link: "inlet.example" }, ["title", "rule", "support"]],
  [{ ...templates["device-mockup"].props, caption: "Both crews." }, ["media", "support"]],
  [{ ...templates["logo-reveal"].props, tagline: "Field guides." }, ["rule", "support"]],
  [
    { ...templates["photo-reveal"].props, credit: "M. Chen" },
    ["media", "rule", "caption", "title", "support"],
  ],
  [{ ...templates["scramble-text"].props, label: "Status" }, ["title", "support"]],
])("names the part an optional prop adds: %o", async (props, expected) => {
  const { wrapper } = await show(props);
  expect(partNames(wrapper)).toEqual(expected);
});

it("comparison-split gives each side its own title and points", async () => {
  const { wrapper } = await show(templates["comparison-split"].props);
  expect(parts(wrapper, "side").map(partNames)).toEqual([
    ["title", "items", "item"],
    ["title", "items", "item"],
  ]);
});

it("venn-overlap names its overlap a label, as it does its sets", async () => {
  const { wrapper } = await show(templates["venn-overlap"].props);
  expect(parts(wrapper, "label").map((label) => label.textContent)).toEqual([
    "Workshop",
    "Field crew",
    "Pilot",
  ]);
});

it("timeline-sweep marks the newest event as the current step", async () => {
  const current = () => screen.queryByRole("listitem", { current: "step" })?.textContent;
  const view = await show({ ...templates["timeline-sweep"].props, at: 1 }, { click: 0 });
  expect(current()).toBeUndefined();
  await view.next();
  expect(current()).toBe("AprilDock trials begin.");
  await view.next();
  expect(current()).toBe("JuneService opens.");
  await view.next();
  expect(current()).toBe("JuneService opens.");
});

it("comparison-split marks the side being talked about, whichever click it starts on", async () => {
  const { wrapper, next } = await show(
    { ...templates["comparison-split"].props, at: 1 },
    { click: 0 },
  );
  const current = () =>
    parts(wrapper, "side").map((side) => side.hasAttribute("data-deck-current"));
  expect(current()).toEqual([false, false]);
  await next();
  expect(current()).toEqual([true, false]);
  await next();
  expect(current()).toEqual([false, true]);
});
