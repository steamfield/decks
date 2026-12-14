/**
 * Draws a diagram's source once per source, holding `settled()` until the drawing (or its error
 * message) is on the page.
 */
import { registerSettleProbe } from "@react-decks/runtime";
import { type RefObject, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { readDiagramTheme } from "./diagram-theme";
import { type Drawing, drawDiagram } from "./draw-diagram";

/**
 * The drawing of `source`, or undefined while it renders or when there is nothing to draw
 * (`source` undefined). The theme is read from `host` when the render starts.
 */
export function useDiagramDrawing(
  source: string | undefined,
  host: RefObject<HTMLElement | null>,
): Drawing | undefined {
  const baseId = diagramId(useId());
  const [drawn, setDrawn] = useState<{ source: string; drawing: Drawing }>();
  const drawing = drawn !== undefined && drawn.source === source ? drawn.drawing : undefined;
  const busy = useRef(true);
  const renders = useRef(0);

  useLayoutEffect(() => {
    busy.current = source !== undefined && drawing === undefined;
  });
  useLayoutEffect(() => registerSettleProbe(() => busy.current, "mermaid diagram"), []);

  useEffect(() => {
    if (source === undefined || !host.current) return;
    let cancelled = false;
    // A fresh id per render: Mermaid removes any element that already has the id it renders to.
    renders.current += 1;
    const id = `${baseId}-${renders.current}`;
    void drawDiagram(id, source, readDiagramTheme(host.current)).then((drawing) => {
      if (cancelled) return;
      if ("cause" in drawing) console.error(drawing.cause);
      setDrawn({ source, drawing });
    });
    return () => {
      cancelled = true;
    };
  }, [source, baseId, host]);

  return drawing;
}

/** A React id made safe as an SVG id and in the CSS selectors Mermaid writes for it. */
function diagramId(reactId: string): string {
  return `mermaid-${reactId.replace(/[^A-Za-z0-9_-]/g, "")}`;
}
