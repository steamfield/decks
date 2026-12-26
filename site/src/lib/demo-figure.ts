// Demo figures in the docs: a guide fence with `demo="…"` (src/data/guide-demos.ts) becomes its
// slide's poster above its code, a whole deck's poster (a reel), or, when adjacent fences share an
// `option` legend, one player with a radio per option (a choice). This is the server-rendered,
// no-JavaScript state; src/scripts/deck-demos.ts mounts the live player over the poster.
import { defineHastPlugin, type HastPluginEntry } from "satteri";
import type { ShikiTransformer } from "shiki";
import {
  type ChoicePlayer,
  type DemoPlayer,
  demoPlayer,
  type RangePlayer,
  type ReelPlayer,
} from "../data/demo-examples";
import {
  type DemoOption,
  type DemoRef,
  type DemoRequest,
  optionAttribute,
  parseDemoRequest,
  type RangeRef,
} from "../data/guide-demos";
import { DEMO_SIZES, type Example, posterSrcset } from "./player/example";

type HastElement = {
  type: "element";
  tagName: string;
  properties: Record<string, unknown>;
  children: HastNode[];
};
type HastNode = HastElement | { type: "text"; value: string };
const el = (
  tagName: string,
  properties: Record<string, unknown>,
  children: HastNode[] = [],
): HastElement => ({ type: "element", tagName, properties, children });
const text = (value: string): HastNode => ({ type: "text", value });
const isElement = (node: unknown): node is HastElement =>
  typeof node === "object" && node !== null && (node as HastElement).type === "element";
const isBlank = (node: unknown) => {
  const { type, value } = node as { type: string; value?: string };
  return type === "text" && value?.trim() === "";
};

/** A framed demo fence: what its info string asks for, and its code frame without the marker. */
type FramedDemo = DemoRequest & { code: HastElement };
/** A framed demo that is one value of an option. */
type OptionDemo = { ref: RangeRef; option: DemoOption; code: HastElement };

/**
 * Marks a fence whose info string carries `demo="deck/slide"` for the figure plugin.
 *
 * @throws {Error} When `demo` or `option` is malformed, or `option` has no slide range beside it.
 */
export const demoMeta: ShikiTransformer = {
  name: "deck-demo-meta",
  pre(node) {
    const raw = this.options.meta?.__raw;
    // Validates the attributes while the page renders; the figure plugin parses them again.
    if (parseDemoRequest(raw)) node.properties["data-demo"] = raw;
  },
};

/** Reads a code frame that `demoMeta` marked, or null for any other node. */
function framedDemo(node: unknown): FramedDemo | null {
  if (!isElement(node) || node.tagName !== "figure") return null;
  const pre = node.children.find(
    (child): child is HastElement => isElement(child) && child.tagName === "pre",
  );
  const marked = pre?.properties["data-demo"] ?? pre?.properties.dataDemo;
  if (!pre || typeof marked !== "string") return null;
  const request = parseDemoRequest(marked);
  if (!request) throw new Error(`Malformed demo marker ${marked}`);
  // Sätteri's nodes are read-only: frame a copy of the code without the marker.
  const { "data-demo": _marker, dataDemo: _camel, ...properties } = pre.properties;
  const children = node.children.map((child) => (child === pre ? { ...pre, properties } : child));
  return { ...request, code: { ...node, children } };
}

/** The demo beside a node when it has this legend and only blank text lies between them. */
function neighbour(siblings: readonly unknown[], index: number, step: 1 | -1, legend: string) {
  let at = index + step;
  while (at >= 0 && at < siblings.length && isBlank(siblings[at])) at += step;
  const demo = framedDemo(siblings[at]);
  if (!demo?.option || demo.option.legend !== legend) return null;
  return { demo, index: at };
}

/** The first demo and every one after it that continues its legend, in source order. */
function optionRun(siblings: readonly unknown[], index: number, first: OptionDemo): OptionDemo[] {
  const run = [first];
  let next = neighbour(siblings, index, 1, first.option.legend);
  while (next) {
    run.push(next.demo);
    next = neighbour(siblings, next.index, 1, first.option.legend);
  }
  return run;
}

/** Rejects a run that one player cannot offer as a choice. */
function checkRun(run: OptionDemo[], page: string) {
  const [first] = run;
  if (first && run.length === 1)
    throw new Error(
      `${page}${optionAttribute(first.option)}: "${first.option.legend}" has one option here; put another demo with that legend directly beside it`,
    );
  const labels = new Set<string>();
  for (const { ref, option } of run) {
    if (labels.has(option.label))
      throw new Error(`${page}${optionAttribute(option)}: the label is used twice in one group`);
    labels.add(option.label);
    if (first && ref.deck !== first.ref.deck)
      throw new Error(
        `${page}${optionAttribute(option)}: options come from two decks, ${first.ref.deck} and ${ref.deck}; one player plays one deck`,
      );
  }
}

