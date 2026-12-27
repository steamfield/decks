/** The scanned concrete the room is made of, packed by scripts/surfaces.mjs. */
import floorUrl from "../surfaces/floor.avif?url";
import wallUrl from "../surfaces/wall.avif?url";

export interface Surfaces {
  readonly wall: ImageBitmap;
  readonly floor: ImageBitmap;
}

/** @throws {Error} when a scan cannot be fetched or decoded. */
export async function loadSurfaces(): Promise<Surfaces> {
  const [wall, floor] = await Promise.all([load(wallUrl), load(floorUrl)]);
  return { wall, floor };
}

async function load(url: string): Promise<ImageBitmap> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`The room could not load ${url}: ${response.status}.`);
  // Alpha is roughness here, so the browser must leave the other channels alone.
  return createImageBitmap(await response.blob(), {
    premultiplyAlpha: "none",
    colorSpaceConversion: "none",
  });
}
