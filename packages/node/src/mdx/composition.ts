/**
 * Reads what kind of slide an MDX file is from its syntax tree. A template or a layout has one kind;
 * Markdown is read by its shape. Anything else has no kind.
 */
import { type Composition, DATA_TEMPLATE_NAMES, TEMPLATE_COMPOSITIONS } from "@react-decks/core";
import { PUBLIC_SPECIFIERS } from "../dev/specifiers";
import {
  type ClickNode,
  elementChildren,
  literalAttribute,
  type SlideTree,
  slideBuiltIns,
  slideStepNames,
  stepNames,
} from "./clicks";
import { jsxClasses, partAfterTitle, partOf, typeClassPart } from "./name-parts";

/** The kind of each layout the runtime provides. */
const LAYOUT_COMPOSITIONS: ReadonlyMap<string, Composition> = new Map([
  ["Cover", "cover"],
  ["Section", "section"],
  ["Center", "statement"],
  ["TwoCol", "split"],
  ["ImageSide", "picture"],
]);

/** Layouts for text, which become a plain frame around anything drawn that they hold. */
const TEXT_LAYOUTS: ReadonlySet<string> = new Set(["Cover", "Section", "Center"]);
/** Blocks that take a text layout over. A picture, a link or another line of text does not. */
const DRAWN_TAGS: ReadonlySet<string | undefined> = new Set([
  "div",
  "figure",
  "pre",
  "svg",
  "table",
  "video",
]);
/** The runtime's components that are only what they hold. */
const TRANSPARENT_COMPONENTS = ["Link", "Morph"];
const RUNTIME_COMPONENTS: ReadonlySet<string> = new Set([
  ...LAYOUT_COMPOSITIONS.keys(),
  ...TRANSPARENT_COMPONENTS,
]);

/** The kind each modifier of the kit's `od-slide` frame declares. A plain frame has none. */
const FRAME_COMPOSITIONS: ReadonlyMap<string, Composition> = new Map([
  ["is-cover", "cover"],
  ["is-close", "close"],
  ["is-section", "section"],
  ["is-section-viz", "section"],
  ["is-chart", "chart"],
]);

const TEMPLATE_KINDS: ReadonlyMap<unknown, Composition> = new Map(
  Object.entries(TEMPLATE_COMPOSITIONS),
);
const DATA_TEMPLATES: ReadonlySet<unknown> = new Set(DATA_TEMPLATE_NAMES);

/** Steps that decide when their content shows, and not what it is. */
const WRAPPER_STEPS: ReadonlySet<string> = new Set(["Step", "Steps", "Stagger"]);
/** Steps that are a run of text. */
const TEXT_STEPS: ReadonlySet<string> = new Set(["TextReveal", "Highlight", "CountUp", "Mark"]);
/** Markdown inside a line, which stands alone when a step holds the text directly. */
const TEXT_NODES: ReadonlySet<string> = new Set([
  "text",
  "emphasis",
  "strong",
  "link",
  "linkReference",
  "inlineCode",
  "inlineMath",
  "break",
]);
/** Parts a line of supporting text can be. */
const TEXT_PARTS: ReadonlySet<string | undefined> = new Set(["support", "label", "caption"]);

/** The built-in each JSX name on the slide means. */
type BuiltIns = ReadonlyMap<string, string>;

/**
 * The kind of a slide, or undefined when it has none a theme designs for.
 *
 * A layout re-exported from the deck's `components/` counts as the deck's own, because only its name
 * is known here, so its slide has no kind. Frontmatter `composition` sets one.
 *
 * @param componentNames - The deck's own components, which replace a built-in of the same name.
 * @param motionNames - What the deck's JSX names mean, for a deck that re-exports a step or a
 *   template from `components/`. Without it, every one of `componentNames` is custom.
 */
export function compositionOf(
  tree: SlideTree,
  componentNames: ReadonlySet<string>,
  motionNames: ReadonlyMap<string, string> = withoutReplaced(stepNames, componentNames),
): Composition | undefined {
  const components = withoutReplaced(RUNTIME_COMPONENTS, componentNames);
  const builtIns = new Map([
    ...slideStepNames(tree, motionNames),
    ...slideBuiltIns(tree, components, isRuntimeImport),
  ]);
  return classify(visibleContent(tree, builtIns), builtIns);
}

