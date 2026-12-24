import { test } from "vitest";
import { THEME_NAMES } from "../packages/core/src/index";
import { skipBrowserTests } from "../packages/node/src/dev/server.test-support";
import { expectNoFindings } from "./theme-inspect.test-support";

// Its 85 slides take as long as the other decks together, so it has a file, and a shard, of its own.
test.skipIf(skipBrowserTests).concurrent.for(THEME_NAMES)(
  "nothing in guide-demos leaves the slide or is cut off in %s",
  { timeout: 240_000 },
  (theme, context) => expectNoFindings(context, "guide-demos", theme),
);
