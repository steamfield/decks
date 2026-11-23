import { chmod, mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { describe, expect, onTestFinished, test, vi } from "vitest";
import { decksCommand } from "../../mcp/cli-runner";
import { folderWithDeck, scratch } from "../../mcp/mcp.test-support";

const cliTimeout = 30_000;

/**
 * A PATH whose first entry has no-op `open` and `xdg-open` commands, so a preview does not open
 * the test machine's browser.
 */
async function pathWithoutBrowser() {
  const bin = join(await scratch(), "bin");
  await mkdir(bin);
  for (const opener of ["open", "xdg-open"]) {
    await writeFile(join(bin, opener), "#!/bin/sh\nexit 0\n");
    await chmod(join(bin, opener), 0o755);
  }
  return `${bin}:${process.env.PATH ?? ""}`;
}

/**
 * `decks mcp <args>` started from source as Claude Desktop starts it, with a connected client.
 * `stderr` returns what the server has written there; `errors` records protocol errors the
 * client saw, such as a line on stdout that is not a JSON-RPC message.
 */
async function startServer(args: string[], env: Record<string, string>) {
  const { command, args: argv } = decksCommand(["mcp", ...args]);
  const inherited = Object.fromEntries(
    Object.entries(process.env).filter(
      (entry): entry is [string, string] => entry[1] !== undefined,
    ),
  );
  const transport = new StdioClientTransport({
    command,
    args: argv,
    env: { ...inherited, PATH: await pathWithoutBrowser(), NO_COLOR: "1", ...env },
    stderr: "pipe",
  });
  let stderr = "";
  transport.stderr?.on("data", (chunk) => {
    stderr += String(chunk);
  });
  const client = new Client({ name: "test", version: "1.0.0" });
  const errors: Error[] = [];
  client.onerror = (error) => errors.push(error);
  await client.connect(transport);
  onTestFinished(() => client.close());
  const call = async (name: string, toolArgs: Record<string, unknown> = {}) => {
    const result = await client.callTool({ name, arguments: toolArgs });
    const content = result.content as { type: string; text?: string }[];
    return {
      isError: result.isError === true,
      text: content.map((part) => part.text ?? "").join("\n"),
    };
  };
  return { client, transport, call, errors, stderr: () => stderr };
}

describe("decks mcp", () => {
  test("works in the folder DECKS_FOLDER names", async () => {
    const root = join(await scratch(), "Chosen");
    const { client } = await startServer([], { DECKS_FOLDER: root });
    expect(client.getInstructions()).toContain(`Every deck is a folder in ${root}.`);
  });

  test("falls back to Documents/Decks when DECKS_FOLDER is the unset placeholder", async () => {
    const home = await scratch();
    const { client } = await startServer([], {
      HOME: home,
      // biome-ignore lint/suspicious/noTemplateCurlyInString: the extension's literal placeholder
      DECKS_FOLDER: "${user_config.decks_folder}",
    });
    expect(client.getInstructions()).toContain(
      `Every deck is a folder in ${join(home, "Documents", "Decks")}.`,
    );
  });

  test("prefers --folder over DECKS_FOLDER", async () => {
    const dir = await scratch();
    const { client } = await startServer(["--folder", join(dir, "Flag")], {
      DECKS_FOLDER: join(dir, "Env"),
    });
    expect(client.getInstructions()).toContain(
      `Every deck is a folder in ${resolve(dir, "Flag")}.`,
    );
  });

  test(
    "keeps a deck config's console.log off the protocol stream",
    async () => {
      const root = await folderWithDeck({
        "deck.config.ts":
          'console.log("hello from the config");\nexport default { title: "Talk" };\n',
      });
      const server = await startServer([], { DECKS_FOLDER: root });
      expect(await server.call("list_decks")).toEqual({ isError: false, text: "talk (1 slide)" });
      expect(server.errors).toEqual([]);
      expect(server.stderr()).toContain("hello from the config");
    },
    cliTimeout,
  );

  test(
    "stops its previews when it is sent SIGTERM",
    async () => {
      const root = await folderWithDeck();
      const { call, transport } = await startServer([], { DECKS_FOLDER: root });
      const opened = await call("preview_deck", { deck: "talk" });
      const url = opened.text.match(/http:\/\/\S+/)?.[0];
      if (url === undefined) throw new Error(`preview_deck returned no URL: ${opened.text}`);
      expect((await fetch(url)).status).toBe(200);

      if (transport.pid === null) throw new Error("decks mcp has no pid");
      process.kill(transport.pid, "SIGTERM");
      await vi.waitFor(() => expect(fetch(url)).rejects.toThrow(), { timeout: 10_000 });
    },
    cliTimeout,
  );
});
