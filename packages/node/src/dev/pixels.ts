/** Reads the pixels of screenshots, in a blank page, since Chromium is the PNG decoder at hand. */
import type { Browser } from "playwright-core";
import { answered, BACKDROP, type Box } from "./scene";

/** What is inside a scene's boxes: only the backdrop, one other colour, or more than one. */
export type Drawing = "nothing" | "flat" | "picture";

/** Measures the colour and motion in screenshots. */
export interface PixelReader {
  /** What a scene shown alone has drawn. The fullest of its boxes counts. */
  drawing(shot: Buffer, boxes: readonly Box[]): Promise<Drawing>;
  /** Whether a picture is one colour from edge to edge. */
  isFlat(shot: Buffer): Promise<boolean>;
  /**
   * Whether hiding the canvas changes the slide. Yes too when so much moves behind the canvas that
   * the pictures can't tell.
   */
  visible(shot: Buffer, hidden: Buffer, again: Buffer, boxes: readonly Box[]): Promise<boolean>;
  /** The share of pixels, 0 to 1, that differ between two pictures of the same size. */
  changed(before: Buffer, after: Buffer): Promise<number>;
  /** The share of a slide that differs between every pair of pictures from the two runs. */
  changedSlide(before: Buffer[], after: Buffer[]): Promise<number>;
  close(): Promise<void>;
}

/** Shades closer than this are the same colour: a gradient's dither, an antialiased edge. */
const SAME = 6;
const SLIDE_THRESHOLD = 40;
/** Fewer pixels than this of another colour are not a picture. */
const SPECKS = 12;
/** The share of a canvas that may be moving behind it before nothing can be said of what shows. */
const UNSURE = 0.1;

/**
 * Opens the page the pictures are read in.
 * @throws {DeckError} When the page stops answering.
 */
export async function openPixelReader(browser: Browser): Promise<PixelReader> {
  const page = await browser.newPage();
  await answered(
    page.evaluate(`window.read = async (png, small) => {
    const image = new Image();
    image.src = "data:image/png;base64," + png;
    await image.decode();
    const { width, height } = small ? { width: 320, height: 180 } : image;
    const context = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true });
    if (small) context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, width, height);
    return { width, height, data: context.getImageData(0, 0, width, height).data };
  };
  window.differs = (a, i, b, j, threshold = ${SAME}) =>
    Math.max(Math.abs(a[i] - b[j]), Math.abs(a[i + 1] - b[j + 1]), Math.abs(a[i + 2] - b[j + 2])) > threshold;
  window.look = ({ data, width }, box) => {
    const first = [...data.subarray((box.y * width + box.x) * 4, (box.y * width + box.x) * 4 + 3)];
    let others = 0;
    for (let y = box.y; y < box.y + box.height; y++)
      for (let x = box.x; x < box.x + box.width; x++)
        if (differs(data, (y * width + x) * 4, first, 0) && ++others > ${SPECKS}) return "picture";
    return differs(first, 0, ${JSON.stringify(BACKDROP)}, 0) ? "flat" : "nothing";
  };`),
  );
  const ask = <T>(body: string, pictures: Buffer[], boxes: readonly Box[] = [], small = false) =>
    answered(
      page.evaluate<T>(
        `(async (pictures, boxes) => { const images = await Promise.all(pictures.map(png => read(png, ${small}))); const [a, b, c] = images; ${body} })(
        ${JSON.stringify(pictures.map((picture) => picture.toString("base64")))}, ${JSON.stringify(boxes)})`,
      ),
    );
  const compare = (before: Buffer, after: Buffer) =>
    ask<number>(
      `let count = 0;
       for (let i = 0; i < a.data.length; i += 4) if (differs(a.data, i, b.data, i, ${SAME})) count++;
       return count / (a.data.length / 4);`,
      [before, after],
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
    visible: (shot, hidden, again, boxes) =>
      ask<boolean>(
        `let count = 0, unsure = 0, area = 0;
         for (const box of boxes) {
           area += box.width * box.height;
           for (let y = box.y; y < box.y + box.height; y++)
             for (let x = box.x; x < box.x + box.width; x++) {
               const i = (y * a.width + x) * 4;
               if (!differs(a.data, i, b.data, i) || !differs(a.data, i, c.data, i)) continue;
               if (differs(b.data, i, c.data, i)) unsure++;
               else if (++count > ${SPECKS}) return true;
             }
         }
         return unsure > area * ${UNSURE};`,
        [shot, hidden, again],
        boxes,
      ),
    changed: compare,
    changedSlide: (before, after) =>
      ask<number>(
        `const first = images.slice(0, ${before.length});
         const second = images.slice(${before.length});
         let count = 0;
         pixel: for (let i = 0; i < a.data.length; i += 4) {
           for (const left of first)
             for (const right of second)
               if (!differs(left.data, i, right.data, i, ${SLIDE_THRESHOLD})) continue pixel;
           count++;
         }
         return count / (a.data.length / 4);`,
        [...before, ...after],
        [],
        true,
      ),
    close: () => page.close(),
  };
}
