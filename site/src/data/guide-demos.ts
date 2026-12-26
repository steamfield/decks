// Live demos in the package guide. A fence in docs/guide/*.md whose info string carries
// `demo="<deck>/<slide>"` (or `<deck>/<first>..<last>` for a slide transition or a morph)
// plays that slide range of an example deck beside its code on the site; in plain Markdown it
// stays an ordinary code block. A slide is named by its file's stem without the number prefix
// (`slides/42-stagger.mdx` is `stagger`). Adjacent fences that also carry
// `option="<legend>: <label>"` share one player on the site. scripts/demo.mjs builds and records the deck and
// shoots each demo's poster at its last step into public/posters/demos/<deck>/.
//
// No relative imports: scripts/demo.mjs loads this file under plain Node.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const DEMO_POSTERS = "posters/demos";

// Builds, tests and scripts/demo.mjs run from site/.
const repo = () => join(process.cwd(), "..");

// A reel (`demo="<deck>"`, an empty fence) plays a whole registered deck, paused at its gallery
// start step, with no code under it. A range is a slide range of a `listed: false` deck above its code.
export type RangeRef = { kind: "range"; deck: string; first: string; last: string };
export type ReelRef = { kind: "reel"; deck: string };
export type DemoRef = RangeRef | ReelRef;
export type DemoFence = DemoRef & { page: string; code: string; option: DemoOption | null };
export type DeckSlide = { slide: number; stem: string; file: string; source: string };

/** The `demo="…"` attribute of a fence info string, or null when there is none. */
export function parseDemo(meta: string | undefined): DemoRef | null {
  const value = meta?.match(/(?:^|\s)demo="([^"]*)"/)?.[1];
  if (value === undefined) return null;
  if (/^[\w-]+$/.test(value)) return { kind: "reel", deck: value };
  const match = value.match(/^([\w-]+)\/([\w-]+)(?:\.\.([\w-]+))?$/);
  if (!match?.[1] || !match[2])
    throw new Error(
      `demo="${value}": expected demo="<deck>", "<deck>/<slide>" or "<deck>/<first>..<last>"`,
    );
  return { kind: "range", deck: match[1], first: match[2], last: match[3] ?? match[2] };
}

/** One value of an option that adjacent demos share: `option="transition: push"`. */
export type DemoOption = { legend: string; label: string };

/**
 * The `option="<legend>: <label>"` attribute of a fence info string, or null when there is none.
 *
 * @throws {Error} When the colon, the legend or the label is missing; the message quotes the attribute.
 */
export function parseOption(meta: string | undefined): DemoOption | null {
  const value = meta?.match(/(?:^|\s)option="([^"]*)"/)?.[1];
  if (value === undefined) return null;
  const [legend = "", ...rest] = value.split(":");
  const option = { legend: legend.trim(), label: rest.join(":").trim() };
  if (!option.legend || !option.label)
    throw new Error(`option="${value}": expected option="<legend>: <label>"`);
  return option;
}

/** The option as its fence spells it, for error messages. */
export const optionAttribute = ({ legend, label }: DemoOption) => `option="${legend}: ${label}"`;

/** What a demo fence's info string asks for; only a slide range can be one value of an option. */
export type DemoRequest = { ref: RangeRef; option: DemoOption } | { ref: DemoRef; option: null };

/**
 * The demo and option of a fence info string, or null when it asks for no demo.
 *
 * @throws {Error} When either attribute is malformed, or `option` has no slide range to belong to.
 */
export function parseDemoRequest(meta: string | undefined): DemoRequest | null {
  const ref = parseDemo(meta);
  const option = parseOption(meta);
  if (!option) return ref && { ref, option: null };
  if (!ref)
    throw new Error(`${optionAttribute(option)}: the fence needs a demo="<deck>/<slide>" to play`);
  if (ref.kind === "reel")
    throw new Error(
      `${optionAttribute(option)}: demo="${ref.deck}" plays a whole deck; an option needs demo="<deck>/<slide>"`,
    );
  return { ref, option };
}

