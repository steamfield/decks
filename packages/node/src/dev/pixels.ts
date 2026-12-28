/** Reads the pixels of screenshots, in a blank page, since Chromium is the PNG decoder at hand. */
import type { Browser } from "playwright-core";
import { BACKDROP, type Box } from "./scene";

/** What is inside a scene's boxes: only the backdrop, one other colour, or more than one. */
export type Drawing = "nothing" | "flat" | "picture";

export interface PixelReader {
  /** What a scene shown alone has drawn. The fullest of its boxes counts. */
  drawing(shot: Buffer, boxes: readonly Box[]): Promise<Drawing>;
  /** Whether a picture is one colour from edge to edge. */
  isFlat(shot: Buffer): Promise<boolean>;
  /** The share of pixels, 0 to 1, that differ between two pictures of the same size. */
  changed(before: Buffer, after: Buffer): Promise<number>;
  close(): Promise<void>;
}

/** Shades closer than this are the same colour: a gradient's dither, an antialiased edge. */
const SAME = 6;
/** Fewer pixels than this of another colour are not a picture. */
const SPECKS = 12;

/** Opens the page the pictures are read in. */
export async function openPixelReader(browser: Browser): Promise<PixelReader> {
  const page = await browser.newPage();
  await page.evaluate(`window.read = async (png) => {
    const image = new Image();
    image.src = "data:image/png;base64," + png;
    await image.decode();
    const { width, height } = image;
    const context = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true });
    context.drawImage(image, 0, 0);
    return { width, height, data: context.getImageData(0, 0, width, height).data };
  };
  window.differs = (a, i, b, j) =>
    Math.max(Math.abs(a[i] - b[j]), Math.abs(a[i + 1] - b[j + 1]), Math.abs(a[i + 2] - b[j + 2])) > ${SAME};
  window.look = ({ data, width }, box) => {
    const first = [...data.subarray((box.y * width + box.x) * 4, (box.y * width + box.x) * 4 + 3)];
    let others = 0;
    for (let y = box.y; y < box.y + box.height; y++)
      for (let x = box.x; x < box.x + box.width; x++)
        if (differs(data, (y * width + x) * 4, first, 0) && ++others > ${SPECKS}) return "picture";
    return differs(first, 0, ${JSON.stringify(BACKDROP)}, 0) ? "flat" : "nothing";
  };`);
  const ask = <T>(body: string, pictures: Buffer[], boxes: readonly Box[] = []) =>
    page.evaluate<T>(
      `(async (pictures, boxes) => { const [a, b] = await Promise.all(pictures.map(read)); ${body} })(
        ${JSON.stringify(pictures.map((picture) => picture.toString("base64")))}, ${JSON.stringify(boxes)})`,
    );
  return {
    drawing: (shot, boxes) =>
      ask<Drawing>(
        `const found = boxes.map((box) => look(a, box));
         return ["picture", "flat"].find((drawing) => found.includes(drawing)) ?? "nothing";`,
        [shot],
        boxes,
      ),
    isFlat: (shot) =>
      ask<boolean>(
        'return look(a, { x: 0, y: 0, width: a.width, height: a.height }) !== "picture";',
        [shot],
      ),
    changed: (before, after) =>
      ask<number>(
        `let count = 0;
         for (let i = 0; i < a.data.length; i += 4) if (differs(a.data, i, b.data, i)) count++;
         return count / (a.data.length / 4);`,
        [before, after],
      ),
    close: () => page.close(),
  };
}
