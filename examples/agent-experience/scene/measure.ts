/** Reads text the browser has laid out into lines the room can draw. */
import type { Line } from "./scene";

/** The page's box on screen, and how many page pixels it is wide. */
export interface PageBox {
  readonly left: number;
  readonly top: number;
  /** Screen pixels to a page pixel. */
  readonly scale: number;
}

/** Canvas fonts take a width as a keyword only. */
const STRETCH: Readonly<Record<string, string>> = { "75%": "condensed", "100%": "normal" };

let ruler: CanvasRenderingContext2D | undefined;

/**
 * The lines of text inside `element`, wherever CSS has put and broken them.
 *
 * @throws {Error} when the text is set at a width the canvas has no keyword for.
 */
export function measureLines(element: Element, page: PageBox): Line[] {
  const lines: Line[] = [];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (!parent || !node.textContent?.trim()) continue;
    const style = getComputedStyle(parent);
    const font = `${style.fontWeight} ${stretch(style.fontStretch)} ${style.fontSize} ${style.fontFamily}`;
    const spacing = Number.parseFloat(style.letterSpacing) || 0;
    const { ascent, descent } = metrics(font);
    for (const { text, box } of brokenLines(node)) {
      const height = box.height / page.scale;
      lines.push({
        text,
        x: round((box.left - page.left) / page.scale),
        y: round((box.top - page.top) / page.scale + (height * ascent) / (ascent + descent)),
        font,
        spacing,
        color: style.color,
      });
    }
  }
  return lines;
}

/** Splits a text node where the browser wrapped it, by watching each character's box. */
function brokenLines(node: Node): { text: string; box: DOMRect }[] {
  const text = node.textContent ?? "";
  const range = document.createRange();
  const lines: { text: string; box: DOMRect }[] = [];
  for (let i = 0; i < text.length; i++) {
    range.setStart(node, i);
    range.setEnd(node, i + 1);
    const box = range.getClientRects()[0];
    if (!box) continue; // a collapsed space
    const last = lines.at(-1);
    if (last && Math.abs(last.box.top - box.top) < box.height / 2) last.text += text[i];
    else if (text[i]?.trim()) lines.push({ text: text[i] ?? "", box });
  }
  return lines.map(({ text, box }) => ({ text: text.trimEnd(), box }));
}

function metrics(font: string): { ascent: number; descent: number } {
  ruler ??= document.createElement("canvas").getContext("2d") ?? undefined;
  if (!ruler) throw new Error("A 2D canvas is not available in this browser.");
  ruler.font = font;
  const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = ruler.measureText("");
  return { ascent, descent };
}

function stretch(percent: string): string {
  const keyword = STRETCH[percent];
  if (!keyword) throw new Error(`The room cannot draw type at font-stretch ${percent}.`);
  return keyword;
}

const round = (n: number) => Math.round(n * 100) / 100;
