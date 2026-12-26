// A deck poster as server-rendered hast: the picture a demo, a gallery or a docs tool shows before,
// or without, its script.
import { el, type HastElement, text } from "./hast";
import { DEMO_SIZES, type Poster, posterSrcset } from "./player/example";

/**
 * The poster at its published sizes, or the command that shoots a missing one.
 *
 * @param alt - Empty where the text beside the picture already names it.
 */
export function posterPicture(
  poster: Poster | null,
  alt: string,
  sizes: string = DEMO_SIZES,
): HastElement {
  if (!poster) return el("p", {}, [text("Run make demo to shoot this demo's poster.")]);
  const source = (format: "avif" | "webp") =>
    el("source", { type: `image/${format}`, srcSet: posterSrcset(poster, format), sizes });
  return el("picture", {}, [
    source("avif"),
    source("webp"),
    el("img", {
      src: `${poster.base}-1280.webp`,
      width: poster.width,
      height: poster.height,
      alt,
      loading: "lazy",
      decoding: "async",
    }),
  ]);
}
