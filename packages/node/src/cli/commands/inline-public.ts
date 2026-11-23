/**
 * Inlines a deck's public/ files into a single-file build: Vite copies public/ beside a build
 * instead of bundling it, so `decks export --html` puts the referenced ones inside the HTML.
 */
import { readdir, readFile } from "node:fs/promises";
import { extname, join, relative, sep } from "node:path";

/** The files under the deck's `public/` directory as posix paths relative to it; none when it does not exist. */
export async function listPublicFiles(publicDir: string): Promise<string[]> {
  try {
    const entries = await readdir(publicDir, { recursive: true, withFileTypes: true });
    return entries
      .filter((entry) => entry.isFile())
      .map((entry) => relative(publicDir, join(entry.parentPath, entry.name)).split(sep).join("/"));
  } catch (cause) {
    if (cause instanceof Error && "code" in cause && cause.code === "ENOENT") return [];
    throw cause;
  }
}

/**
 * Replaces each quoted or `url()` reference to a public file ("/rel", "./rel" or "rel") with a
 * data: URI. Vite copies public/ beside the build instead of inlining it, and a file:// page
 * cannot load those copies once only the HTML file is sent.
 */
export async function inlinePublicFiles(
  html: string,
  publicDir: string,
  files: string[],
): Promise<string> {
  let inlined = html;
  for (const file of files) {
    // Most public files are never referenced; skip reading them.
    if (!inlined.includes(file)) continue;
    const dataUri = `data:${mimeType(file)};base64,${(await readFile(join(publicDir, file))).toString("base64")}`;
    const path = `(?:\\.?/)?${file.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`;
    inlined = inlined
      .replace(new RegExp(`url\\(\\s*(["']?)${path}\\1\\s*\\)`, "g"), () => `url("${dataUri}")`)
      .replace(
        new RegExp(`(["'\`])${path}\\1`, "g"),
        (_match, quote: string) => `${quote}${dataUri}${quote}`,
      );
  }
  return inlined;
}

const MIME_TYPES: Record<string, string> = {
  svg: "image/svg+xml",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  avif: "image/avif",
  ico: "image/x-icon",
  woff: "font/woff",
  woff2: "font/woff2",
  ttf: "font/ttf",
  otf: "font/otf",
  mp4: "video/mp4",
  webm: "video/webm",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  json: "application/json",
  txt: "text/plain",
  csv: "text/csv",
};

/** The MIME type for a public file's extension, `application/octet-stream` for one not listed. */
function mimeType(file: string): string {
  return MIME_TYPES[extname(file).slice(1).toLowerCase()] ?? "application/octet-stream";
}
