/** Finds content a slide loses at its settled click: overflow, cropped text and broken images. */

import type { Page } from "playwright-core";
import { DeckError } from "./errors";

type LayoutFinding =
  | { kind: "image"; src: string }
  | {
      kind: "outside" | "clipped";
      pixels: number;
      side: "left" | "right" | "top" | "bottom";
      selector: string;
      excerpt: string;
    };

/**
 * The layout findings of the active slide, in document order. An image is reported by the source
 * its author wrote, or the `srcset` candidate the browser chose, with a long data URL cut short.
 *
 * @throws {DeckError} When the deck settled at another hash or the slide is not on the canvas.
 */
export async function layoutFindings(
  page: Page,
  slideNo: number,
  expectedHash: string,
): Promise<LayoutFinding[]> {
  const result = await page.evaluate<LayoutFinding[] | string>(String.raw`(() => {
    const expectedHash = ${JSON.stringify(expectedHash)};
    if (location.hash !== expectedHash)
      return "Expected " + expectedHash + ", but the deck settled at " + (location.hash || "an empty hash") + ".";
    const canvas = document.querySelector("#deck-frame");
    const slide = canvas?.querySelector('[data-deck-slide="${slideNo}"][data-deck-active]');
    if (!canvas || !slide) return "The requested slide is missing from the canvas.";
    const frame = canvas.getBoundingClientRect();
    const findings = [];

    function hasEmptyClip(element, clip, bounds) {
      if (!clip.startsWith("rect(")) return false;
      const [top, right, bottom, left] = clip.slice(5, -1).split(/,\s*/);
      // Legacy clip resolves auto to the corresponding border-box edge.
      const xStart = left === "auto" ? 0 : parseFloat(left);
      const yStart = top === "auto" ? 0 : parseFloat(top);
      const xEnd = right === "auto" ? (element.offsetWidth ?? bounds.width) : parseFloat(right);
      const yEnd = bottom === "auto" ? (element.offsetHeight ?? bounds.height) : parseFloat(bottom);
      return xEnd <= xStart || yEnd <= yStart;
    }

    // With an empty alt the browser collapses a broken image to nothing, unlike one its author
    // sized to zero, whose computed (not used) size is a length.
    function isCollapsed(image, dimension) {
      return image.getBoundingClientRect()[dimension] === 0 &&
        image.computedStyleMap().get(dimension)?.toString() === "auto";
    }

    function brokenImageSource(element) {
      if (!(element instanceof HTMLImageElement) || !element.complete || element.naturalWidth > 0)
        return "";
      const written = element.getAttribute("src")?.trim() ?? "";
      const chosen = element.currentSrc;
      const source = chosen && chosen !== element.src ? chosen : written;
      return source.startsWith("data:") && source.length > 60 ? source.slice(0, 59) + "…" : source;
    }

    function isOnCanvas(image, bounds, visible) {
      const width = isCollapsed(image, "width") ? 1 : bounds.width;
      const height = isCollapsed(image, "height") ? 1 : bounds.height;
      return (
        Math.min(bounds.left + width, visible.right, frame.right) >
          Math.max(bounds.left, visible.left, frame.left) &&
        Math.min(bounds.top + height, visible.bottom, frame.bottom) >
          Math.max(bounds.top, visible.top, frame.top)
      );
    }

    // The part of the page clipping ancestors leave visible; content outside it is cropped on purpose.
    function visit(element, ancestorReported, visible, ancestorImagesOnly) {
      // Decoration may overhang the slide on purpose, but the audience still sees its broken images.
      const imagesOnly =
        ancestorImagesOnly ||
        element.matches('[data-deck-layer="above"], [data-deck-layer="credit"]') ||
        (element.getAttribute("aria-hidden") === "true" && !element.textContent?.trim());
      const style = getComputedStyle(element);
      const bounds = element.getBoundingClientRect();
      const brokenSource = brokenImageSource(element);
      const collapsedImage =
        brokenSource && (isCollapsed(element, "width") || isCollapsed(element, "height"));
      const tinyClippedBox =
        !collapsedImage &&
        style.display !== "contents" &&
        bounds.width <= 1 && bounds.height <= 1 &&
        (style.overflowX !== "visible" || style.overflowY !== "visible");
      if (tinyClippedBox || style.clipPath === "inset(50%)" || hasEmptyClip(element, style.clip, bounds))
        return;

      let reported = ancestorReported;
      const isVisible = element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
      if (isVisible && brokenSource && isOnCanvas(element, bounds, visible))
        findings.push({ kind: "image", src: brokenSource });
      if (isVisible && !imagesOnly) {
        let outside;
        const shown = {
          left: Math.max(bounds.left, visible.left),
          right: Math.min(bounds.right, visible.right),
          top: Math.max(bounds.top, visible.top),
          bottom: Math.min(bounds.bottom, visible.bottom),
        };
        if (!ancestorReported && shown.right > shown.left && shown.bottom > shown.top) {
          const edges = [
            { side: "left", pixels: frame.left - shown.left },
            { side: "right", pixels: shown.right - frame.right },
            { side: "top", pixels: frame.top - shown.top },
            { side: "bottom", pixels: shown.bottom - frame.bottom },
          ];
          outside = edges.reduce((largest, edge) =>
            edge.pixels > largest.pixels ? edge : largest,
          );
        }
        const extendsCanvas = outside && outside.pixels > 1;
        // overflow: clip crops on purpose (a camera viewport, a text mask); hidden, auto and
        // scroll are where text is lost by accident.
        const crops = (overflow) => overflow !== "visible" && overflow !== "clip";
        const horizontal = crops(style.overflowX) ? element.scrollWidth - element.clientWidth : 0;
        const bottom = crops(style.overflowY) ? element.scrollHeight - element.clientHeight : 0;
        const clipped = Math.max(horizontal, bottom);

        if (extendsCanvas || clipped > 1) {
          const text = (element instanceof HTMLElement ? element.innerText : element.textContent)
            ?.trim()
            .replace(/\s+/g, " ") ?? "";
          const characters = [...text];
          const excerpt = characters.length > 40 ? characters.slice(0, 39).join("") + "…" : text;
          const tag = element.localName;
          const firstClass = element.classList.item(0);
          const selector = firstClass ? tag + "." + CSS.escape(firstClass) : tag;
          if (extendsCanvas) {
            findings.push({ kind: "outside", ...outside, selector, excerpt });
            reported = true;
          }
          if (clipped > 1 && text) {
            const inlineEnd = style.direction === "rtl" ? "left" : "right";
            findings.push({
              kind: "clipped",
              pixels: clipped,
              side: horizontal > bottom ? inlineEnd : "bottom",
              selector,
              excerpt,
            });
            reported = true;
          }
        }
      }
      if (element.localName === "svg") return;
      const inner = {
        left: style.overflowX === "visible" ? visible.left : Math.max(visible.left, bounds.left),
        right: style.overflowX === "visible" ? visible.right : Math.min(visible.right, bounds.right),
        top: style.overflowY === "visible" ? visible.top : Math.max(visible.top, bounds.top),
        bottom: style.overflowY === "visible" ? visible.bottom : Math.min(visible.bottom, bounds.bottom),
      };
      for (const child of element.children) visit(child, reported, inner, imagesOnly);
    }

    visit(slide, false, { left: -Infinity, right: Infinity, top: -Infinity, bottom: Infinity }, false);
    return findings;
  })()`);
  if (typeof result === "string") throw new DeckError(result);
  return result;
}
