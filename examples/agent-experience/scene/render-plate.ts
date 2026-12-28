/** Renders a scene to the still that stands in for it. Only scripts/plates.mjs calls this. */
import { drawHoles, drawNiches, drawWords } from "./draw";
import { openGraphics } from "./graphics";
import { pose, sortSurface } from "./move";
import { createRenderer } from "./renderer";
import { PAGE, type Scene } from "./scene";
import { loadSurfaces } from "./surfaces";

/** Every window from 4:3 to 21:9 shows some part of this stretch of the page. */
export const PLATE = { width: 2560, height: 1440, detail: 0.75, quality: 0.86 } as const;
/** A moment when the clouds sit well. */
const SECONDS = 6;

let shared: { canvas: HTMLCanvasElement; renderer: ReturnType<typeof createRenderer> } | undefined;

/** @throws {Error} when WebGL2 is unavailable or the browser cannot encode the image. */
export async function renderPlate(scene: Scene): Promise<Blob> {
  if (!shared) {
    const graphics = openGraphics(document.createElement("canvas"));
    const { canvas } = graphics;
    canvas.width = PLATE.width * PLATE.detail;
    canvas.height = PLATE.height * PLATE.detail;
    shared = { canvas, renderer: createRenderer(graphics, await loadSurfaces()) };
  }
  const { canvas, renderer } = shared;
  const still = pose(undefined, scene, "rise", 1);
  renderer.holes((context) => drawHoles(context, still));
  const surface = sortSurface(undefined, scene, "rise");
  renderer.niches((context) => drawNiches(context, surface));
  renderer.words("arriving", (context) => drawWords(context, surface.arriving));
  renderer.render(still, {
    view: {
      width: PLATE.width,
      left: (PLATE.width - PAGE.width) / 2,
      top: (PLATE.height - PAGE.height) / 2,
    },
    seconds: SECONDS,
    grain: 0,
    // The page sets the words itself, so the plate has only the shadows they cast.
    paint: 0,
  });
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("The browser could not encode the still.")),
      "image/webp",
      PLATE.quality,
    );
  });
}
