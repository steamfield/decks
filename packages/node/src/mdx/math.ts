/**
 * The remark and rehype plugins every slide is compiled and scanned with: built-in math when
 * the deck sets `math: true`, then the deck's own `mdx` plugins.
 */
import { createRequire } from "node:module";
import rehypeKatex from "rehype-katex";
import remarkMath from "remark-math";
import type { PluggableList } from "unified";
import type { DeckConfig } from "../dev/config";

/** The slice of an mdast node that math handling reads. */
export interface MathTreeNode {
  type: string;
  value?: string;
  children?: MathTreeNode[];
  data?: unknown;
  position?: { start: { line: number } };
}

/**
 * Whether a paragraph holds one `$$...$$` and nothing else, which authors write as a one-line
 * display equation. Single `$` math is off, so every `inlineMath` node came from `$$`.
 */
export function isOneLineDisplayMath(paragraph: MathTreeNode): boolean {
  return (
    paragraph.type === "paragraph" &&
    paragraph.children?.length === 1 &&
    paragraph.children[0]?.type === "inlineMath"
  );
}

/** The `data` remark-math gives a display `math` node, which rehype-katex reads to pick the mode. */
function displayMathData(value: string) {
  return {
    hName: "pre",
    hChildren: [
      {
        type: "element",
        tagName: "code",
        properties: { className: ["language-math", "math-display"] },
        children: [{ type: "text", value }],
      },
    ],
  };
}

/** Replaces each one-line `$$...$$` paragraph below `node` with a display `math` node. */
function promoteOneLineDisplayMath(node: MathTreeNode): void {
  for (const [index, child] of (node.children ?? []).entries()) {
    const inline = child.children?.[0];
    if (inline && isOneLineDisplayMath(child)) {
      const value = inline.value ?? "";
      node.children?.splice(index, 1, {
        type: "math",
        value,
        data: displayMathData(value),
        position: child.position,
      });
    } else promoteOneLineDisplayMath(child);
  }
}

/** Remark plugin: makes a paragraph holding only `$$...$$` display math. */
function remarkOneLineDisplayMath() {
  return promoteOneLineDisplayMath;
}

const KATEX_STYLESHEET = "katex/dist/katex.min.css";
const require = createRequire(import.meta.url);

/**
 * The remark plugins for a deck's slides, in order: math syntax when `math` is on, then the
 * deck's `mdx.remarkPlugins`. The compiler, the click counter and the notes extraction all use
 * this list, so syntax math adds parses the same way in each.
 */
export function slideRemarkPlugins(config: DeckConfig): PluggableList {
  const deckPlugins = config.mdx?.remarkPlugins ?? [];
  if (!config.math) return [...deckPlugins];
  return [[remarkMath, { singleDollarTextMath: false }], remarkOneLineDisplayMath, ...deckPlugins];
}

/**
 * The rehype plugins for a deck's slides, in order: KaTeX rendering when `math` is on, then the
 * deck's `mdx.rehypePlugins`. The framework's code highlighting runs after these.
 */
export function slideRehypePlugins(config: DeckConfig): PluggableList {
  const deckPlugins = config.mdx?.rehypePlugins ?? [];
  if (!config.math) return [...deckPlugins];
  return [[rehypeKatex, { output: "htmlAndMathml" }], ...deckPlugins];
}

/**
 * An import specifier for KaTeX's stylesheet when the deck sets `math: true`, undefined
 * otherwise. The deck entry imports it, so it must resolve from the entry in `decks dev`,
 * `decks build` and the published package, where the deck itself does not depend on KaTeX.
 */
export function mathStylesheet(config: DeckConfig): string | undefined {
  if (!config.math) return undefined;
  return require.resolve(KATEX_STYLESHEET);
}
