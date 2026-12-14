/**
 * Marks each stepped part of a drawn diagram hidden, current or stepped back for the shown
 * block, finding the parts once per drawing.
 */
import { type RefObject, useLayoutEffect, useRef } from "react";
import styles from "./mermaid.module.css";
import { type PartState, partState } from "./reveal";
import { type StepPart, stepParts } from "./step-parts";

/** A fence's diagram type and step blocks, as `splitMermaidSteps` reads them. */
export interface DiagramSteps {
  readonly kind: string;
  readonly steps: readonly string[];
}

/**
 * Marks each part's state with a class in the SVG inside `canvas`. Whether the change
 * transitions is up to the classes on `canvas`.
 */
export function useStepStates(
  canvas: RefObject<HTMLElement | null>,
  markup: string | undefined,
  diagram: DiagramSteps,
  shown: number,
): void {
  const found = useRef<{ markup: string; parts: StepPart[] } | undefined>(undefined);

  useLayoutEffect(() => {
    const svg = canvas.current?.querySelector("svg");
    if (!svg || markup === undefined) return;
    const parts =
      found.current?.markup === markup
        ? found.current.parts
        : stepParts(svg, diagram.kind, diagram.steps);
    found.current = { markup, parts };
    for (const { element, block } of parts) markPart(element, partState(block, shown));
  }, [canvas, markup, diagram, shown]);
}

/** The CSS module class for each state. */
const STATE_CLASSES: Record<PartState, string | undefined> = {
  hidden: styles.hidden,
  current: styles.current,
  earlier: styles.earlier,
  shown: styles.shown,
};

function markPart(element: Element, state: PartState): void {
  for (const [name, className] of Object.entries(STATE_CLASSES))
    if (className) element.classList.toggle(className, name === state);
}
