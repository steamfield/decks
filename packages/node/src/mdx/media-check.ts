/**
 * Checks at compile time that a `<Video>` whose `src` is a literal local path names a file under
 * the deck's `public/` folder, so a typo fails the build instead of showing a blank player.
 */
import { statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { DeckError } from "../dev/errors";

interface MediaNode {
  type?: string;
  name?: unknown;
  attributes?: { type: string; name?: string; value?: unknown }[];
  position?: { start: { line: number; column: number } };
  children?: MediaNode[];
}

/** `https:`, `data:` and protocol-relative `//host` sources point outside `public/`. */
const REMOTE_SOURCE = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i;

/** The path inside `public/` a literal `src` names, or undefined when it is not a local path. */
function publicRelativePath(src: string): string | undefined {
  if (REMOTE_SOURCE.test(src)) return undefined;
  return src.replace(/[?#].*$/, "").replace(/^\.?\//, "");
}

/** True when `path` is a file inside `publicDir`; a `..` path that escapes it does not count. */
function isPublicFile(publicDir: string, path: string): boolean {
  const absolute = resolve(publicDir, path);
  if (relative(publicDir, absolute).startsWith("..")) return false;
  try {
    return statSync(absolute).isFile();
  } catch (cause) {
    if (cause instanceof Error && "code" in cause && cause.code === "ENOENT") return false;
    throw cause;
  }
}

/** The `src` written as a plain string attribute; undefined for an expression or no `src`. */
function literalSrc(node: MediaNode): string | undefined {
  const attribute = node.attributes?.find(
    (candidate) => candidate.type === "mdxJsxAttribute" && candidate.name === "src",
  );
  return typeof attribute?.value === "string" ? attribute.value : undefined;
}

/**
 * Remark plugin: throws for a `<Video src="...">` (block or inline) whose literal local `src` is
 * not a file under `<deckDir>/public/`. Remote URLs and `src={expression}` are not checked.
 *
 * @param deckDir - The deck's folder, whose `public/` holds its media.
 * @throws {DeckError} Naming the slide file, the element's position and the missing path.
 */
export function checkMedia(deckDir: string) {
  const publicDir = join(deckDir, "public");
  return () =>
    (tree: MediaNode, file: { path?: string }): void => {
      const visit = (node: MediaNode): void => {
        const isElement = node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement";
        const src = isElement && node.name === "Video" ? literalSrc(node) : undefined;
        const path = src === undefined ? undefined : publicRelativePath(src);
        if (path !== undefined && !isPublicFile(publicDir, path))
          throw new DeckError(
            `<Video src="${src}">: no file at public/${path}. Put the video in the deck's public/ folder or fix the path.`,
            file.path,
            node.position?.start,
          );
        for (const child of node.children ?? []) visit(child);
      };
      visit(tree);
    };
}
