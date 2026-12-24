/**
 * Theme resolution: merge a deck's `theme.json` over `default.json`, resolve
 * `{path.to.token}` aliases, validate, and render the CSS custom properties.
 *
 * Pure functions with no Node or Vite imports, so the Vite plugin in
 * `vite.config.mts`, `default.ts` and the tests all share one code path.
 */

export const HUE_NAMES = ["cyan", "amber", "rose", "emerald", "violet", "slate"] as const;
export type Hue = (typeof HUE_NAMES)[number];
export type Ramp = readonly [string, string, string, string];

const DATA_HUE_KEYS = ["accent", "neutral"] as const;
const DATA_COLOR_KEYS = [
  "panel",
  "title",
  "value",
  "label",
  "source",
  "mark",
  "fall",
  "rule",
  "baseline",
] as const;
type DataHueKey = (typeof DATA_HUE_KEYS)[number];

const DATA_KEYS = [
  ...DATA_HUE_KEYS,
  "panel",
  "radius",
  "title",
  "title-weight",
  "value",
  "value-weight",
  "label",
  "label-weight",
  "source",
  "mark",
  "fall",
  "rule",
  "baseline",
  "mark-width",
  "mark-cap",
  "mark-radius",
  "line-weight",
  "step-back",
  "text-step-back",
] as const;
type DataKey = (typeof DATA_KEYS)[number];

export interface BrandLogo {
  /** The SVG `viewBox`, e.g. "0 0 32 32". */
  "view-box": string;
  /** Inner SVG markup, rendered inside an `<svg>` the component owns. */
  svg: string;
}

export interface Theme {
  /** The kit look the deck's tokens are merged over. */
  look: string;
  surfaces: Record<"canvas" | "canvas-cover" | "surface" | "surface-raised" | "muted", string>;
  text: Record<"primary" | "secondary" | "muted" | "faint" | "dim" | "highlight", string>;
  borders: Record<"default" | "subtle" | "rule" | "axis", string>;
  ramps: Record<Hue, Ramp>;
  accents: Record<
    | "cyan"
    | "cyan-bright"
    | "cyan-soft"
    | "blue"
    | "blue-soft"
    | "violet"
    | "violet-dim"
    | "emerald"
    | "amber"
    | "amber-soft"
    | "rose"
    | "pink"
    | "slate",
    string
  >;
  glows: Record<"primary" | "secondary" | "amber" | "violet" | "emerald" | "rose", string>;
  categorical: string[];
  /** `serif` defaults to `{fonts.sans}`; the story headline and cover title read it. */
  fonts: Record<"sans" | "serif" | "mono", string>;
  /**
   * Shape values the addon CSS reads as `--od-<key>`. `radius` and `hairline`
   * are CSS lengths (card corners, card and chip borders); `card-width` is the
   * story card's width in `--lw` frame units; `dim` is the opacity of a
   * de-emphasized mark (`InkLine` with `ghost`).
   */
  shape: Record<"radius" | "hairline" | "card-width" | "dim", string>;
  chart: Record<
    "text" | "gridline" | "axis" | "eyebrow" | "title" | "subtitle" | "source" | "graph-label",
    string
  >;
  /**
   * What every data template reads, emitted as `--od-data-<key>` apart from the hue names.
   * `accent` is the default focus hue and `neutral` the ramp for stacked segments.
   * `mark` is the colour before focus and `fall` the colour of a negative change.
   * `mark-width` is a column's share of its band, up to `mark-cap`; `mark-radius` rounds columns and
   * bars, and `line-weight` multiplies the width of the lines a chart is about.
   * `step-back` and `text-step-back` are the opacities after focus, and `radius` is the panel's corner.
   */
  data: Record<DataHueKey, Hue> & Record<Exclude<DataKey, DataHueKey>, string>;
  "qr-white": string;
  brand: {
    name: string;
    /** Shown right-aligned on the cover row; `null` shows nothing. */
    url: string | null;
    "wordmark-gradient": string;
    /** `null` renders no mark. */
    logo: BrandLogo | null;
  };
}

type Json = undefined | null | boolean | number | string | Json[] | { [key: string]: Json };