function withoutReplaced(
  names: Iterable<string>,
  componentNames: ReadonlySet<string>,
): Map<string, string> {
  return new Map(
    Array.from(names)
      .filter((name) => !componentNames.has(name))
      .map((name) => [name, name]),
  );
}

function isRuntimeImport(imported: string, source: string): boolean {
  return (
    RUNTIME_COMPONENTS.has(imported) &&
    (source === "@react-decks/runtime" || source === PUBLIC_SPECIFIERS.runtime)
  );
}

const isJsx = (node: ClickNode) =>
  node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement";

function builtInOf(node: ClickNode, builtIns: BuiltIns): string | undefined {
  return isJsx(node) && typeof node.name === "string" ? builtIns.get(node.name) : undefined;
}

/** The nodes the audience sees as the slide, with step wrappers replaced by what they hold. */
function visibleContent(parent: ClickNode, builtIns: BuiltIns): ClickNode[] {
  return elementChildren(parent).flatMap((node) => {
    if (isUnseen(node) || isOverlay(node, builtIns)) return [];
    const isWrapper = isStepWrapper(node, builtIns) && !isLineOfText(node);
    return isWrapper ? visibleContent(node, builtIns) : [node];
  });
}

function isStepWrapper(node: ClickNode, builtIns: BuiltIns): boolean {
  const builtIn = builtInOf(node, builtIns);
  return builtIn !== undefined && WRAPPER_STEPS.has(builtIn);
}

/** Whether a step is itself a line: it has a type class, or holds text with no block around it. */
function isLineOfText(step: ClickNode): boolean {
  return (
    typeClassPart(jsxClasses(step)) !== undefined ||
    elementChildren(step).some((child) => TEXT_NODES.has(child.type))
  );
}

/** Imports, link definitions, speaker notes and JSX comments. */
function isUnseen(node: ClickNode): boolean {
  if (node.type === "mdxjsEsm" || node.type === "definition") return true;
  if (node.type === "mdxFlowExpression" || node.type === "mdxTextExpression")
    return holdsNoCode(node.data);
  return isJsx(node) && node.name === "Notes";
}

/** Whether a parsed `{...}` holds only comments, from the `data` remark-mdx gives it. */
function holdsNoCode(data: unknown): boolean {
  if (typeof data !== "object" || data === null || !("estree" in data)) return false;
  const program = data.estree;
  return (
    typeof program === "object" &&
    program !== null &&
    "body" in program &&
    Array.isArray(program.body) &&
    program.body.length === 0
  );
}

/** A template drawn over the slide, which leaves its kind alone. */
function isOverlay(node: ClickNode, builtIns: BuiltIns): boolean {
  return (
    builtInOf(node, builtIns) === "MotionTemplate" &&
    literalAttribute(node, "template") === "lower-third"
  );
}

function classify(nodes: readonly ClickNode[], builtIns: BuiltIns): Composition | undefined {
  const [first] = nodes;
  if (first && nodes.length === 1) {
    const classes = jsxClasses(first);
    if (htmlTag(first) && classes.includes("od-slide")) return frameKind(first, classes, builtIns);
    const kind = wholeSlideKind(first, builtIns);
    if (kind) return kind;
  }
  return shapeKind(rolesOf(nodes, builtIns));
}

/** What each block does beside the others: a heading after the title supports it. */
function rolesOf(nodes: readonly ClickNode[], builtIns: BuiltIns): (string | undefined)[] {
  let haveTitle = false;
  return nodes.map((node) => {
    const ownRole = roleOf(node, builtIns);
    const role = haveTitle ? partAfterTitle(htmlTag(node), ownRole) : ownRole;
    haveTitle ||= role === "title";
    return role;
  });
}

/** The kind of a slide inside the kit's frame: what the frame declares, else what it holds. */
function frameKind(
  frame: ClickNode,
  classes: readonly string[],
  builtIns: BuiltIns,
): Composition | undefined {
  // A story slide keeps the kit's own vocabulary, which a theme styles directly.
  if (classes.includes("is-story")) return undefined;
  for (const name of classes) {
    const kind = FRAME_COMPOSITIONS.get(name);
    if (kind) return kind;
  }
  return classify(visibleContent(frame, builtIns), builtIns);
}

