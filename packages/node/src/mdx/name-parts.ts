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
 * What an element is for. A type class says more than a tag, so it wins.
 *
 * @param tag - The HTML tag, or undefined for a component.
 */
export function partOf(tag: string | undefined, classes: readonly string[]): string | undefined {
  return typeClassPart(classes) ?? (tag === undefined ? undefined : TAG_PARTS.get(tag));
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

/** Writes the part unless the author named the element. */
function writePart(node: PartNode, part: string): void {
  if (isJsx(node)) {
    const attributes = node.attributes ?? [];
    if (attributes.some((own) => own.type === "mdxJsxAttribute" && own.name === "data-deck-part"))
      return;
    // First, so an author's `{...props}` that carries its own part still wins.
    node.attributes = [
      { type: "mdxJsxAttribute", name: "data-deck-part", value: part },
      ...attributes,
    ];
    return;
  }
  const properties = node.properties ?? {};
  // A deck's rehype plugin may write either spelling of the property.
  if ("data-deck-part" in properties || "dataDeckPart" in properties) return;
  node.properties = { ...properties, "data-deck-part": part };
}

/**
 * Names the elements below `parent`.
 *
 * @param insidePart - Whether a named line or list item is around them. A paragraph or a list in
 *   there belongs to that part, so only a type class names one.
 * @param quoteIsTitle - Whether a block quote is what the slide says, rather than an aside.
 */
function nameWithin(parent: PartNode, insidePart: boolean, quoteIsTitle: boolean): void {
  for (const child of parent.children ?? []) {
    const tag = htmlTag(child);
    const tagSaysNothing =
      insidePart ||
      (tag === "blockquote" && !quoteIsTitle) ||
      (tag === "p" && holdsOnlyImages(child));
    const part = partOf(tagSaysNothing ? undefined : tag, classesOf(child));
    if (part) writePart(child, part);
    nameWithin(child, insidePart || (part !== undefined && part !== "items"), quoteIsTitle);
  }
}

/** A rehype plugin that writes `data-deck-part`. The compiler adds it only to a themed deck. */
export const nameParts: typeof codeBlocks = () => (tree) => {
  nameWithin(tree, false, !hasTitle(tree));
};
