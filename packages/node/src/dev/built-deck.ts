/**
 * What a build records about itself in its `index.html`, and reading it back: which deck
 * directory it was made from, and the base URL its assets expect.
 */

import { createHash } from "node:crypto";
import { readFile, realpath } from "node:fs/promises";
import { join } from "node:path";
import type { Plugin } from "vite";
import type { ResolvedDeck } from "./config";
import { DeckError } from "./errors";

const sourceMeta = "decks:source";
const baseMeta = "decks:base";

// Registries in different directories can both name a deck "talk". Resolve symlinks so
// inspecting by alias or by a different spelling of the same directory still works.
async function sourceFingerprint(deck: ResolvedDeck): Promise<string> {
  return createHash("sha256")
    .update(await realpath(deck.dir))
    .digest("hex");
}

/** Records the deck's fingerprint and the resolved base URL in the built page. */
export function buildIdentity(deck: ResolvedDeck): Plugin {
  let base: string;
  return {
    name: "react-decks:build-identity",
    configResolved(config) {
      base = config.base;
    },
    async transformIndexHtml() {
      const meta = (name: string, content: string) => ({
        tag: "meta",
        attrs: { name, content },
        injectTo: "head" as const,
      });
      return [meta(sourceMeta, await sourceFingerprint(deck)), meta(baseMeta, base)];
    },
  };
}

function metaContent(html: string, name: string): string | undefined {
  return new RegExp(`<meta\\s+name="${name}"\\s+content="([^"]*)"`)
    .exec(html)?.[1]
    ?.replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");
}

const shellWord = (value: string) => (/\s/.test(value) ? JSON.stringify(value) : value);

/**
 * Checks that the build in `built` was made from `deck` and returns the base to preview it under.
 * The deck's content is not compared, so a build older than the slides passes.
 *
 * @param requested - The deck as the user named it, for the message.
 * @throws {DeckError} When the build is another deck's, or does not record which deck it is.
 */
export async function builtDeckBase(
  deck: ResolvedDeck,
  built: string,
  requested: string,
): Promise<string> {
  const html = await readFile(join(built, "index.html"), "utf8");
  const source = metaContent(html, sourceMeta);
  const base = metaContent(html, baseMeta);
  const rebuild = `decks build ${shellWord(requested)} --out ${shellWord(built)}`;
  if (source === undefined || base === undefined)
    throw new DeckError(
      `Cannot tell whether --built ${JSON.stringify(built)} is a build of ${JSON.stringify(requested)}: the build lacks a source fingerprint or base URL. Build it again with ${rebuild}.`,
    );
  if (source !== (await sourceFingerprint(deck))) {
    const name = metaContent(html, "decks:name") ?? "unknown";
    throw new DeckError(
      `--built ${JSON.stringify(built)} is not a build of ${JSON.stringify(requested)}: it was made from another deck directory, under the name ${JSON.stringify(name)}. Pass the right folder, or replace this build with ${rebuild}.`,
    );
  }
  // The preview page is http, so that is what a protocol-relative base means there. With the
  // scheme spelled out, openPreviewPage serves those assets from the build, not from the CDN.
  return base.startsWith("//") ? `http:${base}` : base;
}
