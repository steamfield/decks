/**
 * Finds the parts of a rendered Mermaid SVG that steps reveal, and the block each belongs to.
 * It reads the SVG structure Mermaid 12.4.1 writes for flowchart and sequence diagrams.
 */
import { flowchartSteps } from "./flowchart-steps";
import { sequenceSteps } from "./sequence-steps";

/** An element of the diagram and the step block that reveals it. */
export interface StepPart {
  readonly element: Element;
  readonly block: number;
}

/** Sequence parts Mermaid numbers by statement (`data-id="i<n>"`). */
const STATEMENTS = ["message", "note", "control-structure"]
  .map((kind) => `[data-et="${kind}"][data-id]`)
  .join(", ");

/**
 * The parts of `svg` that belong to a block after block 0 or that can step back, for a
 * diagram of `kind` split into `blocks`. Other kinds have no stepped parts.
 */
export function stepParts(svg: SVGSVGElement, kind: string, blocks: readonly string[]): StepPart[] {
  if (blocks.length < 2) return [];
  if (kind === "flowchart") return flowchartParts(svg, blocks);
  if (kind === "sequence") return sequenceParts(svg, blocks);
  return [];
}

function flowchartParts(svg: SVGSVGElement, blocks: readonly string[]): StepPart[] {
  const { nodes, edges, subgraphs } = flowchartSteps(blocks);
  const prefix = `${svg.id}-`;
  const parts: StepPart[] = [];
  for (const node of svg.querySelectorAll("g.node")) {
    const id = /^flowchart-(.+)-\d+$/.exec(node.id.slice(prefix.length))?.[1];
    parts.push({ element: node, block: (id && nodes.get(id)) || 0 });
  }
  for (const cluster of svg.querySelectorAll("g.cluster"))
    parts.push({ element: cluster, block: subgraphs.get(cluster.id.slice(prefix.length)) ?? 0 });
  for (const edge of svg.querySelectorAll('[data-edge="true"]'))
    parts.push({ element: edge, block: edges.get(edge.getAttribute("data-id") ?? "") ?? 0 });
  for (const label of svg.querySelectorAll("g.edgeLabel > g.label[data-id]")) {
    const block = edges.get(label.getAttribute("data-id") ?? "") ?? 0;
    parts.push({ element: label.parentElement ?? label, block });
  }
  return parts;
}

function sequenceParts(svg: SVGSVGElement, blocks: readonly string[]): StepPart[] {
  const { participants, statements, activations } = sequenceSteps(blocks);
  const parts: StepPart[] = [];
  for (const statement of svg.querySelectorAll(STATEMENTS)) {
    const block = statements[Number(statement.getAttribute("data-id")?.slice(1))] ?? 0;
    parts.push({ element: statement, block });
    // A message's text is drawn as the sibling just before its line.
    for (
      let text = statement.previousElementSibling;
      text?.classList.contains("messageText");
      text = text.previousElementSibling
    )
      parts.push({ element: text, block });
  }
  for (const actor of svg.querySelectorAll('[data-et="participant"], [data-et="life-line"]'))
    parts.push({
      element: actor,
      block: participants.get(actor.getAttribute("data-id") ?? "") ?? 0,
    });
  // The boxes repeated under the lifelines carry the participant only in a `name` attribute.
  for (const box of svg.querySelectorAll("rect.actor-bottom[name]")) {
    const block = participants.get(box.getAttribute("name") ?? "") ?? 0;
    parts.push({ element: box.parentElement ?? box, block });
  }
  for (const [index, bar] of [...svg.querySelectorAll('rect[class^="activation"]')].entries())
    parts.push({ element: bar.parentElement ?? bar, block: activations[index] ?? 0 });
  return parts;
}