/** The kind of a layout or a motion template that has the slide to itself. */
function wholeSlideKind(node: ClickNode, builtIns: BuiltIns): Composition | undefined {
  const builtIn = builtInOf(node, builtIns);
  if (builtIn === "MotionTemplate") return TEMPLATE_KINDS.get(literalAttribute(node, "template"));
  if (builtIn === undefined) return undefined;
  if (TEXT_LAYOUTS.has(builtIn)) {
    const held = visibleContent(node, builtIns);
    if (held.some((block) => isDrawn(block, builtIns))) return classify(held, builtIns);
  }
  return LAYOUT_COMPOSITIONS.get(builtIn);
}

/** Whether a block is a figure of its own, so the text layout around it only places it. */
function isDrawn(node: ClickNode, builtIns: BuiltIns): boolean {
  const role = roleOf(node, builtIns);
  if (role === "items" || role === "quote" || role === "chart") return true;
  const tag = htmlTag(node);
  if (node.type === "code") return true;
  if (DRAWN_TAGS.has(tag)) return role === undefined;
  if (!isJsx(node) || tag !== undefined) return false;
  const builtIn = builtInOf(node, builtIns);
  if (builtIn && TRANSPARENT_COMPONENTS.includes(builtIn))
    return visibleContent(node, builtIns).some((held) => isDrawn(held, builtIns));
  // Every other component draws: a template, a chart, a camera, or one of the deck's own.
  return builtIn === undefined || !(TEXT_STEPS.has(builtIn) || WRAPPER_STEPS.has(builtIn));
}

/** What one block does by itself: a named part, `quote` or `chart`; undefined when unknown. */
function roleOf(node: ClickNode, builtIns: BuiltIns): string | undefined {
  if (TEXT_NODES.has(node.type)) return "support";
  const builtIn = builtInOf(node, builtIns);
  if (builtIn === "DataTemplate")
    return DATA_TEMPLATES.has(literalAttribute(node, "template")) ? "chart" : undefined;
  // Any other motion template is composed for a slide of its own, so beside a heading it has no kind.
  if (builtIn === "MotionTemplate")
    return TEMPLATE_KINDS.get(literalAttribute(node, "template")) === "chart" ? "chart" : undefined;
  if (builtIn !== undefined && TEXT_STEPS.has(builtIn)) return "support";
  if (isStepWrapper(node, builtIns)) return typeClassPart(jsxClasses(node)) ?? "support";
  const tag = htmlTag(node);
  // A component of the deck's own can draw anything, whatever class it is given.
  if (tag === undefined && builtIn === undefined) return undefined;
  if (tag === "p" && holdsOnlyImages(node)) return undefined;
  const classes = jsxClasses(node);
  if (tag === "blockquote" || classes.includes("od-quote")) return "quote";
  return partOf(tag, classes);
}

/** The HTML tag a Markdown block or a JSX element becomes; undefined for anything else. */
function htmlTag(node: ClickNode): string | undefined {
  if (node.type === "heading") return `h${node.depth}`;
  if (node.type === "paragraph") return "p";
  // Markdown has no current step to mark, so an ordered list is a list and not steps.
  if (node.type === "list") return "ul";
  if (node.type === "blockquote") return "blockquote";
  return isJsx(node) && typeof node.name === "string" && /^[a-z][a-z\d]*$/.test(node.name)
    ? node.name
    : undefined;
}

function holdsOnlyImages(paragraph: ClickNode): boolean {
  const visible = elementChildren(paragraph);
  return (
    visible.length > 0 &&
    visible.every(
      (child) =>
        child.type === "image" || child.type === "imageReference" || htmlTag(child) === "img",
    )
  );
}

/** The kind a set of blocks makes together. At most one of them is the title. */
function shapeKind(roles: readonly (string | undefined)[]): Composition | undefined {
  const blocks = roles.filter((role) => role !== "title");
  const haveTitle = blocks.length < roles.length;
  const figures = blocks.filter((role) => !TEXT_PARTS.has(role));
  const [figure] = figures;
  if (figures.length === 0) return haveTitle ? "statement" : undefined;
  if (figures.length > 1) return undefined;
  if (figure === "chart") return "chart";
  if (figure === "quote" && !haveTitle) return "quote";
  // A list has no part for a second line, so a theme has nowhere to put one.
  if (figure === "items" && blocks.length === 1) return "list";
  return undefined;
}
