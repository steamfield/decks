/**
 * Converts any colour the browser understands into the `rgb()` or `rgba()` form Mermaid's
 * colour parser accepts. Chromium serializes `color-mix()` as `color(srgb ...)` and keeps
 * `oklch()` as written, and Mermaid rejects both.
 */

let painter: CanvasRenderingContext2D | undefined;

/**
 * The sRGB `rgb(r, g, b)` (or `rgba(r, g, b, a)` when translucent) of a computed CSS colour,
 * read back from a one-pixel canvas so every colour space resolves the same way. With a
 * `backdrop`, the colour is painted over it, so the result is that opaque mix.
 *
 * @throws {Error} When the browser gives no 2D canvas context.
 */
export function toRgb(color: string, backdrop?: string): string {
  const context = canvasContext();
  context.clearRect(0, 0, 1, 1);
  if (backdrop !== undefined) {
    context.fillStyle = backdrop;
    context.fillRect(0, 0, 1, 1);
  }
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red = 0, green = 0, blue = 0, alpha = 0] = context.getImageData(0, 0, 1, 1).data;
  if (alpha === 255) return `rgb(${red}, ${green}, ${blue})`;
  return `rgba(${red}, ${green}, ${blue}, ${Math.round((alpha / 255) * 1000) / 1000})`;
}

function canvasContext(): CanvasRenderingContext2D {
  if (painter) return painter;
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Mermaid theme needs a 2D canvas context, got null");
  painter = context;
  return context;
}
