import { cp, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { expect, type TestContext } from "vitest";
import { cliProcess } from "../packages/node/src/cli/cli-process.test-support";

/** Runs `decks inspect` on a copy of an example deck in a theme, and expects no findings. Contrast notes pass. */
export async function expectNoFindings(
  { onTestFinished }: Pick<TestContext, "onTestFinished">,
  deck: string,
  theme: string,
) {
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
    stdout: expect.stringMatching(/^(?:note: .*\n)*no layout findings in \d+ slides\n$/),
    stderr: "",
  });
}
