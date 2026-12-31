/**
 * Checks at compile time that a `<Video>` whose `src` is a literal local path names a file under
 * the deck's `public/` folder, so a typo fails the build instead of showing a blank player.
 */
import { statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import remarkFrontmatter from "remark-frontmatter";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { type PluggableList, unified } from "unified";
import { compileError, DeckError } from "../dev/errors";
import { type SlideTree, slideStepNames } from "./clicks";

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
 * not a file under `<deckDir>/public/`. Remote URLs and `src={expression}` are not checked, and
 * neither is a `Video` the deck or slide binds to its own component.
 *
 * @param deckDir - The deck's folder, whose `public/` holds its media.
 * @param motionNames - The deck-wide step names, as the click counter resolves them.
 * @param base - The resolved Vite base when compiling slides for the browser.
 * @throws {DeckError} Naming the slide file, the element's position and the missing path.
 */
export function checkMedia(
  deckDir: string,
  motionNames: () => ReadonlyMap<string, string>,
  base?: () => string,
) {
  const publicDir = join(deckDir, "public");
  return () =>
    (tree: SlideTree, file: { path?: string }): void => {
      const names = slideStepNames(tree, motionNames());
      const prefix = base?.();
      const visit = (node: MediaNode): void => {
        const isElement = node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement";
        const builtIn =
          isElement && typeof node.name === "string" && names.get(node.name) === "Video";
        const src = builtIn ? literalSrc(node) : undefined;
        const path = src === undefined ? undefined : publicRelativePath(src);
        if (path !== undefined && !isPublicFile(publicDir, path))
          throw new DeckError(
            `<Video src="${src}">: no file at public/${path}. Put the video in the deck's public/ folder or fix the path.`,
            file.path,
            node.position?.start,
          );
        // A literal /talk/clip.mp4 under public/ can look exactly like a URL that Vite
        // already prefixed with /talk/. Only the compiler can distinguish it from an import.
        if (builtIn && prefix && prefix !== "/" && prefix.startsWith("/")) {
          for (const attribute of node.attributes ?? []) {
            if (attribute.name !== "src" && attribute.name !== "poster") continue;
            const value = attribute.value;
            if (typeof value === "string" && value.startsWith(prefix) && !value.startsWith("//"))
              attribute.value = `.${value}`;
          }
        }
        for (const child of node.children ?? []) visit(child);
      };
      visit(tree);
    };
}

/**
 * Runs the media check over one slide's source, for `decks check`, which reads slides without
 * compiling them.
 *
 * @param file - The slide's path, named in the error.
 * @param remarkPlugins - The deck's slide remark plugins, so its syntax (math) parses as compiled.
 * @throws {DeckError} For the first `<Video>` whose `src` names no file under `public/`, or when
 *   the slide does not parse.
 */
export function checkSlideMedia(
  source: string,
  file: string,
  check: {
    deckDir: string;
    motionNames: ReadonlyMap<string, string>;
    remarkPlugins: PluggableList;
  },
): void {
  const processor = unified()
    .use(remarkParse)
    .use(remarkFrontmatter)
    .use(remarkMdx)
    .use(check.remarkPlugins)
    .use(checkMedia(check.deckDir, () => check.motionNames));
  let tree: ReturnType<typeof processor.parse>;
  try {
    tree = processor.parse(source);
  } catch (cause) {
    throw compileError(cause, file);
  }
  processor.runSync(tree, { path: file });
}