/** The poster at its published sizes, or the command that shoots a missing one. */
function posterPicture({ poster, title }: Example): HastElement {
  if (!poster) return el("p", {}, [text("Run make demo to shoot this demo's poster.")]);
  const source = (format: "avif" | "webp") =>
    el("source", {
      type: `image/${format}`,
      srcSet: posterSrcset(poster, format),
      sizes: DEMO_SIZES,
    });
  return el("picture", {}, [
    source("avif"),
    source("webp"),
    el("img", {
      src: `${poster.base}-1280.webp`,
      width: poster.width,
      height: poster.height,
      alt: title,
      loading: "lazy",
      decoding: "async",
    }),
  ]);
}

/** The poster the live player mounts over, with that player's data. */
const demoStage = (player: DemoPlayer, shown: Example) =>
  el("div", { className: ["deck-demo-stage"], dataDeckDemoPlayer: JSON.stringify(player) }, [
    posterPicture(shown),
  ]);

const slideHref = ({ example, range }: RangePlayer) => `${example.href}#/${range.first}`;

const demoCaption = (href: string, label: string) =>
  el("figcaption", {}, [
    text("Live demo: "),
    el("a", { href, target: "_blank", rel: "noopener" }, [text(label)]),
  ]);

const slideCaption = (player: RangePlayer) =>
  demoCaption(slideHref(player), "open this slide in a new tab");

const demoFigure = (kind: DemoPlayer["kind"], children: HastNode[]) =>
  el("figure", { className: ["deck-demo", "not-prose"], dataDeckDemo: kind }, children);

/** The figure of a demo that stands alone; a reel shows no code. */
function singleFigure(ref: DemoRef, code: HastElement): HastElement {
  const player: ReelPlayer | RangePlayer = demoPlayer(ref);
  const stage = demoStage(player, player.example);
  if (player.kind === "reel")
    return demoFigure("reel", [
      stage,
      demoCaption(player.example.href, "open the deck in a new tab"),
    ]);
  return demoFigure("range", [stage, code, slideCaption(player)]);
}

/** The radios that pick an option; the first starts checked. */
const optionPicker = ({ legend, options }: ChoicePlayer, name: string) =>
  el("fieldset", { className: ["demo-options", "js-only"] }, [
    el("legend", {}, [text(legend)]),
    ...options.map(({ label }, index) =>
      el("label", {}, [
        el("input", { type: "radio", name, ...(index === 0 && { checked: true }) }),
        el("span", {}, [text(label)]),
      ]),
    ),
  ]);

/** One option's code, titled with its label for a reader without JavaScript, who sees them all. */
const optionCode = (label: string, player: RangePlayer, code: HastElement, selected: boolean) =>
  el(
    "div",
    {
      dataDemoOption: label,
      dataDemoHref: slideHref(player),
      ...(selected && { dataSelected: "" }),
    },
    [el("p", { className: ["demo-option-name", "no-js-only"] }, [text(label)]), code],
  );

/** One figure for a run of options: the picker, the first option's poster and every option's code. */
function choiceFigure(first: OptionDemo, run: OptionDemo[], radioName: string): HastElement {
  const options = run.map(({ ref, option, code }) => ({
    label: option.label,
    player: demoPlayer(ref),
    code,
  }));
  const player: ChoicePlayer = {
    kind: "choice",
    legend: first.option.legend,
    options: options.map(({ label, player }) => ({ label, player })),
  };
  const shown = demoPlayer(first.ref);
  return demoFigure("choice", [
    optionPicker(player, radioName),
    demoStage(player, shown.example),
    ...options.map(({ label, player, code }, index) =>
      optionCode(label, player, code, index === 0),
    ),
    slideCaption(shown),
  ]);
}

/**
 * Turns each framed demo fence into its figure, and a run of adjacent options into one.
 *
 * @throws {Error} When a run has one option, a repeated label or two decks, or a demo cannot be found.
 */
export const deckDemos: HastPluginEntry = ({ fileURL }) => {
  const page = fileURL ? `${fileURL.pathname.split("/").at(-1)}: ` : "";
  // Counted per page, so every group's radios have a name of their own.
  let groups = 0;
  return defineHastPlugin({
    name: "deck-demos",
    element: {
      filter: ["figure"],
      visit(node, context) {
        const demo = framedDemo(node);
        if (!demo) return;
        if (!demo.option) {
          context.replaceNode(node, singleFigure(demo.ref, demo.code) as never);
          return;
        }
        const index = context.indexOf(node);
        if (index === undefined) return;
        // Sätteri applies changes after the walk, so siblings still show every fence of the run.
        const siblings = context.parent(node).children;
        if (neighbour(siblings, index, -1, demo.option.legend)) {
          context.removeNode(node);
          return;
        }
        const run = optionRun(siblings, index, demo);
        checkRun(run, page);
        groups += 1;
        context.replaceNode(node, choiceFigure(demo, run, `demo-option-${groups}`) as never);
      },
    },
  });
};
