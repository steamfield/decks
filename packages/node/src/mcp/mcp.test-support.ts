import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { onTestFinished } from "vitest";
import { repoPath } from "../dev/server.test-support";
import { createDecksServer } from "./server";

/** An empty directory under the repo's .tmp, removed after the test. */
export async function scratch() {
  await mkdir(repoPath(".tmp"), { recursive: true });
  const dir = await mkdtemp(join(repoPath(".tmp"), "mcp-"));
  // Vite's optimizer can still be writing its cache after a preview closes: rm retries.
  onTestFinished(() => rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));
  return dir;
}

/**
 * A decks folder outside the repo, as a user's would be, with node_modules linked to the
 * repo's the way the server links it to its own.
 */
export async function outsideFolder() {
  const dir = await mkdtemp(join(tmpdir(), "decks-mcp-"));
  onTestFinished(() => rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));
  await symlink(repoPath("node_modules"), join(dir, "node_modules"), "junction");
  return dir;
}

/**
 * A decks folder registering one deck, written directly rather than through `decks new`, so a
 * test that only needs files does not pay for a CLI start.
 */
export async function folderWithDeck(
  files: Record<string, string> = {},
  name = "talk",
  root?: string,
) {
  root ??= await scratch();
  await writeFile(
    join(root, "decks.json"),
    `${JSON.stringify({ _config: { decksDir: "." }, [name]: { dir: name } }, null, 2)}\n`,
  );
  for (const [file, text] of Object.entries({
    "deck.config.ts": 'export default { title: "Talk" };\n',
    "slides/01-cover.mdx": "# Cover\n",
    ...files,
  })) {
    await mkdir(dirname(join(root, name, file)), { recursive: true });
    await writeFile(join(root, name, file), text);
  }
  return root;
}

/**
 * A client connected in-process to a server for `root`; `opened` and `revealed` record every
 * opened URL and revealed file.
 * The server moves the process into `root`, so the test's working directory is restored after.
 */
export async function connect(root: string) {
  const opened: string[] = [];
  const revealed: string[] = [];
  const cwd = process.cwd();
  const { server, close } = createDecksServer({
    root,
    openUrl: (url) => opened.push(url),
    reveal: (path) => revealed.push(path),
  });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "test", version: "1.0.0" });
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  onTestFinished(async () => {
    process.chdir(cwd);
    await client.close();
    await close();
  });
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const result = await client.callTool({ name, arguments: args });
    const content = result.content as { type: string; text?: string }[];
    return {
      isError: result.isError === true,
      text: content.map((part) => part.text ?? "").join("\n"),
    };
  };
  return { client, call, opened, revealed };
}
