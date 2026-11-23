import { describe, expect, test } from "vitest";
import { runDecks } from "./cli-runner";
import { folderWithDeck } from "./mcp.test-support";

describe("runDecks", () => {
  test("returns the exit code and output of a finished command", async () => {
    const root = await folderWithDeck();
    const result = await runDecks(root, ["check"]);
    expect(result).toEqual({
      code: 0,
      stdout: "All decks check out.\n",
      output: "All decks check out.\n",
    });
  });

  test("stops a command that would run forever when its signal aborts, and rejects", async () => {
    const root = await folderWithDeck();
    const controller = new AbortController();
    // `decks dev` serves until it is killed, so settling at all means the child stopped.
    const running = runDecks(root, ["dev", "talk"], "", controller.signal);
    controller.abort();
    await expect(running).rejects.toMatchObject({ name: "AbortError" });
  });
});
