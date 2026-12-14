import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { defineCommand } from "citty";
import { launchBrowser, openBuiltDeck } from "../../dev/browser";
import type { ResolvedDeck } from "../../dev/config";
import { DeckError } from "../../dev/errors";
import { build } from "../../dev/server";
import { resolveDeck } from "../registry";
import {
  inlinePublicFiles,
  largeMediaWarning,
  listPublicFiles,
  measureMedia,
} from "./inline-public";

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
    const inlined = files.filter((file) => built.includes(file) && !missing.includes(file));
    const mediaWarning = largeMediaWarning(await measureMedia(publicDir, inlined));
    if (mediaWarning) console.warn(mediaWarning);
    await mkdir(dirname(out), { recursive: true });
    await writeFile(out, html);
  } finally {
    if (outDir) await rm(outDir, { recursive: true, force: true });
  }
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
