import { globSync, readFileSync } from "node:fs";
import { basename } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

/** A theme that needs more templates by name is styling templates and not kinds of slide. */
const NAMED_TEMPLATES = 8;
/** Classes the kit and the runtime publish. Any other one belongs to a template's CSS Module. */
const PUBLIC_CLASS = /^\.(?:(?:od|rd|is|anchor)-|unit$)/;

const uncommented = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");

/** Times written out, apart from a token's fallback. */
const rawDurations = (css: string) =>
  uncommented(css)
    .replace(/var\([^()]*\)/g, "")
    .match(/(?<![\w-])\d*\.?\d+m?s\b/g) ?? [];

/** What a theme selects on that only one component's build can promise. */
const privateClasses = (css: string) =>
  Array.from(uncommented(css).matchAll(/([^{};]+)\{/g), ([, selector = ""]) => selector)
    .filter((selector) => !selector.trimStart().startsWith("@"))
    .flatMap((selector) => selector.match(/\.[A-Za-z_][\w-]*|\[class\W*=[^\]]*\]/g) ?? [])
    .filter((name) => !PUBLIC_CLASS.test(name));

const namedTemplates = (css: string) =>
  new Set(
    Array.from(
      uncommented(css).matchAll(/data-deck-template[~|^$*]?=["']?([\w-]+)/g),
      ([, name]) => name,
    ),
  );

const root = fileURLToPath(new URL("../packages/kit/src/themes/", import.meta.url));
const themes = globSync("*/", { cwd: root }).map((theme) => ({
  name: basename(theme),
  css: globSync("*.css", { cwd: `${root}/${theme}` })
    .map((file) => readFileSync(`${root}/${theme}/${file}`, "utf8"))
    .join("\n"),
}));

it("tells a raw duration, a private class and a template name from what a theme may write", () => {
  const css = `
    /* .card, 300ms */
    .od-slide.is-cover > [data-deck-part="title"] { transition: left var(--deck-dur-base, 300ms); }
    [data-deck-template="agenda"] { font: 500 1.25rem/1 "x.woff2"; }
    @media (width > 10.5px) { ._card_1x { animation: rise 0.3s 40ms; } [class*="card"] { top: 0 } }
  `;
  expect(rawDurations(css)).toEqual(["0.3s", "40ms"]);
  expect(privateClasses(css)).toEqual(["._card_1x", '[class*="card"]']);
  expect([...namedTemplates(css)]).toEqual(["agenda"]);
});

it.each(themes)("$name designs kinds of slide, with the deck's own timing", ({ css }) => {
  expect(rawDurations(css)).toEqual([]);
  expect(privateClasses(css)).toEqual([]);
  expect(namedTemplates(css).size).toBeLessThanOrEqual(NAMED_TEMPLATES);
});
