/** The page's one live room, shared by every slide. */
import { createLiveCanvas } from "@steamfield/decks/motion";
import { openGraphics } from "./graphics";
import { openRoom } from "./room";
import { loadSurfaces } from "./surfaces";

/** The faces the wall is lettered in. A line measured before its face loads would be misplaced. */
const FACES = [
  "500 40px 'Archivo Variable'",
  "620 40px 'Archivo Variable'",
  "800 40px 'Archivo Variable'",
  "500 condensed 40px 'Martian Mono Variable'",
];

export const liveRoom = createLiveCanvas({
  name: "The live room",
  async open(canvas) {
    // First, so a browser that can't draw the room says so before anything is fetched.
    const graphics = openGraphics(canvas);
    const [surfaces] = await Promise.all([
      loadSurfaces(),
      ...FACES.map((face) => document.fonts.load(face)),
    ]);
    return openRoom(graphics, surfaces);
  },
});
