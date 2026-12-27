/** The scanned concrete the room is made of, packed by scripts/surfaces.mjs. */
import floorUrl from "../surfaces/floor.avif?url";
import wallUrl from "../surfaces/wall.avif?url";

export interface Surfaces {
  readonly wall: ImageBitmap;
  readonly floor: ImageBitmap;
}

/** @throws {Error} when a scan cannot be fetched in time or decoded. */
export async function loadSurfaces(): Promise<Surfaces> {
  const [wall, floor] = await Promise.all([load(wallUrl), load(floorUrl)]);
  return { wall, floor };
}

/** A talk cannot wait longer than this for its walls. The stills show instead. */
const PATIENCE_MS = 10_000;

async function load(url: string): Promise<ImageBitmap> {
  const response = await fetch(url, { signal: AbortSignal.timeout(PATIENCE_MS) });
  if (!response.ok) throw new Error(`The room could not load ${url}: ${response.status}.`);
  // Alpha is roughness here, so the browser must leave the other channels alone.
  return createImageBitmap(await response.blob(), {
    premultiplyAlpha: "none",
    colorSpaceConversion: "none",
  });
}

/** A scan that repeats, kept sharp at the low angle the floor is seen from. */
export function createSurface(gl: WebGL2RenderingContext, image: ImageBitmap): WebGLTexture {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const sharper = gl.getExtension("EXT_texture_filter_anisotropic");
  if (sharper) gl.texParameteri(gl.TEXTURE_2D, sharper.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  return texture;
}
