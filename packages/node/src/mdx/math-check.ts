/**
 * Finds the TeX that KaTeX cannot parse in a slide, for `decks check`. The compiler renders a bad
 * expression as KaTeX's message in place of the figure, so only this check surfaces it before the
 * deck is presented.
 */
import katex from "katex";
import remarkFrontmatter from "remark-frontmatter";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { type PluggableList, unified } from "unified";
import { compileError } from "../dev/errors";
import { isOneLineDisplayMath, type MathTreeNode } from "./math";

/** A TeX expression KaTeX rejected, with the slide line it starts on. */
export interface MathError {
  readonly line: number;
  readonly message: string;
}

const parser = unified().use(remarkParse).use(remarkFrontmatter).use(remarkMdx);

/**
 * Collects every math node below `node` with the mode KaTeX renders it in. A paragraph holding
 * only `$$...$$` is rendered as display math by the compiler, so its expression is display too.
 */
function collectMath(node: MathTreeNode, found: { node: MathTreeNode; displayMode: boolean }[]) {
  const oneLine = isOneLineDisplayMath(node);
  for (const child of node.children ?? []) {
    // Speaker notes are not compiled into the slide, so their TeX is never rendered.
    if (isNotes(child)) continue;
    if (child.type === "math") found.push({ node: child, displayMode: true });
    else if (child.type === "inlineMath") found.push({ node: child, displayMode: oneLine });
    else collectMath(child, found);
  }
}

function isNotes(node: MathTreeNode): boolean {
  return (
    (node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") &&
    "name" in node &&
    node.name === "Notes"
  );
}

/**
 * Parses a slide with the deck's remark plugins and renders each math node with KaTeX, which
 * throws on invalid TeX. The slide's other content is not compiled.
 *
 * @param file - The slide file, for the error a slide that does not parse throws.
 * @returns One entry per invalid expression, in source order; empty when all parse.
 * @throws {DeckError} When the slide itself does not parse as MDX.
 */
export function findMathErrors(
  source: string,
  file: string,
  remarkPlugins: PluggableList,
): MathError[] {
  let tree: MathTreeNode;
  try {
    tree = parser().use(remarkPlugins).parse(source);
  } catch (cause) {
    throw compileError(cause, file);
  }
  const expressions: { node: MathTreeNode; displayMode: boolean }[] = [];
  collectMath(tree, expressions);
  const errors: MathError[] = [];
  for (const { node, displayMode } of expressions) {
    try {
      katex.renderToString(node.value ?? "", { throwOnError: true, displayMode });
    } catch (cause) {
      if (!(cause instanceof katex.ParseError)) throw cause;
      errors.push({ line: node.position?.start.line ?? 1, message: cause.message });
    }
  }
  return errors;
}