/** The demo's file-safe name, for its poster. */
export const demoName = ({ first, last }: RangeRef) =>
  first === last ? first : `${first}--${last}`;

/** A deck's slides in deck order (sorted file names, as the framework orders them). */
export function deckSlides(deck: string): DeckSlide[] {
  const dir = join(repo(), "examples", deck, "slides");
  return readdirSync(dir)
    .filter((file) => file.endsWith(".mdx"))
    .sort()
    .map((file, index) => {
      const source = readFileSync(join(dir, file), "utf8");
      // A hidden slide takes no number, which would shift every demo after it.
      if (/^hide:\s*true\s*$/m.test(source))
        throw new Error(`examples/${deck}/slides/${file}: a demo deck has no hidden slides`);
      return {
        slide: index + 1,
        stem: file.replace(/^\d+-/, "").replace(/\.mdx$/, ""),
        file: `slides/${file}`,
        source,
      };
    });
}

/**
 * The 1-based slide numbers a demo covers, and its slides.
 *
 * @throws {Error} When a name matches no slide or several, or the range runs backwards.
 */
export function resolveDemo(ref: RangeRef) {
  const slides = deckSlides(ref.deck);
  const find = (stem: string) => {
    const matches = slides.filter((slide) => slide.stem === stem);
    if (matches.length !== 1)
      throw new Error(
        `demo="${ref.deck}/${stem}": ${matches.length} slides in examples/${ref.deck}/slides are named ${stem}`,
      );
    return matches[0] as DeckSlide;
  };
  const first = find(ref.first);
  const last = find(ref.last);
  if (last.slide < first.slide)
    throw new Error(`demo="${ref.deck}/${ref.first}..${ref.last}": the range runs backwards`);
  return {
    first: first.slide,
    last: last.slide,
    slides: slides.slice(first.slide - 1, last.slide),
  };
}

/** Reads one guide fence's demo, adding the page to the message of a malformed one. */
function pageDemo(meta: string | undefined, page: string): DemoRequest | null {
  try {
    return parseDemoRequest(meta);
  } catch (error) {
    throw new Error(`docs/guide/${page}: ${(error as Error).message}`, { cause: error });
  }
}

/** A guide page's Markdown, by its file name. */
export const guideSource = (page: string) => readFileSync(join(repo(), "docs/guide", page), "utf8");

/** Every demo fence in the package guide, reels included, in page and source order. */
function guideFences(): DemoFence[] {
  const dir = join(repo(), "docs/guide");
  return readdirSync(dir)
    .filter((file) => file.endsWith(".md"))
    .sort()
    .flatMap((page) =>
      Array.from(
        // A fence closes on a line of the same backticks, so ````mdx can hold ``` blocks.
        guideSource(page).matchAll(/^(`{3,})(\S*)([^\n]*)\n([\s\S]*?)^\1$/gm),
        (match) => {
          const demo = pageDemo(match[3], page);
          const code = (match[4] ?? "").replace(/\n$/, "");
          return demo ? [{ ...demo.ref, option: demo.option, page, code }] : [];
        },
      ).flat(),
    );
}

/** The framed demos: a slide range of a deck above its code. */
export const guideDemos = () =>
  guideFences().filter((fence): fence is RangeRef & DemoFence => fence.kind === "range");

/** The reels: a whole deck played in the guide, with no code. */
export const guideReels = () =>
  guideFences().filter((fence): fence is ReelRef & DemoFence => fence.kind === "reel");

/** The poster's base URL for a demo, or null before `make demo` has shot it. */
export function demoPoster(ref: RangeRef, site = process.cwd()) {
  const base = `${DEMO_POSTERS}/${ref.deck}/${demoName(ref)}`;
  return existsSync(join(site, "public", `${base}-1920.avif`)) ? `/${base}` : null;
}
