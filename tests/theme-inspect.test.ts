import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { expect, onTestFinished, test } from "vitest";
import { THEME_NAMES } from "../packages/core/src/index";
import { cliProcess } from "../packages/node/src/cli/cli-process.test-support";
import { skipBrowserTests } from "../packages/node/src/dev/server.test-support";

/** Between them: every layout, motion template, data template and story part the kit has. */
const decks = ["theme-sample", "recipes", "data-templates", "guide-demos"];
const cases = THEME_NAMES.flatMap((theme) => decks.map((deck) => ({ theme, deck })));

test.skipIf(skipBrowserTests).each(cases)(
  "nothing in $deck leaves the slide or is cut off in $theme",
  { timeout: 180_000 },
  async ({ theme, deck }) => {
    await mkdir(".tmp", { recursive: true });
    const copy = await mkdtemp(join(".tmp", `${theme}-${deck}-`));
    onTestFinished(() => rm(copy, { recursive: true, force: true }));
    await cp(join("examples", deck), copy, {
      recursive: true,
      filter: (file) => basename(file) !== "node_modules",
    });
    await writeFile(join(copy, "theme.json"), JSON.stringify({ extends: theme }));
    const command = cliProcess("bun", ["--silent", "run", "decks", "inspect", copy], {
      // Vitest sets it to "test", which builds the deck with React's development checks.
      env: { ...process.env, NODE_ENV: undefined },
    });
    onTestFinished(() => command.close());
    const [code] = await command.exit;
    expect({ code, ...command.output() }).toEqual({
      code: 0,
      stdout: expect.stringMatching(/^no layout findings in \d+ slides\n$/),
      stderr: "",
    });
  },
);
