import { basename, join } from "node:path";
import {
  assertManifest,
  COMPOSITIONS,
  type Composition,
  type DeckManifest,
  type SlideMeta,
} from "@react-decks/core";
import matter from "gray-matter";
import { glob } from "tinyglobby";
import type { PluggableList } from "unified";
import { z } from "zod";
import { componentsModule } from "../dev/components";
import type { ResolvedDeck } from "../dev/config";
import { compileError, DeckError, displayPath, validationError } from "../dev/errors";
import { countClicks, parseSlide } from "./clicks";
import { compositionOf } from "./composition";
import { slideRemarkPlugins } from "./math";
import { readSource } from "./read-source";

export interface ScannedSlide {
  readonly meta: SlideMeta;
  readonly frontmatter: Readonly<Record<string, unknown>>;
}

const frontmatterSchema = z.looseObject({
  title: z.string().optional(),
  clicks: z.number().int().nonnegative().optional(),
  hide: z.boolean().default(false),
  transition: z.string().min(1).optional(),
  morphSteps: z.boolean().optional(),
  time: z.number().positive().optional(),
  composition: z.enum(COMPOSITIONS).optional(),
  layers: z.union([z.literal(false), z.literal("above"), z.literal("below")]).optional(),
});

export async function scanSlides(deck: ResolvedDeck): Promise<readonly ScannedSlide[]> {
  return (await scanSlidesWithCounts(deck, new Map())).slides;
}

/** What naming the kind of a slide needs from its deck. */
interface ThemedSlide {
  readonly componentNames: ReadonlySet<string>;
  /** The slide's last kind, which it keeps mid-edit while its body does not parse. */
  readonly previous?: Composition | undefined;
}

/** The kind of the slide `body` draws; undefined when it has none. */
function bodyComposition(
  body: string,
  { componentNames, previous }: ThemedSlide,
  motionNames: ReadonlyMap<string, string> | undefined,
  remarkPlugins: PluggableList | undefined,
): Composition | undefined {
  const tree = parseSlide(body, remarkPlugins);
  return tree ? compositionOf(tree, componentNames, motionNames) : previous;
}

export function readSlide(
  source: string,
  file: string,
  previous?: number,
  motionNames?: ReadonlyMap<string, string>,
  remarkPlugins?: PluggableList,
  /** Set when the deck has a theme, which is what the kind of a slide is for. */
  themed?: ThemedSlide,
) {
  try {
    const { data, content } = matter(source);
    const parsed = frontmatterSchema.safeParse(data);
    if (!parsed.success) throw validationError(file, parsed.error.issues, data, [], true);
    const frontmatter = parsed.data;
    // The frontmatter is blanked rather than cut, so an error names the line in the file.
    const body = source.slice(0, source.length - content.length).replace(/[^\n]/g, " ") + content;
    const clicks = frontmatter.hide
      ? 0
      : (frontmatter.clicks ?? countClicks(body, file, previous, motionNames, remarkPlugins));
    const composition =
      themed && !frontmatter.hide
        ? (frontmatter.composition ?? bodyComposition(body, themed, motionNames, remarkPlugins))
        : undefined;
    return {
      frontmatter,
      clicks,
      composition,
      fingerprint: JSON.stringify([data, clicks, composition]),
    };
  } catch (cause) {
    if (cause instanceof DeckError) throw cause;
    const mark =
      typeof cause === "object" && cause !== null && "mark" in cause ? cause.mark : undefined;
    const loc =
      typeof mark === "object" &&
      mark !== null &&
      "line" in mark &&
      typeof mark.line === "number" &&
      "column" in mark &&
      typeof mark.column === "number"
        ? { line: mark.line + 1, column: mark.column + 1 }
        : undefined;
    if (!loc) throw cause;
    const reason =
      typeof cause === "object" && cause !== null && "reason" in cause
        ? String(cause.reason)
        : String(cause);
    throw new DeckError(`invalid YAML: ${reason}. Check the frontmatter syntax.`, file, loc, {
      cause,
    });
  }
}

/**
 * Reads every slide of the deck. `totals` and `compositions` carry each slide's last click count and
 * kind from one scan to the next, for a slide that does not parse.
 */
export async function scanSlidesWithCounts(
  deck: ResolvedDeck,
  totals: Map<string, number>,
  compositions = new Map<string, Composition | undefined>(),
) {
  const {
    motionNames,
    code: componentsCode,
    names: componentNames,
  } = await componentsModule(deck.dir);
  const files = (await glob("slides/*.mdx", { cwd: deck.dir })).sort();
  const slides: ScannedSlide[] = [];
  const metadata = new Map<string, string>();
  for (const file of files) {
    const id = basename(file, ".mdx");
    try {
      const { frontmatter, clicks, composition, fingerprint } = readSlide(
        await readSource(join(deck.dir, file)),
        join(deck.dir, file),
        totals.get(file),
        motionNames,
        slideRemarkPlugins(deck.config),
        deck.theme && { componentNames, previous: compositions.get(file) },
      );
      metadata.set(file, fingerprint);
      totals.set(file, clicks);
      compositions.set(file, composition);
      if (frontmatter.hide) continue;
      frontmatter.title ??= id;
      slides.push({
        meta: {
          no: slides.length + 1,
          id,
          file,
          title: frontmatter.title,
          clicks,
          ...(composition === undefined ? {} : { composition }),
          ...(frontmatter.transition === undefined ? {} : { transition: frontmatter.transition }),
          ...(frontmatter.morphSteps === undefined ? {} : { morphSteps: frontmatter.morphSteps }),
          ...(frontmatter.time === undefined ? {} : { time: frontmatter.time }),
        },
        frontmatter,
      });
    } catch (cause) {
      if (cause instanceof DeckError) throw cause;
      throw compileError(cause, join(deck.dir, file));
    }
  }
  if (!slides.length)
    throw new DeckError(
      files.length
        ? `every slide in ${displayPath(deck.dir)}/slides has hide: true.`
        : `no slides/*.mdx files in ${displayPath(deck.dir) === "." ? "the current directory" : displayPath(deck.dir)}.`,
    );
  return { slides, metadata, componentsCode, motionNames, componentNames };
}

export function buildManifest(deck: ResolvedDeck, slides: readonly ScannedSlide[]): DeckManifest {
  if (!slides.length)
    throw new DeckError(
      `no slides/*.mdx files in ${displayPath(deck.dir) === "." ? "the current directory" : displayPath(deck.dir)}.`,
    );
  return assertManifest({
    name: deck.name,
    title: deck.config.title,
    canvas: deck.config.canvas,
    ...(deck.config.transition === undefined ? {} : { transition: deck.config.transition }),
    ...(deck.config.duration === undefined ? {} : { duration: deck.config.duration }),
    slides: slides.map(({ meta }) => meta),
  });
}
