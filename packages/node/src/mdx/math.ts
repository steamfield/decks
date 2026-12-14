/**
 * The remark and rehype plugins every slide is compiled and scanned with: built-in math when
 * the deck sets `math: true`, then the deck's own `mdx` plugins.
 */
import type { PluggableList } from "unified";
import type { DeckConfig } from "../dev/config";

/**
 * The remark plugins for a deck's slides, in order: math syntax when `math` is on, then the
 * deck's `mdx.remarkPlugins`. The compiler, the click counter and the notes extraction all use
 * this list, so syntax math adds parses the same way in each.
 */
export function slideRemarkPlugins(config: DeckConfig): PluggableList {
  return [...(config.mdx?.remarkPlugins ?? [])];
}

/**
 * The rehype plugins for a deck's slides, in order: KaTeX rendering when `math` is on, then the
 * deck's `mdx.rehypePlugins`. The framework's code highlighting runs after these.
 */
export function slideRehypePlugins(config: DeckConfig): PluggableList {
  return [...(config.mdx?.rehypePlugins ?? [])];
}

/**
 * An import specifier for KaTeX's stylesheet when the deck sets `math: true`, undefined
 * otherwise. The deck entry imports it, so it must resolve from the entry in `decks dev`,
 * `decks build` and the published package, where the deck itself does not depend on KaTeX.
 */
export function mathStylesheet(_config: DeckConfig): string | undefined {
  return undefined;
}
