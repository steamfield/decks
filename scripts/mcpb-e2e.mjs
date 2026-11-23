/**
 * End-to-end test of the Claude Desktop extension: packs decks.mcpb (or takes one), unpacks
 * it, starts the server exactly as its manifest tells Claude Desktop to, and drives the tools a
 * user's conversation would through a real MCP client.
 *
 * Usage: node scripts/mcpb-e2e.mjs [--bundle path]
 *   --bundle  test this .mcpb instead of packing one
 * Prints PASS/FAIL per step and exits 1 on any failure.
 */
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { chmod, mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs, promisify } from "node:util";

const root = fileURLToPath(new URL("../", import.meta.url));
const { values } = parseArgs({ options: { bundle: { type: "string" } } });
const scratch = await mkdtemp(join(tmpdir(), "decks-mcpb-e2e-"));
const bundle = values.bundle ? resolve(values.bundle) : join(scratch, "decks.mcpb");
const unpacked = join(scratch, "unpacked");
const folder = join(scratch, "My Decks");

/** The platforms the bundle runs on, as natives.json names them. */
const targets = ["darwin-arm64", "darwin-x64", "win32-x64"];

let passed = 0;
let failed = 0;

async function step(name, run) {
  try {
    const result = await run();
    console.log(`PASS ${name}`);
    passed++;
    return result;
  } catch (error) {
    console.error(`FAIL ${name}`, error);
    failed++;
    throw error;
  }
}

async function command(bin, args) {
  try {
    return await promisify(execFile)(bin, args, {
      cwd: root,
      timeout: 600_000,
      maxBuffer: 64 * 1024 * 1024,
    });
  } catch (cause) {
    throw new Error(
      `${bin} ${args.join(" ")} failed\n${cause.stdout ?? ""}\n${cause.stderr ?? ""}`,
      {
        cause,
      },
    );
  }
}

