// @vitest-environment node
import { describe, expect, it } from "vitest";
import { THEME_NAMES } from "../../../packages/core/src/theme-names.ts";
import { ENTRIES, loadExample } from "./examples";
import { loadThemeSwitch } from "./theme-switch";

describe("the landing's theme switch", () => {
  it("offers every theme the package has", () => {
    expect(loadThemeSwitch().builds.map(({ theme }) => theme)).toEqual([...THEME_NAMES]);
  });

  it("plays decks with the same steps, so one position fits them all", () => {
    const steps = ENTRIES.filter((entry) => entry.theme).map((entry) =>
      loadExample(entry).states.map(({ slide, beat }) => ({ slide, beat })),
    );
    for (const each of steps) expect(each).toEqual(loadThemeSwitch().steps);
  });
});
