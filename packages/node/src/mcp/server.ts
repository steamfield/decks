/**
 * The Decks MCP server: registers each tool and turns module results and DeckErrors into tool
 * results. Wiring only; the work lives in the modules it calls.
 */

import { join, relative } from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { loadDeck } from "../dev/config";
import { DeckError } from "../dev/errors";
import { scanSlides } from "../mdx/slides";
import { createCapture, revealInFileManager } from "./capture";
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
async function tool(body: () => Promise<string | CallToolResult>): Promise<CallToolResult> {
  try {
    const result = await body();
    return typeof result === "string" ? text(result) : result;
  } catch (cause) {
    if (cause instanceof DeckError) return text(cause.message, true);
    throw cause;
  }
}

/** A CLI run's output as a tool result, and an error when it exited non-zero. */
function cliResult(args: string[], { code, output }: { code: number; output: string }) {
  return text(output.trim() || (code === 0 ? "Done." : `decks ${args[0]} failed.`), code !== 0);
}

/**
 * Runs `decks check`; when it reports prose hits, also runs `decks lint` and appends its hits,
 * because the check only counts them and the model cannot run the lint itself. Both cover every
 * deck in the folder, so hits in another deck are named too.
 */
async function checkDecks(root: string, signal: AbortSignal) {
  const check = await runDecks(root, ["check"], "", signal);
  if (check.code === 0 || !/prose hit/.test(check.output)) return check;
  const lint = await runDecks(root, ["lint"], "", signal);
  return { code: check.code, output: `${check.output.trim()}\n\n${lint.output.trim()}` };
}

/** What inspect prints when it finished every slide, findings or not. */
const inspectFinished = /^(?:no layout findings in|\d+ findings? in) /m;

/** The review's layout section, from `decks inspect --every-click`'s output for the deck. */
function layoutSection(
  slide: number,
  inspect: string,
): { text: string; verified: boolean; problems: boolean } {
  if (!inspectFinished.test(inspect))
    return {
      text: `Unverified, layout at every click: decks inspect --every-click did not finish: ${inspect.trim()}`,
      verified: false,
      problems: false,
    };
  const ours = new RegExp(
    `^(?:slide ${slide} click \\d+ \\(|\\.{3} and \\d+ more on slide ${slide} click \\d+$)`,
  );
  const lines = inspect.split("\n").filter((line) => ours.test(line));
  if (lines.length === 0)
    return {
      text: "Layout at every click: no findings on this slide.",
      verified: true,
      problems: false,
    };
  return {
    text: `Layout at every click (decks inspect --every-click):\n${lines.join("\n")}`,
    verified: true,
    problems: true,
  };
}

/**
 * The review_slide report: what could not be captured, then the slide's own lines from `decks
 * check` and `decks inspect --every-click`. An error when anything is unverified or a finding
 * other than a check note names the slide.
 *
 * @param file - The slide's path from the decks folder, as check prints it.
 * @param unverified - One line per click whose image could not be captured.
 */
function reviewReport(
  slide: number,
  file: string,
  unverified: readonly string[],
  check: string,
  inspect: string,
) {
  // Check prints the path after its prefix (`talk: notes: talk/slides/...`), lint at the start.
  const checkLines = check
    .split("\n")
    .filter((line) => line.startsWith(file) || line.includes(` ${file}`));
  const layout = layoutSection(slide, inspect);
  const sections = [
    `Slide ${slide} (${file}).`,
    unverified.length > 0
      ? `Unverified, no image:\n${unverified.join("\n")}`
      : "Every click was captured.",
    checkLines.length > 0
      ? `decks check:\n${checkLines.join("\n")}`
      : "decks check: nothing on this slide.",
    layout.text,
  ];
  const problems = layout.problems || checkLines.some((line) => !line.includes(": note: "));
  return text(sections.join("\n\n"), unverified.length > 0 || !layout.verified || problems);
}

/** How to give Claude access to a folder it was refused, on this platform. */
function accessHint(): string {
  const allow =
    process.platform === "darwin"
      ? "allow Claude access to it in System Settings > Privacy & Security > Files and Folders"
      : "check the folder's permissions";
  return ` To fix it, ${allow}, or choose another folder in the Decks extension's settings.`;
}

/**
 * Prepares the folder on the first tool call rather than at startup, so a folder the app may
 * not open (macOS asks before an app reads Documents) is reported where the user sees it.
 * A failure is retried on the next call.
 */
function workspace(root: string) {
  let preparing: Promise<void> | undefined;
  return () => {
    preparing ??= prepareWorkspace(root).then(
      () => {
        // DeckError messages show paths relative to the working directory; from the decks
        // folder they read as the user sees them, `talk/slides/01-cover.mdx`. The server
        // works in one folder, so it owns the process's directory.
        process.chdir(root);
      },
      (cause: unknown) => {
        preparing = undefined;
        const reason = cause instanceof Error ? cause.message : String(cause);
        const code = cause instanceof Error && "code" in cause ? cause.code : undefined;
        const hint = code === "EACCES" || code === "EPERM" ? accessHint() : "";
        throw new DeckError(
          `Cannot use the decks folder ${root}: ${reason}.${hint}`,
          undefined,
          undefined,
          { cause },
        );
      },
    );
    return preparing;
  };
}

