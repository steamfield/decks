/**
 * A Mermaid diagram on a slide, drawn from a ```mermaid fence and revealed in `%% step` blocks
 * on clicks, themed from the `--deck-diagram-*` variables.
 */
import { splitMermaidSteps } from "@react-decks/core";
import { useSlide } from "@react-decks/runtime";
import { type ReactElement, useMemo, useRef } from "react";
import { motionMode } from "../tokens";
import type { Drawing } from "./draw-diagram";
import styles from "./mermaid.module.css";
import { shownBlock } from "./reveal";
import { useDiagramDrawing } from "./use-diagram-drawing";
import { type DiagramSteps, useStepStates } from "./use-step-states";

export interface MermaidProps {
  /** The fence text as written, `%% step` lines included. */
  readonly source: string;
  /** The click on which step 1 shows; 1 by default. */
  readonly at?: number;
}

/** The figure's name while its diagram is drawn. */
const DEFAULT_LABEL = "Diagram";

/**
 * Renders a Mermaid fence. The compiler writes `<Mermaid>` in place of each ```mermaid fence;
 * authors do not write it by hand.
 *
 * The whole diagram is laid out once; parts of blocks not yet reached are hidden, the newest
 * block is current and earlier ones step back. Outside the active play slide the marks apply
 * without a transition. A fence that does not split, or a diagram Mermaid cannot draw, shows
 * the message in place of the figure.
 *
 * @throws {Error} When `at` is not a whole number from 1.
 */
export function Mermaid({ source, at = 1 }: MermaidProps): ReactElement {
  const { clicks, isActive, renderContext } = useSlide();
  const figure = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const fence = useMemo(() => readFence(source), [source]);
  const diagram = "message" in fence ? NO_STEPS : fence;
  const shown = shownBlock(clicks, at, Math.max(1, diagram.steps.length));
  const drawing = useDiagramDrawing("message" in fence ? undefined : source, figure);
  const svg = drawing !== undefined && "svg" in drawing ? drawing.svg : undefined;
  useStepStates(canvas, svg, diagram, shown);
  // Only the active play slide moves, and only in live motion; otherwise each click's end state.
  const animate = renderContext === "slide" && isActive && motionMode() === "live";

  const message = failureOf(fence, drawing);
  if (message !== undefined)
    return (
      <figure ref={figure} className={styles.diagram}>
        <pre className={styles.error}>{message}</pre>
      </figure>
    );
  return (
    <figure
      ref={figure}
      role="img"
      aria-label={drawing && "label" in drawing ? drawing.label : DEFAULT_LABEL}
      className={styles.diagram}
    >
      <div
        ref={canvas}
        className={animate ? `${styles.canvas} ${styles.live}` : styles.canvas}
        // biome-ignore lint/security/noDangerouslySetInnerHtml: Mermaid's own SVG, sanitized by its strict security level.
        dangerouslySetInnerHTML={{ __html: svg ?? "" }}
      />
    </figure>
  );
}

/** Stands in for the blocks of a fence that did not split, which has nothing to reveal. */
const NO_STEPS: DiagramSteps = { kind: "", steps: [] };

/** The fence's kind and blocks, or the reason it does not split, to show in place. */
function readFence(source: string): DiagramSteps | { message: string } {
  try {
    return splitMermaidSteps(source);
  } catch (error) {
    if (error instanceof Error) return { message: `Diagram: ${error.message}` };
    throw error;
  }
}

/** The message to show instead of the diagram, if the fence or its drawing failed. */
function failureOf(
  fence: DiagramSteps | { message: string },
  drawing: Drawing | undefined,
): string | undefined {
  if ("message" in fence) return fence.message;
  return drawing !== undefined && "message" in drawing ? drawing.message : undefined;
}
