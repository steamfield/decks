// The landing's theme switch: one sample deck, built once per theme (examples.json's `theme`
// entries). The steps come from the first build's recording; every build has the same slides.
import type { Poster } from "../lib/player/example";
import { ENTRIES, loadExample } from "./examples";

export type ThemeBuild = {
  /** The name a deck writes in theme.json. */
  theme: string;
  src: string;
  poster: Poster;
};

export type ThemeSwitchData = {
  builds: ThemeBuild[];
  steps: { slide: number; beat: number }[];
  slideTitles: string[];
};

export function loadThemeSwitch(): ThemeSwitchData {
  const decks = ENTRIES.flatMap((entry) =>
    entry.theme ? [{ theme: entry.theme, example: loadExample(entry) }] : [],
  );
  const builds = decks.map(({ theme, example }) => {
    if (!example.poster)
      throw new Error(
        `public/posters/${example.name}-1280.avif is missing: run node scripts/demo.mjs --only ${example.name}`,
      );
    return { theme, src: `${example.href}index.html`, poster: example.poster };
  });
  const [first] = decks;
  if (!first) throw new Error("src/data/examples.json has no entry with a theme");
  return {
    builds,
    steps: first.example.states.map(({ slide, beat }) => ({ slide, beat })),
    slideTitles: first.example.slideTitles,
  };
}