/** One list_decks line: the deck with its slide count, or why it could not be loaded. */
function deckLine({ name, slides, problem }: { name: string; slides?: number; problem?: string }) {
  if (problem !== undefined) return `${name} (cannot load: ${problem})`;
  return `${name} (${slides} ${slides === 1 ? "slide" : "slides"})`;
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
export function createDecksServer(options: {
  root: string;
  openUrl?: (url: string) => void;
  reveal?: (path: string) => void;
}): {
  server: McpServer;
  close(): Promise<void>;
} {
  const { root } = options;
  const ready = workspace(root);
  // `decks new` reads, changes and rewrites decks.json, so two at once would lose a deck.
  let creating: Promise<unknown> = Promise.resolve();
  const capture = createCapture(root);
  const reveal = options.reveal ?? revealInFileManager;
  const previews = createPreviews(root, options.openUrl ?? openInBrowser);
  // Aborted by close(), so a CLI child still running when the server stops is killed with it.
  const shutdown = new AbortController();
  const cancelled = (request: AbortSignal) => AbortSignal.any([shutdown.signal, request]);
  const server = new McpServer(
    { name: "decks", version: "1.0.0" },
    { instructions: instructions(root) },
  );

  /**
   * An image of the slide at arrival and each click, then its check and layout report. A click
   * that fails to capture is named as unverified while the others are still returned.
   *
   * @throws {DeckError} When the slide number is out of range, in screenshot_slide's words.
   */
  async function reviewSlide(deck: string, slide: number, signal: AbortSignal) {
    const dir = deckFile(root, deck);
    const slides = await scanSlides(await loadDeck(dir, deck));
    const meta = slides[slide - 1]?.meta;
    if (!meta) {
      // `decks shot` refuses the slide in the CLI's own words, the error screenshot_slide gives.
      await capture.screenshot(deck, slide, 0, signal);
      throw new DeckError(`Slide ${slide} appeared while it was being reviewed. Review it again.`);
    }
    const content: CallToolResult["content"] = [];
    const unverified: string[] = [];
    for (let click = 0; click <= meta.clicks; click++) {
      const label = click === 0 ? "click 0 (arrival)" : `click ${click}`;
      try {
        const png = await capture.screenshot(deck, slide, click, signal);
        content.push(
          { type: "text", text: `Slide ${slide}, ${label}:` },
          { type: "image", data: png.toString("base64"), mimeType: "image/png" },
        );
      } catch (cause) {
        // An abort is not a failed capture: it ends the review.
        if (!(cause instanceof DeckError)) throw cause;
        unverified.push(`${label}: ${cause.message}`);
      }
    }
    const check = await checkDecks(root, signal);
    const inspect = await capture.inspectEveryClick(deck, signal).catch((cause: unknown) => {
      if (!(cause instanceof DeckError)) throw cause;
      return { code: 1, output: cause.message };
    });
    const file = relative(root, join(dir, meta.file));
    const report = reviewReport(slide, file, unverified, check.output, inspect.output);
    return { content: [...content, ...report.content], isError: report.isError };
  }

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
        return decks.map(deckLine).join("\n");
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
    ({ name, story }, { signal }) =>
      tool(async () => {
        if (!deckName.test(name))
          throw new DeckError(
            `Deck name "${name}" can only use lowercase letters, digits and hyphens, like q3-review.`,
          );
        if (reservedNames.has(name))
          throw new DeckError(`Deck name "${name}" is reserved. Choose another name.`);
        await ready();
        const args = ["new", name, ...(story ? ["--story"] : [])];
        const created = creating.then(() => runDecks(root, args, "", cancelled(signal)));
        creating = created.catch(() => undefined);
        const result = await created;
        if (result.code !== 0) return cliResult(args, result);
        return `Created ${name}. Its slides are in ${name}/slides; preview_deck opens it.`;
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
    ({ deck, path, content }, { signal }) =>
      tool(async () => {
        await ready();
        await writeDeckFile(root, deck, path, content, cancelled(signal));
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
    ({ deck }, { signal }) =>
      tool(async () => {
        await ready();
        deckFile(root, deck);
        return cliResult(["check"], await checkDecks(root, cancelled(signal)));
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

  server.registerTool(
    "screenshot_slide",
    {
      description:
        "See one slide as an image, at a click step (0 is before any click). Look at every slide you change before calling it done. The first screenshot may download a browser engine of about 150 MB.",
      inputSchema: {
        deck,
        slide: z.number().int().min(1).describe("The slide number, from 1"),
        click: z.number().int().min(0).default(0),
      },
    },
    ({ deck, slide, click }, { signal }) =>
      tool(async () => {
        await ready();
        deckFile(root, deck);
        const png = await capture.screenshot(deck, slide, click, cancelled(signal));
        return {
          content: [
            { type: "image" as const, data: png.toString("base64"), mimeType: "image/png" },
          ],
          isError: false,
        };
      }),
  );
  server.registerTool(
    "review_slide",
    {
      description:
        "Review one slide after changing it: an image at arrival and at every click, then the check_deck findings on that slide and anything that overflows its box at any click. A click that could not be captured is named as unverified. Each image builds the deck, so a slide with many clicks takes a while.",
      inputSchema: {
        deck,
        slide: z.number().int().min(1).describe("The slide number, from 1"),
      },
    },
    ({ deck, slide }, { signal }) =>
      tool(async () => {
        await ready();
        return reviewSlide(deck, slide, cancelled(signal));
      }),
  );
  server.registerTool(
    "export_deck",
    {
      description:
        "Save the deck to share it: html is one file that plays offline in any browser and can be emailed; pdf is one page per slide. Both go in the Exports folder, which opens when done.",
      inputSchema: { deck, format: z.enum(["html", "pdf"]).default("html") },
    },
    ({ deck, format }, { signal }) =>
      tool(async () => {
        await ready();
        deckFile(root, deck);
        const path = await capture.exportDeck(deck, format, cancelled(signal));
        reveal(path);
        return `Saved ${path}.`;
      }),
  );

  return {
    server,
    async close() {
      shutdown.abort();
      await previews.close();
      await server.close();
    },
  };
}
