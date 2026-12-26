import { test } from "vitest";
import { THEME_NAMES } from "../packages/core/src/index";
import { skipBrowserTests } from "../packages/node/src/dev/server.test-support";
import { expectNoFindings } from "./theme-inspect.test-support";

/** With `guide-demos`: every layout, motion template, data template and story part the kit has. */
const decks = ["theme-sample", "recipes", "data-templates", "guide-options"];
const cases = THEME_NAMES.flatMap((theme) => decks.map((deck) => ({ theme, deck })));

test.skipIf(skipBrowserTests).for(cases)(
  "nothing in $deck leaves the slide or is cut off in $theme",
  { timeout: 180_000 },
  ({ theme, deck }, context) => expectNoFindings(context, deck, theme),
);
