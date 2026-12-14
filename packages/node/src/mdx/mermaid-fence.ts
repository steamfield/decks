/**
 * Turns each ```mermaid fence into the framework's `<Mermaid>` component, and reads a fence's
 * `at=<n>` option and `%% step` blocks for the compiler and the click counter.
 */
import { type MermaidSteps, splitMermaidSteps } from "@react-decks/core";
import { DeckError } from "../dev/errors";
import { PUBLIC_SPECIFIERS } from "../dev/specifiers";

/**
 * The local name a slide with a mermaid fence gives the framework's component. Importing it
 * only into those slides keeps Mermaid out of decks that never draw a diagram, the single-file
 * export included.
 */
export const MERMAID_LOCAL = "DecksMermaid";

/** A mermaid fence read for compiling and counting. */
export interface MermaidFence extends MermaidSteps {
  /** The click on which step 1 shows; 1 or greater, 1 by default. */
  readonly at: number;
}

interface FenceNode {
  type: string;
  lang?: string | null;
  meta?: string | null;
  value?: string;
  data?: unknown;
  name?: string;
  attributes?: unknown[];
  position?: { start: { line: number; column: number } };
  children?: FenceNode[];
}

/**
 * Reads a mermaid fence's info-string options and splits its steps.
 *
 * @param start - Where the fence opens in the slide file, for the error location.
 * @throws {DeckError} When an option other than `at=<n>` is given, `at` is not a whole number
 *   from 1, or the fence's steps do not split (see `splitMermaidSteps`).
 */
export function parseMermaidFence(
  value: string,
  meta: string,
  file: string,
  start?: { line: number; column: number },
): MermaidFence {
  let at = 1;
  const seen = new Set<string>();
  for (const token of meta.trim().split(/\s+/).filter(Boolean)) {
    const match = /^at=(\d+)$/.exec(token);
    const value = match ? Number(match[1]) : Number.NaN;
    if (!match || seen.has("at") || !Number.isSafeInteger(value) || value < 1)
      throw new DeckError(
        `invalid mermaid fence option ${token}. A mermaid fence takes only at=<n>, a whole number from 1.`,
        file,
        start,
      );
    seen.add("at");
    at = value;
  }
  try {
    return { ...splitMermaidSteps(value), at };
  } catch (cause) {
    throw new DeckError(
      `mermaid fence: ${cause instanceof Error ? cause.message : String(cause)}`,
      file,
      start,
      { cause },
    );
  }
}

/** A literal number as an MDX JSX attribute value expression. */
function numberExpression(value: number) {
  return {
    type: "mdxJsxAttributeValueExpression",
    value: String(value),
    data: {
      estree: {
        type: "Program",
        sourceType: "module",
        body: [
          {
            type: "ExpressionStatement",
            expression: { type: "Literal", value, raw: String(value) },
          },
        ],
      },
    },
  };
}

/** `import { Mermaid as DecksMermaid } from "@steamfield/decks/motion"` as an MDX ESM node. */
function mermaidImport(): FenceNode {
  const value = `import { Mermaid as ${MERMAID_LOCAL} } from ${JSON.stringify(PUBLIC_SPECIFIERS.motion)};`;
  return {
    type: "mdxjsEsm",
    value,
    data: {
      estree: {
        type: "Program",
        sourceType: "module",
        body: [
          {
            type: "ImportDeclaration",
            specifiers: [
              {
                type: "ImportSpecifier",
                imported: { type: "Identifier", name: "Mermaid" },
                local: { type: "Identifier", name: MERMAID_LOCAL },
              },
            ],
            source: {
              type: "Literal",
              value: PUBLIC_SPECIFIERS.motion,
              raw: JSON.stringify(PUBLIC_SPECIFIERS.motion),
            },
          },
        ],
      },
    },
  };
}

/**
 * Remark plugin: replaces each fence whose language is `mermaid` with
 * `<DecksMermaid source="..." at={n} />`, where `source` is the fence text as written, and adds
 * the component's import to that slide only.
 *
 * @throws {DeckError} From `parseMermaidFence`, naming the slide file and the fence.
 */
export function mermaidFences() {
  return (tree: FenceNode, file: { path?: string }) => {
    let found = false;
    const visit = (node: FenceNode) => {
      for (const [index, child] of (node.children ?? []).entries()) {
        if (child.type === "code" && child.lang === "mermaid") {
          const source = child.value ?? "";
          const { at } = parseMermaidFence(
            source,
            child.meta ?? "",
            file.path ?? "",
            child.position?.start,
          );
          found = true;
          node.children?.splice(index, 1, {
            type: "mdxJsxFlowElement",
            name: MERMAID_LOCAL,
            attributes: [
              { type: "mdxJsxAttribute", name: "source", value: source },
              { type: "mdxJsxAttribute", name: "at", value: numberExpression(at) },
            ],
            children: [],
            position: child.position,
          });
        } else visit(child);
      }
    };
    visit(tree);
    if (found) tree.children?.unshift(mermaidImport());
  };
}
