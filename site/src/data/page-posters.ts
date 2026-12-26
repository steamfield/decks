// The picture a guide page is listed with on the docs home: the poster of its first demo.
import { guideId } from "../lib/guide";
import type { Poster } from "../lib/player/example";
import { demoPlayer } from "./demo-examples";
import { guideDemos, guideReels } from "./guide-demos";

/** The first demo's poster on each guide page that has one, by page id; a page's reel goes first. */
export function pagePosters(): Map<string, Poster> {
  const posters = new Map<string, Poster>();
  for (const demo of [...guideReels(), ...guideDemos()]) {
    const id = guideId(demo.page);
    const { poster } = demoPlayer(demo).example;
    if (poster && !posters.has(id)) posters.set(id, poster);
  }
  return posters;
}
