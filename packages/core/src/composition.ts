/** The kinds of slide a theme designs, the parts each promises, and the kind of every template. */
import type { MotionTemplateBeatName } from "./motion-template-beats";

/** What kind of slide it is. A theme designs each of these once. */
export const COMPOSITIONS = [
  "cover",
  "section",
  "statement",
  "quote",
  "number",
  "change",
  "list",
  "steps",
  "grid",
  "split",
  "picture",
  "chart",
  "close",
] as const;
/** One kind of slide. */
export type Composition = (typeof COMPOSITIONS)[number];

/** The `data-deck-part` names a slide of each kind always has. */
export const COMPOSITION_PARTS: Readonly<Record<Composition, readonly string[]>> = {
  cover: ["title"],
  section: ["title"],
  statement: [],
  quote: ["title"],
  number: ["value"],
  change: ["before", "value"],
  list: ["items", "item"],
  steps: ["items", "item", "marker", "label"],
  grid: ["items", "item"],
  split: [],
  picture: ["media"],
  chart: [],
  close: ["title"],
};

/** The composition of a slide a template has to itself. An overlay has none. */
export const TEMPLATE_COMPOSITIONS: Readonly<
  Record<Exclude<MotionTemplateBeatName, "lower-third">, Composition>
> = {
  agenda: "list",
  "bar-board": "chart",
  "command-line": "statement",
  "comparison-split": "split",
  "device-mockup": "picture",
  "donut-build": "chart",
  "end-card": "close",
  "icon-array": "chart",
  "list-cascade": "list",
  "logo-reveal": "statement",
  "metric-grid": "grid",
  "myth-fact": "statement",
  "photo-reveal": "picture",
  "process-flow": "steps",
  "quote-card": "quote",
  "scramble-text": "statement",
  "section-wipe": "section",
  spotlight: "picture",
  "stat-burst": "number",
  "stat-compare": "change",
  "team-grid": "grid",
  "timeline-sweep": "steps",
  "title-reveal": "cover",
  "venn-overlap": "chart",
  "word-swap": "statement",
};
