/**
 * A Mermaid diagram on a slide, drawn from a ```mermaid fence and revealed in `%% step` blocks
 * on clicks, themed from the `--deck-diagram-*` variables.
 */
import type { ReactElement } from "react";

export interface MermaidProps {
  /** The fence text as written, `%% step` lines included. */
  readonly source: string;
  /** The click on which step 1 shows; 1 by default. */
  readonly at?: number;
}

/**
 * Renders a Mermaid fence. The compiler writes `<Mermaid>` in place of each ```mermaid fence;
 * authors do not write it by hand.
 *
 * @throws {Error} Not implemented yet.
 */
export function Mermaid(_props: MermaidProps): ReactElement {
  throw new Error("Mermaid is not implemented");
}
