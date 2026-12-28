/** Compare rendered pixels and lay out the selected moments in Chromium. */
import type { Page } from "playwright-core";
import { sheetIndices } from "./film-plan";

/**
 * Renders the frames as a labelled sheet, each in a cell the shape of the first.
 * @throws If Chromium cannot decode or paint a frame.
 */
export async function contactSheet(
  page: Page,
  frames: Buffer[],
  captions: readonly string[],
  count = frames.length,
) {
  const figures = frames.map(
    (frame, i) => `<figure>
 <img alt="" src="data:image/png;base64,${frame.toString("base64")}">
 <figcaption>${captions[i]}</figcaption>
 </figure>`,
  );
  // A PNG's width and height are the two numbers after its header.
  const shape = `${frames[0]?.readUInt32BE(16)} / ${frames[0]?.readUInt32BE(20)}`;
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>
    * { box-sizing: border-box }
    body { margin: 0; color: #fff; background: #202124; font: 14px/20px monospace }
    main { display: grid; grid-template-columns: repeat(${Math.min(count, frames.length, 3)}, minmax(0, 1fr)) }
    figure { margin: 0 }
    img { display: block; width: 100%; aspect-ratio: ${shape}; object-fit: contain }
    figcaption { padding: 2px 6px }
  </style><main>${figures.join("")}</main>`);
  await page.evaluate("Promise.all(Array.from(document.images, img => img.decode()))");
  if (frames.length > count) {
    const indices = sheetIndices(await distances(page), count);
    await page.evaluate(`Array.from(document.querySelectorAll("figure")).forEach((figure,i)=>{
      if (!${JSON.stringify(indices)}.includes(i)) figure.remove();
    })`);
  }
  return page.getByRole("main").screenshot({ type: "png" });
}

function distances(page: Page) {
  return page.evaluate<number[]>(`(() => {
    const canvas = document.createElement("canvas");
    // Compare thumbnails so subpixel changes in text don't outweigh moving shapes.
    canvas.width = 240;
    canvas.height = 135;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Cannot compare film frames without a canvas");
    let previous;
    let total = 0;
    return Array.from(document.images, (img) => {
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      if (previous)
        for (let i = 0; i < pixels.length; i++)
          total += Math.abs((pixels[i] ?? 0) - (previous[i] ?? 0));
      previous = pixels;
      return total;
    });
  })()`);
}
