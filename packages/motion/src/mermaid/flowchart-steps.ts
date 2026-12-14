/**
 * Reads a flowchart's `%% step` blocks into the block each node, edge and subgraph belongs to,
 * keyed the way Mermaid 12 names them in the SVG it renders.
 */

/** The step block of each flowchart part, by the id Mermaid gives it. */
export interface FlowchartSteps {
  /** Node id to the first block whose lines mention the node. */
  readonly nodes: ReadonlyMap<string, number>;
  /** Edge id (`L_<start>_<end>_<counter>`, as Mermaid writes it) to its line's block. */
  readonly edges: ReadonlyMap<string, number>;
  /** Subgraph id to the block where the `subgraph` line opens. */
  readonly subgraphs: ReadonlyMap<string, number>;
}

/** Lines that style or annotate parts but declare none, so they show from click 0. */
const NOT_A_STATEMENT =
  /^(?:%%|flowchart\b|graph\b|style\b|classDef\b|class\b|linkStyle\b|click\b|direction\b|accTitle\b|accDescr\b|end$|[{}]$)/;
const SUBGRAPH = /^subgraph\s+([^\s[]+)\s*(?:\[.*)?$/;
/** A link carrying its text between two halves: `A -- text --> B`, `A -. text .-> B`. */
const TEXT_LINK = /(^|\s)(?:--|==|-\.)\s+.+?\s+(?:-{2,}|={2,}|\.-+)[>ox]?(?=\s|$)/g;
const LINK = /\s*<?(?:-{2,}|={2,}|-\.+-|~{3,})[>ox]?\s*/;
const OPENERS: Record<string, string> = { "[": "]", "(": ")", "{": "}" };

/**
 * Maps each node, edge and subgraph of a flowchart to the step block that reveals it.
 *
 * Node ids, edges and subgraphs this reader does not recognise (a subgraph titled with spaces
 * and no id, an edge with a user-defined id) are absent, and the caller shows them from click 0.
 */
export function flowchartSteps(blocks: readonly string[]): FlowchartSteps {
  const nodes = new Map<string, number>();
  const edges = new Map<string, number>();
  const subgraphs = new Map<string, number>();
  const pairs = new Map<string, number>();
  for (const [block, text] of blocks.entries()) {
    for (const statement of statementsOf(text)) {
      const subgraph = SUBGRAPH.exec(statement);
      if (subgraph?.[1]) {
        if (!subgraphs.has(subgraph[1])) subgraphs.set(subgraph[1], block);
        continue;
      }
      if (NOT_A_STATEMENT.test(statement)) continue;
      const chain = nodeChain(statement);
      for (const group of chain)
        for (const node of group) if (!nodes.has(node)) nodes.set(node, block);
      for (const [index, starts] of chain.entries())
        for (const start of starts)
          for (const end of chain[index + 1] ?? []) edges.set(edgeId(pairs, start, end), block);
    }
  }
  return { nodes, edges, subgraphs };
}

/** Splits on newlines and on `;` outside a label, so `A["x; y"]` stays one statement. */
function statementsOf(text: string): string[] {
  const statements: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    let depth = 0;
    let quoted = false;
    let start = 0;
    for (let index = 0; index < line.length; index++) {
      const char = line[index];
      if (char === '"') quoted = !quoted;
      else if (quoted) continue;
      else if (char === "[" || char === "(" || char === "{") depth++;
      else if ((char === "]" || char === ")" || char === "}") && depth > 0) depth--;
      else if (char === ";" && depth === 0) {
        statements.push(line.slice(start, index));
        start = index + 1;
      }
    }
    statements.push(line.slice(start));
  }
  return statements.map((statement) => statement.trim()).filter((statement) => statement !== "");
}

/** The node ids of a statement, one group per side of each link (`A & B --> C` is [[A, B], [C]]). */
function nodeChain(statement: string): string[][] {
  const bare = withoutLabels(statement).replace(TEXT_LINK, "$1 --> ");
  return bare
    .split(LINK)
    .map((side) =>
      side
        .split("&")
        .map(
          (member) =>
            member
              .trim()
              .split(/\s+/)[0]
              ?.replace(/:::\S*$|@$/, "") ?? "",
        )
        .filter((id) => id !== ""),
    )
    .filter((group) => group.length > 0);
}

/**
 * Blanks out node shapes and labels (`[...]`, `(...)`, `{...}`, `>...]`, `|...|`, quoted
 * text), so only ids and links are left to split.
 */
function withoutLabels(statement: string): string {
  let bare = "";
  let index = 0;
  while (index < statement.length) {
    const char = statement[index] ?? "";
    const previous = statement[index - 1] ?? "";
    const close =
      OPENERS[char] ??
      (char === "|" ? "|" : char === '"' ? '"' : char === ">" && /\w/.test(previous) ? "]" : "");
    if (close === "") {
      bare += char;
      index += 1;
      continue;
    }
    index = skipTo(statement, index + 1, close);
    bare += " ";
  }
  return bare;
}

/** The index just past the `close` that balances an opener, honouring nested brackets. */
function skipTo(text: string, from: number, close: string): number {
  let index = from;
  while (index < text.length) {
    const char = text[index] ?? "";
    if (char === close) return index + 1;
    const inner = OPENERS[char] ?? (char === '"' && close !== '"' ? '"' : undefined);
    index = inner === undefined ? index + 1 : skipTo(text, index + 1, inner);
  }
  return index;
}

/**
 * Mermaid 12.4.1 numbers a repeated link between the same two nodes 0, 2, 3, ... (the count of
 * earlier links plus one), so the ids match only when counted the same way.
 */
function edgeId(pairs: Map<string, number>, start: string, end: string): string {
  const key = `${start}\u0000${end}`;
  const earlier = pairs.get(key) ?? 0;
  pairs.set(key, earlier + 1);
  return `L_${start}_${end}_${earlier === 0 ? 0 : earlier + 1}`;
}
