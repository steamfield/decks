/** Opens the shared arch for the talk and a separate canvas for each still in development. */
import { createLiveCanvas } from "@steamfield/decks/motion";

/** The camera follows the same stones across all five slides. */
export const arch = createLiveCanvas({
  name: "The arch",
  async open(canvas) {
    const { createArch } = await import("./arch-scene");
    return createArch(canvas);
  },
});

if (import.meta.env.DEV) {
  Object.assign(window, {
    /** Draws a click at rest for scripts/stills.mjs. */
    async archStill(name: string, width: number, height: number, ratio: number) {
      const { createArch } = await import("./arch-scene");
      const canvas = document.createElement("canvas");
      const scene = await createArch(canvas);
      try {
        scene.show(name);
        scene.resize({ width, height, ratio });
        scene.draw(0, 0);
        return canvas.toDataURL("image/webp", 0.86);
      } finally {
        scene.close();
      }
    },
  });
}
