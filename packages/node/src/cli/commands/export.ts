import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import { defineCommand } from "citty";
import { launchBrowser, openBuiltDeck } from "../../dev/browser";
import type { ResolvedDeck } from "../../dev/config";
import { DeckError } from "../../dev/errors";
import { build } from "../../dev/server";
import { resolveDeck } from "../registry";

export const exportDeck = defineCommand({
  meta: {
    name: "decks export",
    description:
      "Export a deck to PDF through the print view, or with --html to one self-contained HTML file",
  },
  args: {
    deck: { type: "positional", required: true, description: "Deck alias or directory" },
    out: { type: "string", description: "PDF path, or HTML path with --html" },
    html: {
      type: "boolean",
      default: false,
      description: "Write one HTML file that plays offline instead of a PDF",
    },
    final: {
      type: "boolean",
      default: false,
      description: "One page per slide at its final click",
    },
  },
  setup({ rawArgs }) {
    try {
      const { positionals } = parseArgs({
        args: rawArgs,
        options: { out: { type: "string" }, final: { type: "boolean" }, html: { type: "boolean" } },
        allowPositionals: true,
        allowNegative: true,
      });
      if (positionals.length > 1)
        throw new DeckError(
          `Unexpected argument "${positionals[1]}". Pass one deck alias or directory.`,
        );
    } catch (cause) {
      if (cause instanceof DeckError) throw cause;
      throw new DeckError(
        cause instanceof Error ? cause.message : String(cause),
        undefined,
        undefined,
        { cause },
      );
    }
  },
  async run({ args }) {
    if (args.html && args.final)
      throw new DeckError("--final applies to PDF exports only; drop it or drop --html.");
    const { deck, defaults } = await resolveDeck(args.deck);
    const out = resolve(
      args.out ??
        join(
          dirname(defaults.outDir.replaceAll("{name}", deck.name)),
          `${deck.name}.${args.html ? "html" : "pdf"}`,
        ),
    );
    await refuseDirectory(out, args.html ? "html" : "pdf");
    if (args.html) await exportHtml(deck, out);
    else await exportPdf(deck, out, args.final);
    console.log(out);
  },
});

/** Throws a DeckError when `out` is an existing directory, before a build that could not write there. */
async function refuseDirectory(out: string, ext: string): Promise<void> {
  const existing = await stat(out).catch((cause: unknown) => {
    if (cause instanceof Error && "code" in cause && cause.code === "ENOENT") return undefined;
    throw cause;
  });
  if (existing?.isDirectory())
    throw new DeckError(`--out ${out} is a directory. Pass a file path ending in .${ext}.`);
}

/** Builds the deck as one HTML file with every script, style and asset inlined, then writes it to `out`. */
async function exportHtml(deck: ResolvedDeck, out: string): Promise<void> {
  let outDir: string | undefined;
  try {
    outDir = await mkdtemp(join(tmpdir(), "decks-export-"));
    await build(deck, { outDir, base: "./", ogImage: false, singleFile: true });
    const built = await readFile(join(outDir, "index.html"), "utf8");
    const publicDir = join(deck.dir, "public");
    const files = await listPublicFiles(publicDir);
    const html = await inlinePublicFiles(built, publicDir, files);
    const missing = files.filter((file) => html.includes(file));
    if (missing.length > 0)
      console.warn(
        `decks export: ${missing.map((file) => `public/${file}`).join(", ")} still referenced but not inlined, so the HTML file will lack them. Reference them as "/<path>" in quotes or url().`,
      );
    await mkdir(dirname(out), { recursive: true });
    await writeFile(out, html);
  } finally {
    if (outDir) await rm(outDir, { recursive: true, force: true });
  }
}

/** The files under the deck's `public/` directory as posix paths relative to it; none when it does not exist. */
async function listPublicFiles(publicDir: string): Promise<string[]> {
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
async function inlinePublicFiles(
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

/** Builds the deck and prints its print view to a PDF at `out`; `final` prints each slide at its last click. */
async function exportPdf(deck: ResolvedDeck, out: string, final: boolean): Promise<void> {
  const browser = await launchBrowser();
  let outDir: string | undefined;
  try {
    outDir = await mkdtemp(join(tmpdir(), "decks-export-"));
    await build(deck, { outDir, base: "./", ogImage: false });
    const capture = await openBuiltDeck(
      browser,
      outDir,
      "./",
      `${final ? "?print=final" : ""}#/print`,
    );
    try {
      await mkdir(dirname(out), { recursive: true });
      await capture.page.pdf({ path: out, preferCSSPageSize: true, printBackground: true });
    } finally {
      await capture.close();
    }
  } finally {
    await browser.close();
    if (outDir) await rm(outDir, { recursive: true, force: true });
  }
}
