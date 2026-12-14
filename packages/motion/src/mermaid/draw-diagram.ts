/**
 * Draws a Mermaid source to SVG markup: loads Mermaid on first use, waits for the diagram's
 * font, renders in turn with other diagrams, and clears what a failed render leaves behind.
 */
import type { DiagramTheme } from "./diagram-theme";
import { mermaidConfig } from "./mermaid-config";
import { inTurn } from "./render-queue";

/**
 * A drawn diagram's markup and accessible name, or the message to show in its place and the
 * error behind it.
 */
export type Drawing =
  | { readonly svg: string; readonly label: string }
  | { readonly message: string; readonly cause: unknown };

/** The font size Mermaid measures labels at, so the font is loaded at the size it is used. */
const LABEL_FONT_SIZE = "16px";

/**
 * Renders `source` as an SVG whose id is `id`. A failure is a result, not a throw: a missing
 * Mermaid chunk becomes "Diagram failed to load: ...", a parse or render error Mermaid's message.
 */
export async function drawDiagram(
  id: string,
  source: string,
  theme: DiagramTheme,
): Promise<Drawing> {
  let mermaid: typeof import("mermaid").default;
  try {
    mermaid = (await import("mermaid")).default;
  } catch (cause) {
    return { message: `Diagram failed to load: ${messageOf(cause)}`, cause };
  }
  return inTurn(async () => {
    try {
      // Mermaid measures each label once; a font that arrives later would overflow its box.
      await document.fonts.load(`${LABEL_FONT_SIZE} ${theme.fontFamily}`);
      mermaid.initialize(mermaidConfig(theme));
      const { svg } = await mermaid.render(id, source);
      return { svg, label: accessibleName(svg) };
    } catch (cause) {
      return { message: messageOf(cause), cause };
    } finally {
      removeLeftovers(id);
    }
  });
}

/** The diagram's `accTitle`, which Mermaid writes as the SVG's `title`, else "Diagram". */
function accessibleName(svg: string): string {
  const title = new DOMParser().parseFromString(svg, "text/html").querySelector("title");
  return title?.textContent?.trim() || "Diagram";
}

function messageOf(cause: unknown): string {
  return cause instanceof Error ? cause.message : String(cause);
}

/** Mermaid renders inside temporary `d<id>` / `i<id>` elements in the body and may leave them. */
function removeLeftovers(id: string): void {
  for (const leftover of [`d${id}`, `i${id}`, id])
    if (document.getElementById(leftover)?.parentElement === document.body)
      document.getElementById(leftover)?.remove();
}
