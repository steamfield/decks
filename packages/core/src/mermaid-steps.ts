/**
 * Splits a Mermaid fence into click steps at `%% step` lines. The compiler counts the steps
 * and the diagram component reveals them, so both read a fence the same way.
 */

/** A Mermaid fence split at its `%% step` lines. */
export interface MermaidSteps {
  /**
   * The diagram type: `flowchart` (also written `graph`), `sequence` (`sequenceDiagram`), or
   * any other type's first word as written, such as `classDiagram`.
   */
  readonly kind: string;
  /**
   * The fence's lines in blocks, without the marker lines. Block 0 shows from the start; block
   * `n` is added on the slide's `n`th step.
   */
  readonly steps: readonly string[];
}

/** Diagram types whose parts can be revealed in steps. */
export const STEPPED_MERMAID_KINDS: readonly string[] = ["flowchart", "sequence"];

const MARKER = /^\s*%%\s*step\s*$/;

/**
 * Splits a Mermaid fence's text into its diagram type and its step blocks.
 *
 * @throws {Error} When the fence has no diagram type line, a marker comes before that line, a
 *   step block holds nothing but blank lines and comments, or markers are used in a diagram
 *   type other than flowchart or sequence. The message names the fence line (1-based).
 */
export function splitMermaidSteps(source: string): MermaidSteps {
  const lines = source.split(/\r?\n/);
  const blocks: string[][] = [[]];
  const markerLines: number[] = [];
  let kind: string | undefined;
  let inFrontmatter = false;
  for (const [index, line] of lines.entries()) {
    const trimmed = line.trim();
    if (MARKER.test(line)) {
      if (kind === undefined)
        throw new Error(`line ${index + 1}: %% step comes before the diagram type line`);
      markerLines.push(index + 1);
      blocks.push([]);
      continue;
    }
    blocks.at(-1)?.push(line);
    if (kind !== undefined) continue;
    // A `---` block at the top is Mermaid's frontmatter (title, config), not the diagram.
    if (trimmed === "---") {
      inFrontmatter = !inFrontmatter;
      continue;
    }
    if (inFrontmatter || trimmed === "" || trimmed.startsWith("%%")) continue;
    const word = trimmed.split(/\s+/)[0] ?? "";
    kind =
      word === "graph" || word === "flowchart"
        ? "flowchart"
        : word === "sequenceDiagram"
          ? "sequence"
          : word;
  }
  if (kind === undefined)
    throw new Error("the fence has no diagram type line, such as flowchart LR");
  if (markerLines.length > 0 && !STEPPED_MERMAID_KINDS.includes(kind))
    throw new Error(
      `line ${markerLines[0]}: %% step works in flowchart and sequence diagrams, not ${kind}`,
    );
  for (const [index, block] of blocks.entries()) {
    if (index === 0) continue;
    const content = block.some((line) => line.trim() !== "" && !line.trim().startsWith("%%"));
    if (!content) throw new Error(`line ${markerLines[index - 1]}: step ${index} is empty`);
  }
  return { kind, steps: blocks.map((block) => block.join("\n")) };
}
