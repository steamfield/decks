import { copyFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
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
    if (args.html) await exportHtml(deck, out);
    else await exportPdf(deck, out, args.final);
    console.log(out);
  },
});

/** Builds the deck as one HTML file with every script, style and asset inlined, then copies it to `out`. */
async function exportHtml(deck: ResolvedDeck, out: string): Promise<void> {
  // Vite takes production mode (minified React, production JSX) only from NODE_ENV, and keeps
  // an inherited one such as `test` or `development`. A file meant to be sent is always a
  // production build, as `next build` does it.
  const inheritedNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  let outDir: string | undefined;
  try {
    outDir = await mkdtemp(join(tmpdir(), "decks-export-"));
    await build(deck, { outDir, base: "./", ogImage: false, singleFile: true });
    await mkdir(dirname(out), { recursive: true });
    await copyFile(join(outDir, "index.html"), out);
  } finally {
    if (inheritedNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = inheritedNodeEnv;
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