function isObject(v: unknown): v is Record<string, Json> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Objects merge key by key; arrays and scalars in `over` replace `base`. */
export function deepMerge(base: Json, over: Json): Json {
  if (!isObject(base) || !isObject(over)) return over === undefined ? base : over;
  const out: Record<string, Json> = { ...base };
  for (const [k, v] of Object.entries(over)) out[k] = k in base ? deepMerge(base[k], v) : v;
  return out;
}

const ALIAS = /\{([\w.-]+)\}/g;

/**
 * Resolve `{group.token}` aliases (the W3C design-token alias form) anywhere
 * in a string value. A numeric segment into a ramp is the 1-based ink step,
 * so `{ramps.cyan.2}` is the same color as `ink('cyan', 2)`.
 */
export function resolveAliases(raw: Json): Json {
  const lookup = (path: string, seen: string[]): string => {
    if (seen.includes(path)) throw new Error(`theme: alias cycle ${[...seen, path].join(" -> ")}`);
    let node: Json = raw;
    for (const seg of path.split(".")) {
      if (Array.isArray(node)) node = node[Number(seg) - 1];
      else if (isObject(node)) node = node[seg];
      else node = undefined;
      if (node === undefined) throw new Error(`theme: unknown alias {${path}}`);
    }
    if (typeof node !== "string") throw new Error(`theme: alias {${path}} is not a string`);
    return expand(node, [...seen, path]);
  };
  const expand = (s: string, seen: string[]): string =>
    s.replace(ALIAS, (_, path: string) => lookup(path, seen));
  const walk = (v: Json): Json => {
    if (typeof v === "string") return expand(v, []);
    if (Array.isArray(v)) return v.map(walk);
    if (isObject(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  return walk(raw);
}

const HEX = /^#[0-9a-f]{6}$/i;
/** Shape keys are emitted as root `--od-<key>` vars, so an unknown one could shadow a color token. */
const SHAPE_KEYS = ["radius", "hairline", "card-width", "dim"];
const CSS_LENGTH = /^(?:0|\d*\.?\d+(?:px|r?em|%|vw|vh|vmin|vmax|pt|ch|ex))$/;

/** Throws on a theme the components cannot render: missing hues, bad ramps, non-hex glows, unknown or malformed shape and data keys. */
export function validateTheme(t: Theme): Theme {
  for (const hue of HUE_NAMES) {
    const ramp = t.ramps?.[hue];
    if (!Array.isArray(ramp) || ramp.length !== 4 || !ramp.every((c) => HEX.test(c)))
      throw new Error(`theme: ramps.${hue} must be four #rrggbb colors`);
  }
  if (!HEX.test(t.surfaces.canvas)) throw new Error("theme: surfaces.canvas must be #rrggbb");
  for (const [k, v] of Object.entries(t.glows))
    if (!HEX.test(v))
      throw new Error(`theme: glows.${k} must be #rrggbb (it is used as an rgb triplet)`);
  if (!Array.isArray(t.categorical) || t.categorical.length === 0)
    throw new Error("theme: categorical must be a non-empty array");
  for (const k of Object.keys(t.shape ?? {}))
    if (!SHAPE_KEYS.includes(k))
      throw new Error(
        `theme: shape.${k} is not a shape key (expected one of ${SHAPE_KEYS.join(", ")})`,
      );
  for (const k of ["radius", "hairline"] as const)
    if (!CSS_LENGTH.test(String(t.shape?.[k])))
      throw new Error(`theme: shape.${k} must be a CSS length, e.g. "12px"`);
  for (const k of ["card-width", "dim"] as const)
    if (!/^\d*\.?\d+$/.test(String(t.shape?.[k])))
      throw new Error(`theme: shape.${k} must be a unitless number as a string, e.g. "0.4"`);
  const data: Record<string, unknown> = t.data ?? {};
  for (const k of Object.keys(data))
    if (!DATA_KEYS.some((key) => key === k))
      throw new Error(
        `theme: data.${k} is not a data key (expected one of ${DATA_KEYS.join(", ")})`,
      );
  for (const k of DATA_HUE_KEYS)
    if (!HUE_NAMES.some((hue) => hue === data[k]))
      throw new Error(
        `theme: data.${k} must be one of ${HUE_NAMES.join(", ")}, got ${JSON.stringify(data[k])}`,
      );
  for (const [k, example] of [
    ["radius", "8px"],
    ["mark-width", "44%"],
    ["mark-cap", "5.5em"],
    ["mark-radius", "0.3em"],
  ] as const)
    if (!CSS_LENGTH.test(String(data[k])))
      throw new Error(`theme: data.${k} must be a CSS length, e.g. ${JSON.stringify(example)}`);
  if (!/^\d*\.?\d+$/.test(String(data["line-weight"])) || Number(data["line-weight"]) === 0)
    throw new Error(
      `theme: data.line-weight must be a number above 0 as a string, e.g. "1.5", got ${JSON.stringify(data["line-weight"])}`,
    );
  // Emitted into :root as declarations, so a value that ends one could set another token.
  for (const k of DATA_COLOR_KEYS) {
    const value = data[k];
    if (typeof value !== "string" || !value || /[;{}]/.test(value))
      throw new Error(`theme: data.${k} must be one CSS color, got ${JSON.stringify(value)}`);
  }
  for (const k of ["title-weight", "value-weight", "label-weight"]) {
    const value = data[k];
    if (
      typeof value !== "string" ||
      !/^\d+$/.test(value) ||
      Number(value) < 1 ||
      Number(value) > 1000
    )
      throw new Error(
        `theme: data.${k} must be an integer from 1 to 1000 as a string, e.g. "700", got ${JSON.stringify(value)}`,
      );
  }
  for (const k of ["step-back", "text-step-back"]) {
    const value = data[k];
    if (typeof value !== "string" || !/^\d*\.?\d+$/.test(value) || Number(value) > 1)
      throw new Error(
        `theme: data.${k} must be a number from 0 to 1 as a string, e.g. "0.4", got ${JSON.stringify(value)}`,
      );
  }
  return t;
}

/** `default` merged with an optional override, aliases resolved, validated. */
export function resolveTheme(defaults: unknown, override?: unknown): Theme {
  const merged = override === undefined ? defaults : deepMerge(defaults as Json, override as Json);
  return validateTheme(resolveAliases(merged as Json) as unknown as Theme);
}

function rgbTriplet(hex: string): string {
  const h = hex.slice(1);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(", ");
}

/**
 * The `:root` custom properties for a resolved theme. Ramps, the categorical
 * palette, chart colors and brand text are read from JS (`#decks/theme`), not
 * from CSS, so they are not emitted here.
 */
export function themeCss(t: Theme): string {
  const vars: [string, string][] = [];
  for (const [k, v] of Object.entries(t.surfaces)) vars.push([k, v]);
  for (const [k, v] of Object.entries(t.text))
    vars.push([k === "primary" ? "text" : `text-${k}`, v]);
  for (const [k, v] of Object.entries(t.accents)) vars.push([k, v]);
  for (const [k, v] of Object.entries(t.borders))
    vars.push([k === "default" ? "border" : `border-${k}`, v]);
  for (const [k, v] of Object.entries(t.glows)) vars.push([`glow-${k}-rgb`, rgbTriplet(v)]);
  for (const [k, v] of Object.entries(t.fonts)) vars.push([`font-${k}`, v]);
  for (const [k, v] of Object.entries(t.shape)) vars.push([k, v]);
  for (const [k, v] of Object.entries(t.data))
    if (!DATA_HUE_KEYS.some((key) => key === k)) vars.push([`data-${k}`, v]);
  vars.push(["qr-white", t["qr-white"]]);
  vars.push(["wordmark-gradient", t.brand["wordmark-gradient"]]);
  const lines = vars.map(([k, v]) => `  --od-${k}: ${v};`);
  lines.push(
    "  --slidev-theme-background: var(--od-canvas);",
    "  --slidev-theme-color: var(--od-text);",
    "  --slidev-theme-primary: var(--od-cyan);",
    "  --slidev-theme-code-background: var(--od-surface);",
  );
  return `/* Generated from theme/default.json and the deck's theme.json. */\n:root {\n${lines.join("\n")}\n}\n`;
}
