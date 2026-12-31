/**
 * What a build records about itself in its `index.html`, and reading it back: which deck
 * directory it was made from, and the base URL its assets expect.
 */

import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile, realpath } from "node:fs/promises";
import { basename, dirname, join, relative, sep } from "node:path";
import type { Plugin } from "vite";
import type { ResolvedDeck } from "./config";
import { DeckError } from "./errors";

const sourceMeta = "decks:source";
const baseMeta = "decks:base";

/** What marks a project's root, strongest first: a deck may have a package.json of its own. */
const projectMarkers = ["decks.json", ".git", "package.json"];

function projectRoot(deckDir: string): string {
  for (const marker of projectMarkers) {
    for (let dir = deckDir; ; dir = dirname(dir)) {
      if (existsSync(join(dir, marker))) return dir;
      if (dir === dirname(dir)) break;
    }
  }
  return deckDir;
}

/**
 * Hashes where the deck sits in its project. The project is found from the deck, not from the
 * working directory, so every command agrees on it and another checkout gives the same hash.
 */
async function sourceFingerprint(deck: ResolvedDeck): Promise<string> {
  const dir = await realpath(deck.dir);
  const path = relative(projectRoot(dir), dir).split(sep).join("/");
  // A deck that is the whole project has no path inside it, so its folder name stands in. The
  // slash keeps it apart from a deck in a subfolder of that name.
  return createHash("sha256")
    .update(path || `/${basename(dir)}`)
    .digest("hex")
    .slice(0, 16);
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
      `Cannot tell whether --built ${JSON.stringify(built)} is a build of ${JSON.stringify(requested)}: it does not record its deck directory, as builds from older versions of Decks do not. Build it again with ${rebuild}.`,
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
