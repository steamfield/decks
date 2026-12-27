/** Finds text that is hard to read against what is painted around it, from pictures of the slide. */
import type { Page } from "playwright-core";

/** WCAG 2 AA asks 4.5:1 of text and 3:1 of large text. */
const NEEDED = 4.5;
const NEEDED_LARGE = 3;

export interface FaintText {
  ratio: number;
  needed: number;
  selector: string;
  excerpt: string;
}

interface Line {
  left: number;
  top: number;
  right: number;
  bottom: number;
  /** The font size in screen pixels. */
  size: number;
  needed: number;
  selector: string;
  excerpt: string;
}

/**
 * The texts on slide `slideNo` with less contrast than WCAG asks. `unmeasured` counts those it could
 * not measure, because a picture draws them or something moves behind them.
 */
export async function contrastFindings(
  page: Page,
  slideNo: number,
): Promise<{ faint: FaintText[]; unmeasured: number }> {
  const { lines, transparent } = await page.evaluate<{ lines: Line[]; transparent: number }>(
    textLines(slideNo),
  );
  if (lines.length === 0) return { faint: [], unmeasured: transparent };
  // The letters are the pixels that differ between the slide lettered in white and in black. A
  // shadow or a glow is in both, so it counts as what is behind the letters.
  const shown = await page.screenshot();
  const white = await lettered(page, "#fff");
  const black = await lettered(page, "#000");
  const ratios = await page.evaluate<(number | null)[]>(
    `(${measure})(${JSON.stringify([shown, white, black].map((png) => png.toString("base64")))}, ${JSON.stringify(lines)})`,
  );
  const texts = new Map<string, FaintText>();
  const unknown = new Set<string>();
  lines.forEach(({ needed, selector, excerpt }, index) => {
    const key = `${selector} ${excerpt}`;
    const ratio = ratios[index];
    if (ratio == null) unknown.add(key);
    else if (ratio < (texts.get(key)?.ratio ?? needed))
      texts.set(key, { ratio, needed, selector, excerpt });
  });
  return { faint: [...texts.values()], unmeasured: transparent + unknown.size };
}

/** The slide with all its text in `color`. Only letters change: borders and icons keep theirs. */
function lettered(page: Page, color: string): Promise<Buffer> {
  // The unused ids outrank a deck's own `!important` rules.
  const any = ":is(*, #a#a#a)";
  return page.screenshot({
    style: `${any}, ${any}::before, ${any}::after { transition: none !important; -webkit-text-fill-color: ${color} !important; }
      ${any}:is(text, tspan, textPath) { fill: ${color} !important; }`,
  });
}

const textLines = (slideNo: number) => String.raw`(() => {
  const slide = document.querySelector('[data-deck-slide="${slideNo}"][data-deck-active]');
  const frame = document.querySelector("#deck-frame");
  if (!slide || !frame) return { lines: [], transparent: 0 };
  const scale = frame.getBoundingClientRect().width / frame.offsetWidth;
  const lines = [];
  let transparent = 0;
  const walker = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const text = walker.currentNode.data.trim().replace(/\s+/g, " ");
    const element = walker.currentNode.parentElement;
    if (!text || !element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
    const style = getComputedStyle(element);
    const svg = element.namespaceURI.endsWith("/svg");
    const ink = svg ? style.fill : style.webkitTextFillColor;
    // Transparent text is drawn by its own background, or by a picture this cannot tell apart.
    if (/^rgba\(.*, 0\)$|\/ 0\)$|^none$/.test(ink) && !style.backgroundClip.includes("text")) {
      transparent++;
      continue;
    }
    // An SVG has units of its own, so its text is as large as the drawing is scaled.
    const zoom = svg ? Math.abs(element.getScreenCTM().d) / scale : 1;
    const size = parseFloat(style.fontSize) * zoom;
    const large = size >= (style.fontWeight >= 700 ? 18.66 : 24);
    const range = document.createRange();
    range.selectNodeContents(walker.currentNode);
    const characters = [...text];
    for (const box of range.getClientRects()) {
      lines.push({
        left: Math.max(0, Math.floor(box.left)),
        top: Math.max(0, Math.floor(box.top)),
        right: Math.min(innerWidth, Math.ceil(box.right)),
        bottom: Math.min(innerHeight, Math.ceil(box.bottom)),
        size: size * scale,
        needed: large ? ${NEEDED_LARGE} : ${NEEDED},
        selector: element.localName + (element.classList[0] ? "." + CSS.escape(element.classList[0]) : ""),
        excerpt: characters.length > 40 ? characters.slice(0, 39).join("") + "…" : text,
      });
    }
  }
  return { lines: lines.filter((line) => line.right > line.left && line.bottom > line.top), transparent };
})()`;

const measure = `async (pictures, lines) => {
  const [shown, white, black] = await Promise.all(pictures.map(async (png) => {
    const image = new Image();
    image.src = "data:image/png;base64," + png;
    await image.decode();
    const canvas = new OffscreenCanvas(image.width, image.height);
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(image, 0, 0);
    return context.getImageData(0, 0, image.width, image.height);
  }));
  const linear = Array.from({ length: 256 }, (_, value) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const luminance = (i) =>
    0.2126 * linear[shown.data[i]] + 0.7152 * linear[shown.data[i + 1]] + 0.0722 * linear[shown.data[i + 2]];
  const median = (values) => values.sort((a, b) => a - b)[values.length >> 1];

  /** The contrast in one stretch of a line: null if it cannot be measured, Infinity if it is blank. */
  function stretch(left, right, line) {
    const letters = [];
    let most = 0;
    for (let y = line.top; y < line.bottom; y++)
      for (let x = left; x < right; x++) {
        const i = (y * shown.width + x) * 4;
        const cover = white.data[i + 1] - black.data[i + 1];
        most = Math.max(most, cover);
        letters.push({ i, cover });
      }
    // Text this faint is not on the slide yet, or no longer.
    if (most < 26) return Infinity;
    const ink = letters.filter(({ cover }) => cover >= most * 0.9);
    // What is behind a letter is what shows right beside it, past its softened edge. A blurred
    // shadow can round to slightly different values under white and black letters.
    const beside = new Set();
    for (const { i } of ink)
      for (let dy = -3; dy <= 3; dy++)
        for (let dx = -3; dx <= 3; dx++) beside.add(i + (dy * shown.width + dx) * 4);
    const around = letters.filter(({ i, cover }) => cover <= 4 && beside.has(i));
    if (around.length < 12) return null;
    const a = median(ink.map(({ i }) => luminance(i)));
    const b = median(around.map(({ i }) => luminance(i)));
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }

  return lines.map((line) => {
    // Light can change along a line, so each stretch of a few letters counts by itself.
    const count = Math.max(1, Math.round((line.right - line.left) / Math.max(line.size * 1.5, 40)));
    const width = (line.right - line.left) / count;
    const ratios = [];
    for (let n = 0; n < count; n++)
      ratios.push(stretch(Math.round(line.left + n * width), Math.round(line.left + (n + 1) * width), line));
    const known = ratios.filter((ratio) => ratio !== null);
    // A blank stretch says nothing about one that could not be measured.
    const lowest = Math.min(...known);
    return lowest === Infinity && known.length < ratios.length ? null : lowest;
  });
}`;
