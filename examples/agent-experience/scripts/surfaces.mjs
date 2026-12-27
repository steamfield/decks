#!/usr/bin/env node
/**
 * Packs a scanned material into the one image the room reads: red and green are the surface normal,
 * blue its brightness and alpha its roughness. The scans are ambientCG's, released under CC0
 * (data-sources.md, "Surfaces"). Download the 4K-JPG set of each, unzip it into a folder named after
 * it, and run:
 *
 *   node examples/agent-experience/scripts/surfaces.mjs <folder of unzipped sets>
 */
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Only the site needs sharp day to day, so it is installed there: `bun install` in site/ first.
const sharp = createRequire(new URL("../../../site/package.json", import.meta.url))("sharp");

const [from] = process.argv.slice(2);
if (!from) throw new Error("Pass the folder that holds Concrete030/ and Concrete036/.");
const SIZE = 2048;

for (const [name, set] of [
  ["wall", "Concrete030"],
  ["floor", "Concrete036"],
]) {
  const map = (kind) =>
    sharp(join(from, set, `${set}_4K-JPG_${kind}.jpg`)).resize(SIZE, SIZE, { kernel: "lanczos3" });
  const plane = (image, channel) =>
    image.extractChannel(channel).raw().toBuffer({ resolveWithObject: false });
  const planes = await Promise.all([
    plane(map("NormalGL").removeAlpha(), 0),
    plane(map("NormalGL").removeAlpha(), 1),
    plane(map("Color").grayscale(), 0),
    plane(map("Roughness").grayscale(), 0),
  ]);
  const packed = Buffer.alloc(SIZE * SIZE * 4);
  for (let i = 0; i < SIZE * SIZE; i++)
    for (let c = 0; c < 4; c++) packed[i * 4 + c] = planes[c][i];
  const file = fileURLToPath(new URL(`../surfaces/${name}.avif`, import.meta.url));
  const { size } = await sharp(packed, { raw: { width: SIZE, height: SIZE, channels: 4 } })
    .avif({ quality: 45, chromaSubsampling: "4:4:4", effort: 6 })
    .toFile(file);
  console.log(`${name}: ${Math.round(size / 1024)} KB`);
}
