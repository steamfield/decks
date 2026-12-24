/**
 * Names the parts of a slide written in Markdown, as the kit's templates name theirs. The words are
 * the ones the kinds of slide use (`COMPOSITION_PARTS` in core and the optional parts beside them).
 */
import { type ClickNode, literalAttribute } from "./clicks";
import type { codeBlocks } from "./code-blocks";

/** What an element is for, by its tag. `h3` and below have no word: a slide has one title. */
const TAG_PARTS: ReadonlyMap<string, string> = new Map([
  ["h1", "title"],
  ["h2", "title"],
  ["blockquote", "title"],
  ["p", "support"],
  ["small", "label"],
  ["figcaption", "caption"],
  ["ul", "items"],
  ["ol", "items"],
  ["li", "item"],
  ["img", "media"],
]);

/** What a line is for, by the kit's type classes, whatever element it is on. */
const TYPE_CLASS_PARTS: ReadonlyMap<string, string> = new Map([
  ["od-title", "title"],
  ["od-h2", "title"],
  ["od-quote", "title"],
  ["od-lede", "support"],
  ["od-body", "support"],
  ["od-quote-cite", "support"],
  ["od-eyebrow", "label"],
  ["od-section-num", "label"],
  ["od-caption", "caption"],
]);

/** Tags that say what an element is whatever its type class, which then only sets its size. */
const STRUCTURAL_TAGS: ReadonlySet<string | undefined> = new Set(["ul", "ol", "li", "blockquote"]);

/** Step components, whose content belongs with what is around them. */
const STEP_WRAPPERS: ReadonlySet<unknown> = new Set(["Step", "Steps", "Stagger"]);

/** The slice of a compiled slide's tree that naming reads and writes: HTML and JSX elements. */
interface PartNode {
  type: string;
  tagName?: string;
  name?: unknown;
  value?: unknown;
  properties?: Record<string, unknown>;
  attributes?: ClickNode["attributes"];
  children?: PartNode[];
}

/** The part the kit's type classes name, or undefined when none of them does. */
export function typeClassPart(classes: readonly string[]): string | undefined {
  for (const name of classes) {
    const part = TYPE_CLASS_PARTS.get(name);
    if (part) return part;
  }
  return undefined;
}

/**
 * What an element is for. On a line of text a type class says more than the tag, so it wins; a
 * list and a block quote stay what they are.
 *
 * @param tag - The HTML tag, or undefined for a component.
 */
export function partOf(tag: string | undefined, classes: readonly string[]): string | undefined {
  const tagPart = tag === undefined ? undefined : TAG_PARTS.get(tag);
  return STRUCTURAL_TAGS.has(tag) ? tagPart : (typeClassPart(classes) ?? tagPart);
}

/** What a part becomes after its siblings' title: a second title or any heading supports it. */
export function partAfterTitle(
  tag: string | undefined,
  part: string | undefined,
): string | undefined {
  const isHeading = part === undefined && tag !== undefined && /^h[1-6]$/.test(tag);
  return part === "title" || isHeading ? "support" : part;
}

/** The classes a JSX element is given as a literal `className`. */
export function jsxClasses(node: Pick<ClickNode, "attributes">): string[] {
  const value = literalAttribute(node, "className");
  return typeof value === "string" ? value.split(/\s+/) : [];
}

const isJsx = (node: PartNode) =>
  node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement";

/** The HTML tag of a Markdown or JSX element; undefined for a component. */
function htmlTag(node: PartNode): string | undefined {
  if (node.type === "element") return node.tagName;
  return isJsx(node) && typeof node.name === "string" && /^[a-z][a-z\d]*$/.test(node.name)
    ? node.name
    : undefined;
}

function classesOf(node: PartNode): readonly string[] {
  if (isJsx(node)) return jsxClasses(node);
  const value = node.properties?.className;
  return Array.isArray(value) ? value.map(String) : [];
}

/** Whether a paragraph only wraps an image, so the image is the part and the paragraph is not. */
function holdsOnlyImages(node: PartNode): boolean {
  const visible = (node.children ?? []).filter(
    (child) => child.type !== "text" || String(child.value).trim() !== "",
  );
  return visible.length > 0 && visible.every((child) => htmlTag(child) === "img");
}

/** Whether something other than a block quote is the slide's title. */
function hasTitle(node: PartNode): boolean {
  return (node.children ?? []).some((child) => {
    const tag = htmlTag(child);
    if (tag !== "blockquote" && partOf(tag, classesOf(child)) === "title") return true;
    return hasTitle(child);
  });
}

/** The part the author or a deck's rehype plugin gave the element; undefined when none did. */
function authoredPart(node: PartNode): unknown {
  if (isJsx(node)) return literalAttribute(node, "data-deck-part");
  // A rehype plugin may write either spelling of the property.
  return node.properties?.["data-deck-part"] ?? node.properties?.dataDeckPart;
}

function writePart(node: PartNode, part: string): void {
  if (isJsx(node)) {
    // First, so an author's `{...props}` that carries its own part still wins.
    node.attributes = [
      { type: "mdxJsxAttribute", name: "data-deck-part", value: part },
      ...(node.attributes ?? []),
    ];
    return;
  }
  node.properties = { ...node.properties, "data-deck-part": part };
}

/** Where an element stands, which decides whether its tag names it. */
interface Place {
  /**
   * Whether a named line or list item is around it. A paragraph or a list in there belongs to
   * that part, so only a type class names a line.
   */
  readonly insidePart: boolean;
  /** Whether a block quote is what the slide says, rather than an aside. */
  readonly quoteIsTitle: boolean;
}

/** What an element is for where it stands, before its siblings are considered. */
function partInPlace(node: PartNode, tag: string | undefined, place: Place): string | undefined {
  const classes = classesOf(node);
  if (place.insidePart) return STRUCTURAL_TAGS.has(tag) ? undefined : typeClassPart(classes);
  const isAside = tag === "blockquote" && !place.quoteIsTitle;
  if (isAside || (tag === "p" && holdsOnlyImages(node))) return typeClassPart(classes);
  return partOf(tag, classes);
}

/**
 * Names the elements below `parent`.
 *
 * @param siblings - Whether the elements beside these already have their title. A step shares it
 *   with what is around the step, because it only decides when its content shows.
 */
function nameWithin(parent: PartNode, place: Place, siblings = { haveTitle: false }): void {
  for (const child of parent.children ?? []) {
    // Each child of a TwoCol is a column of its own.
    const group = parent.name === "TwoCol" ? { haveTitle: false } : siblings;
    const tag = htmlTag(child);
    const ownPart = partInPlace(child, tag, place);
    const part = group.haveTitle && !place.insidePart ? partAfterTitle(tag, ownPart) : ownPart;
    const authored = authoredPart(child);
    if (part && authored === undefined) writePart(child, part);
    if ((authored ?? part) === "title") group.haveTitle = true;
    const insidePart = place.insidePart || (part !== undefined && part !== "items");
    nameWithin(
      child,
      { ...place, insidePart },
      STEP_WRAPPERS.has(child.name) ? group : { haveTitle: false },
    );
  }
}

/** A rehype plugin that writes `data-deck-part`. The compiler adds it only to a themed deck. */
export const nameParts: typeof codeBlocks = () => (tree) => {
  nameWithin(tree, { insidePart: false, quoteIsTitle: !hasTitle(tree) });
};
