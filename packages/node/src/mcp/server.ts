/**
 * The Decks MCP server: registers each tool and turns module results and DeckErrors into tool
 * results. Wiring only; the work lives in the modules it calls.
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { DeckError } from "../dev/errors";
import { runDecks } from "./cli-runner";
import { deleteDeckFile, listFiles, readDeckFile, writeDeckFile } from "./files";
import { readGuide } from "./guide";
import { createPreviews, openInBrowser } from "./preview";
import { deckFile, listDecks, prepareWorkspace } from "./workspace";

const deckName = /^[a-z0-9][a-z0-9-]*$/;
// Folders the workspace and the CLI use beside the decks; APFS and NTFS ignore case.
const reservedNames = new Set(["dist", "exports", "node_modules"]);

const text = (body: string, isError = false) => ({
  content: [{ type: "text" as const, text: body }],
  isError,
});

/** Runs a tool body; a DeckError becomes an error result with its message. */
async function tool(body: () => Promise<string | ReturnType<typeof text>>) {
  try {
    const result = await body();
    return typeof result === "string" ? text(result) : result;
  } catch (cause) {
    if (cause instanceof DeckError) return text(cause.message, true);
    throw cause;
  }
}

/** Runs a CLI command as a tool result: its output, and an error when it exits non-zero. */
async function cli(root: string, args: string[]) {
  const { code, output } = await runDecks(root, args);
  return text(output.trim() || (code === 0 ? "Done." : `decks ${args[0]} failed.`), code !== 0);
}

/**
 * Prepares the folder on the first tool call rather than at startup, so a folder the app may
 * not open (macOS asks before an app reads Documents) is reported where the user sees it.
 * A failure is retried on the next call.
 */
function workspace(root: string) {
  let preparing: Promise<void> | undefined;
  return () => {
    preparing ??= prepareWorkspace(root).catch((cause: unknown) => {
      preparing = undefined;
      const reason = cause instanceof Error ? cause.message : String(cause);
      throw new DeckError(
        `Cannot use the decks folder ${root}: ${reason}. If Claude was refused access to it, allow it in System Settings > Privacy & Security > Files and Folders, or choose another folder in the Decks extension's settings.`,
        undefined,
        undefined,
        { cause },
      );
    });
    return preparing;
  };
}

function instructions(root: string) {
  return [
    "Decks makes animated, data-driven slide decks as MDX slides and React components.",
    `Every deck is a folder in ${root}.`,
    "Call decks_guide before writing a deck, and again with a topic (writing-slides, deck-data, deck-design, deck-motion, visualization, building-a-deck) when you reach that part.",
    "After changing slides, run check_deck and fix what it reports, then preview_deck so the user sees the result.",
  ].join("\n");
}

/** The server for the decks folder `root`, and a `close` that also stops every preview. */
export function createDecksServer(options: { root: string; openUrl?: (url: string) => void }): {
  server: McpServer;
  close(): Promise<void>;
} {
  const { root } = options;
  const ready = workspace(root);
  // `decks new` reads, changes and rewrites decks.json, so two at once would lose a deck.
  let creating: Promise<unknown> = Promise.resolve();
  const previews = createPreviews(root, options.openUrl ?? openInBrowser);
  const server = new McpServer(
    { name: "decks", version: "1.0.0" },
    { instructions: instructions(root) },
  );
  const deck = z.string().describe("The deck's name, as list_decks shows it");
  const path = z.string().describe("A path inside the deck, like slides/02-results.mdx");

  server.registerTool(
    "decks_guide",
    {
      description:
        "How to write a good Decks deck. No topic returns the overview and the list of topics; a topic returns that guide.",
      inputSchema: { topic: z.string().optional() },
    },
    ({ topic }) => tool(() => readGuide(topic)),
  );
  server.registerTool(
    "list_decks",
    { description: `List the decks in ${root} with their slide counts.` },
    () =>
      tool(async () => {
        await ready();
        const decks = await listDecks(root);
        if (!decks.length) return `No decks yet in ${root}. create_deck makes one.`;
        return decks.map((entry) => `${entry.name} (${entry.slides} slides)`).join("\n");
      }),
  );
  server.registerTool(
    "create_deck",
    {
      description:
        "Create a new deck. A story deck pins one chart per slide and advances it with prose cards; a conventional deck is a cover and bullet slides.",
      inputSchema: {
        name: z.string().describe("Lowercase letters, digits and hyphens, like q3-review"),
        story: z.boolean().default(false),
      },
    },
    ({ name, story }) =>
      tool(async () => {
        if (!deckName.test(name))
          throw new DeckError(
            `Deck name "${name}" can only use lowercase letters, digits and hyphens, like q3-review.`,
          );
        if (reservedNames.has(name))
          throw new DeckError(`Deck name "${name}" is reserved. Choose another name.`);
        await ready();
        const created = creating.then(() =>
          cli(root, ["new", name, ...(story ? ["--story"] : [])]),
        );
        creating = created.catch(() => undefined);
        return created;
      }),
  );
  server.registerTool(
    "list_files",
    { description: "List the files in a deck.", inputSchema: { deck } },
    ({ deck }) =>
      tool(async () => {
        await ready();
        return (await listFiles(root, deck)).join("\n");
      }),
  );
  server.registerTool(
    "read_file",
    { description: "Read one file in a deck.", inputSchema: { deck, path } },
    ({ deck, path }) =>
      tool(async () => {
        await ready();
        return readDeckFile(root, deck, path);
      }),
  );
  server.registerTool(
    "write_file",
    {
      description:
        "Create or replace one file in a deck. Slide prose is linted first, and a write with error-level patterns is refused with the report.",
      inputSchema: { deck, path, content: z.string() },
    },
    ({ deck, path, content }) =>
      tool(async () => {
        await ready();
        await writeDeckFile(root, deck, path, content);
        return `Wrote ${path}.`;
      }),
  );
  server.registerTool(
    "delete_file",
    { description: "Delete one file in a deck.", inputSchema: { deck, path } },
    ({ deck, path }) =>
      tool(async () => {
        await ready();
        await deleteDeckFile(root, deck, path);
        return `Deleted ${path}.`;
      }),
  );
  server.registerTool(
    "check_deck",
    {
      description:
        "Check for problems after every change: slide file names, speaker-note cues and slide prose. It checks every deck in the folder, so a problem may name another deck.",
      inputSchema: { deck },
    },
    ({ deck }) =>
      tool(async () => {
        await ready();
        deckFile(root, deck);
        return cli(root, ["check"]);
      }),
  );
  server.registerTool(
    "preview_deck",
    {
      description:
        "Open a live preview of the deck in the user's browser. It updates as files change. Arrow keys step through it; P opens the presenter view.",
      inputSchema: { deck },
    },
    ({ deck }) =>
      tool(async () => {
        await ready();
        deckFile(root, deck);
        const url = await previews.open(deck);
        return `The deck is open at ${url} and updates as files change.`;
      }),
  );

  return {
    server,
    async close() {
      await previews.close();
      await server.close();
    },
  };
}
