/**
 * Inlines a deck's public/ files into a single-file build: Vite copies public/ beside a build
 * instead of bundling it, so `decks export --html` puts the referenced ones inside the HTML.
 */
import { readdir, readFile, stat } from "node:fs/promises";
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
 *
 * @returns The new HTML and the files it inlined at least once.
 */
export async function inlinePublicFiles(
  html: string,
  publicDir: string,
  files: string[],
): Promise<{ html: string; inlined: string[] }> {
  let page = html;
  const inlined: string[] = [];
  for (const file of files) {
    // Most public files are never referenced; skip reading them.
    if (!page.includes(file)) continue;
    const dataUri = `data:${mimeType(file)};base64,${(await readFile(join(publicDir, file))).toString("base64")}`;
    const path = `(?:\\.?/)?${file.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`;
    let replaced = false;
    page = page
      .replace(new RegExp(`url\\(\\s*(["']?)${path}\\1\\s*\\)`, "g"), () => {
        replaced = true;
        return `url("${dataUri}")`;
      })
      .replace(new RegExp(`(["'\`])${path}\\1`, "g"), (_match, quote: string) => {
        replaced = true;
        return `${quote}${dataUri}${quote}`;
      });
    if (replaced) inlined.push(file);
  }
  return { html: page, inlined };
}

const MEDIA_EXTENSIONS = new Set(["mp4", "webm", "mp3", "wav"]);
const BYTES_PER_MB = 1024 * 1024;

/** Inlined media above this many bytes makes the single HTML file slow to open and to send. */
export const MEDIA_WARN_BYTES = 50 * BYTES_PER_MB;

/** A media file inlined into the export and its size on disk. */
export interface MediaSize {
  /** Posix path relative to `public/`. */
  readonly file: string;
  readonly bytes: number;
}

/** The size of each mp4, webm, mp3 or wav among `files` (paths relative to `publicDir`). */
export async function measureMedia(publicDir: string, files: string[]): Promise<MediaSize[]> {
  const media = files.filter((file) => MEDIA_EXTENSIONS.has(extname(file).slice(1).toLowerCase()));
  return Promise.all(
    media.map(async (file) => ({ file, bytes: (await stat(join(publicDir, file))).size })),
  );
}

/**
 * The warning for inlined media totalling more than {@link MEDIA_WARN_BYTES}, listing each file
 * and its size, largest first; undefined when the total is within the limit.
 */
export function largeMediaWarning(media: MediaSize[]): string | undefined {
  const total = media.reduce((sum, { bytes }) => sum + bytes, 0);
  if (total <= MEDIA_WARN_BYTES) return undefined;
  const megabytes = (bytes: number) => `${(bytes / BYTES_PER_MB).toFixed(1)} MB`;
  const listing = media
    .toSorted((a, b) => b.bytes - a.bytes)
    .map(({ file, bytes }) => `public/${file} (${megabytes(bytes)})`)
    .join(", ");
  return `decks export: the inlined media totals ${megabytes(total)}, over ${megabytes(MEDIA_WARN_BYTES)}, so the HTML file will be slow to open and send: ${listing}. Host large videos and reference them by URL instead.`;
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
