/**
 * `decks mcp`: serves the Decks MCP tools over stdio for a client such as Claude Desktop, and
 * stops the server and its previews when the client goes away.
 */
import { Console } from "node:console";
import { resolve } from "node:path";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { defineCommand } from "citty";
import { createDecksServer } from "../../mcp/server";
import { defaultDecksFolder } from "../../mcp/workspace";

/**
 * The folder from DECKS_FOLDER, which a Claude Desktop extension sets from its settings. An
 * unset setting arrives as the literal `${user_config...}` placeholder.
 */
function folderFromEnv() {
  const value = process.env.DECKS_FOLDER;
  return value && !value.startsWith("${") ? value : undefined;
}

export const mcp = defineCommand({
  meta: { name: "decks mcp", description: "Serve the Decks MCP tools over stdio" },
  args: {
    folder: {
      type: "string",
      description: "Folder that holds the decks (default ~/Documents/Decks)",
    },
  },
  async run({ args }) {
    // stdout carries the protocol, and list_decks runs deck configs in this process: a config's
    // console.log must not land in the stream.
    globalThis.console = new Console({ stdout: process.stderr, stderr: process.stderr });
    const root = resolve(args.folder ?? folderFromEnv() ?? defaultDecksFolder());
    const { server, close } = createDecksServer({ root });
    const transport = new StdioServerTransport();
    // The client closes stdin when it shuts the server down; previews must not outlive it.
    process.stdin.once("end", () => void close());
    // A client that stops the server with a signal instead gets the same cleanup, then an exit.
    for (const signal of ["SIGTERM", "SIGINT", "SIGHUP"] as const)
      process.once(signal, () => void close().then(() => process.exit(0)));
    await server.connect(transport);
  },
});
