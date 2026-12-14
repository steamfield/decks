/**
 * Reads a diagram's colours and font from the `--deck-diagram-*` variables where it sits, in
 * values Mermaid can take.
 */
import { toRgb } from "./css-color";

/** The resolved colours (`rgb()`/`rgba()`) and font family a diagram is drawn with. */
export interface DiagramTheme {
  readonly fontFamily: string;
  readonly text: string;
  readonly line: string;
  readonly nodeFill: string;
  readonly nodeStroke: string;
  readonly groupFill: string;
  readonly noteFill: string;
  readonly labelFill: string;
}

/** Unset by default: an edge label's box then takes the colour behind the diagram. */
const LABEL_FILL = "--deck-diagram-label-fill";

/**
 * Resolves the theme variables as they apply inside `host`. A computed custom property is the
 * token text as written (`color-mix(in srgb, currentColor 8%, transparent)`), so each one is
 * set as a probe element's `color` and read back resolved.
 *
 * @throws {Error} When the browser gives no 2D canvas context to convert colours.
 */
export function readDiagramTheme(host: Element): DiagramTheme {
  const probe = document.createElement("span");
  probe.hidden = true;
  host.append(probe);
  try {
    // An unset --deck-diagram-font leaves font-family to inherit the slide's font.
    probe.style.fontFamily = "var(--deck-diagram-font)";
    const resolve = (variable: string, backdrop?: string): string => {
      probe.style.color = `var(${variable})`;
      return toRgb(getComputedStyle(probe).color, backdrop);
    };
    const backdrop = backdropOf(host);
    return {
      fontFamily: getComputedStyle(probe).fontFamily,
      text: resolve("--deck-diagram-text"),
      line: resolve("--deck-diagram-line"),
      nodeFill: resolve("--deck-diagram-node-fill"),
      nodeStroke: resolve("--deck-diagram-node-stroke"),
      groupFill: resolve("--deck-diagram-group-fill"),
      // A note sits over lifelines, so its fill is made opaque over the colour behind it.
      noteFill: resolve("--deck-diagram-note-fill", backdrop),
      labelFill: getComputedStyle(host).getPropertyValue(LABEL_FILL).trim()
        ? resolve(LABEL_FILL)
        : backdrop,
    };
  } finally {
    probe.remove();
  }
}

/**
 * The first opaque background behind `host`. Parts drawn over lines (an edge label's box, which
 * Mermaid paints at half opacity, and a note) need it to hide the line under them.
 */
function backdropOf(host: Element): string {
  for (let element: Element | null = host; element; element = element.parentElement) {
    const background = toRgb(getComputedStyle(element).backgroundColor);
    if (background.startsWith("rgb(")) return background;
  }
  return toRgb("Canvas");
}