async function exists(path) {
  try {
    await stat(path);
    return true;
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
}

/**
 * A PATH whose first entry has no-op `open` and `xdg-open` commands, so previews and exports do
 * not open the test machine's browser or file manager.
 */
async function pathWithoutOpener() {
  const bin = join(scratch, "bin");
  await mkdir(bin);
  for (const opener of ["open", "xdg-open"]) {
    await writeFile(join(bin, opener), "#!/bin/sh\nexit 0\n");
    await chmod(join(bin, opener), 0o755);
  }
  return `${bin}:${process.env.PATH ?? ""}`;
}

/** The manifest's command, arguments and environment with Claude Desktop's substitutions. */
function launchConfig(manifest, path) {
  const { command, args, env } = manifest.server.mcp_config;
  const placeholders = { "${__dirname}": unpacked, "${user_config.decks_folder}": folder };
  const substitute = (value) =>
    Object.entries(placeholders).reduce((text, [key, to]) => text.replaceAll(key, to), value);
  return {
    command,
    args: args.map(substitute),
    env: {
      ...Object.fromEntries(Object.entries(env).map(([key, value]) => [key, substitute(value)])),
      PATH: path,
    },
  };
}

/** Starts the unpacked bundle's server with the MCP SDK it ships and connects a client. */
async function connect(manifest) {
  const sdk = join(unpacked, "node_modules/@modelcontextprotocol/sdk/dist/esm/client");
  const { Client } = await import(pathToFileURL(join(sdk, "index.js")).href);
  const { StdioClientTransport } = await import(pathToFileURL(join(sdk, "stdio.js")).href);
  const transport = new StdioClientTransport({
    ...launchConfig(manifest, await pathWithoutOpener()),
    stderr: "pipe",
  });
  let stderr = "";
  transport.stderr?.on("data", (chunk) => {
    stderr += String(chunk);
  });
  const client = new Client({ name: "mcpb-e2e", version: "1.0.0" });
  await client.connect(transport);
  /** Calls a tool; an error result throws with its text and the server's stderr. */
  const call = async (name, args = {}) => {
    const result = await client.callTool({ name, arguments: args }, undefined, {
      timeout: 300_000,
    });
    const text = result.content.map((part) => part.text ?? "").join("\n");
    if (result.isError) throw new Error(`${name} failed:\n${text}\nserver stderr:\n${stderr}`);
    return text;
  };
  return { client, call };
}

/**
 * Fetches the preview page, its entry module, and the framework module the entry imports,
 * which Vite pre-bundles from the bundle's node_modules behind the folder's link.
 */
async function fetchPreview(url) {
  const page = await fetch(url);
  assert.equal(page.status, 200, `GET ${url}`);
  const html = await page.text();
  const entries = [...html.matchAll(/<script type="module" src="([^"]+)"/g)].map(([, src]) => src);
  const entry = entries.find((src) => !src.includes("@vite/client"));
  assert(entry, `The preview page has no module entry:\n${html}`);
  const entryResponse = await fetch(new URL(entry, url));
  assert.equal(entryResponse.status, 200, `GET ${entry}`);
  const source = await entryResponse.text();
  const framework = source.match(/from\s+"([^"]*@steamfield_decks[^"]*)"/)?.[1];
  assert(framework, `${entry} imports no @steamfield/decks module:\n${source.slice(0, 1000)}`);
  const frameworkResponse = await fetch(new URL(framework, url));
  assert.equal(frameworkResponse.status, 200, `GET ${framework}`);
  assert((await frameworkResponse.text()).includes("mountDeck"), `${framework} has no mountDeck`);
}

/** Fails if anything still answers at `url`. */
async function stoppedAnswering(url) {
  const answered = await fetch(url).then(
    () => true,
    () => false,
  );
  assert(!answered, `${url} still answers after the client closed the server.`);
}

const slide = `---
title: Welcome
---

# Welcome to the quarterly review.

Sales grew in every region this quarter.
`;

async function exercise(manifest) {
  const { client, call } = await step("server starts from the unpacked bundle", () =>
    connect(manifest),
  );
  let previewUrl;
  try {
    await step("lists the eleven tools the manifest declares", async () => {
      const { tools } = await client.listTools();
      assert.deepEqual(
        tools.map((tool) => tool.name).sort(),
        manifest.tools.map((tool) => tool.name).sort(),
      );
      assert.equal(tools.length, 11);
    });
    await step("decks_guide returns the index and one reference", async () => {
      const index = await call("decks_guide");
      assert(
        index.includes("building-a-deck"),
        `The guide index lists no building-a-deck:\n${index}`,
      );
      const topic = "building-a-deck/references/workflow.md";
      const shipped = await readFile(join(root, "plugins/decks/skills", topic), "utf8");
      assert.equal(await call("decks_guide", { topic }), shipped);
    });
    await step("create_deck makes a deck in DECKS_FOLDER", async () => {
      await call("create_deck", { name: "quarterly" });
      assert(await exists(join(folder, "quarterly/deck.config.ts")));
    });
    await step("write_file saves a slide", async () => {
      await call("write_file", { deck: "quarterly", path: "slides/01-cover.mdx", content: slide });
      assert.equal(await readFile(join(folder, "quarterly/slides/01-cover.mdx"), "utf8"), slide);
    });
    await step("check_deck passes", () => call("check_deck", { deck: "quarterly" }));
    await step("export_deck writes one self-contained HTML file", async () => {
      await call("export_deck", { deck: "quarterly", format: "html" });
      const html = await readFile(join(folder, "Exports/quarterly.html"), "utf8");
      assert(html.includes('<div id="deck-root">'), "The export is not the deck's page");
      assert(!/<script[^>]+src=/.test(html), "The export loads a separate script file");
    });
    previewUrl = await step("preview_deck returns a URL", async () => {
      const text = await call("preview_deck", { deck: "quarterly" });
      const url = text.match(/https?:\/\/\S+?(?=\s|$)/)?.[0];
      assert(url, `preview_deck returned no URL:\n${text}`);
      return url;
    });
    await step("the preview serves the page and the framework from the bundle", () =>
      fetchPreview(previewUrl),
    );
  } finally {
    await client.close();
  }
  if (previewUrl)
    await step("closing the client stops the preview", () => stoppedAnswering(previewUrl));
}

/**
 * Checks every native package natives.json lists for each target is in the unpacked bundle,
 * and that each list has at least the rolldown and lightningcss bindings, so an empty list
 * cannot pass.
 */
async function checkNatives() {
  const natives = JSON.parse(await readFile(join(unpacked, "natives.json"), "utf8"));
  assert.deepEqual(Object.keys(natives).sort(), [...targets].sort());
  for (const [target, paths] of Object.entries(natives)) {
    for (const required of ["node_modules/@rolldown/binding-", "node_modules/lightningcss-"])
      assert(
        paths.some((path) => path.startsWith(required)),
        `natives.json lists no ${required}* for ${target}: ${paths.join(", ")}`,
      );
    const missing = [];
    for (const path of paths)
      if (!(await exists(join(unpacked, path, "package.json")))) missing.push(path);
    assert.deepEqual(missing, [], `The bundle lacks native packages for ${target}.`);
  }
}

try {
  if (!values.bundle)
    await step("pack decks.mcpb", () =>
      command("node", [join(root, "scripts/pack-mcpb.mjs"), "--out", bundle]),
    );
  await step("mcpb unpack", () =>
    command(join(root, "node_modules/.bin/mcpb"), ["unpack", bundle, unpacked]),
  );
  await step("the bundle holds every target's native packages", checkNatives);
  const manifest = JSON.parse(await readFile(join(unpacked, "manifest.json"), "utf8"));
  await exercise(manifest);
} catch {
  // The failed step has already printed its error.
} finally {
  console.log(`${passed} passed, ${failed} failed`);
  await rm(scratch, { recursive: true, force: true });
  process.exitCode = failed ? 1 : 0;
}
