/**
 * Runs the decks CLI as a child process for the MCP server. A child keeps the CLI's console
 * output off the server's stdout, which carries the MCP protocol, and keeps the CLI the one
 * owner of its rules.
 */
import { type ChildProcessWithoutNullStreams, spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { stripVTControlCharacters } from "node:util";

/** The command and arguments that run `decks <args>` on the Node running this server. */
export function decksCommand(args: string[]): { command: string; args: string[] } {
  // From source the CLI is TypeScript and needs tsx; the published module sits beside cli.js.
  if (import.meta.url.endsWith(".ts"))
    return {
      command: process.execPath,
      args: [
        "--import",
        // Absolute, because the child's cwd is the decks folder, not this repo.
        pathToFileURL(createRequire(import.meta.url).resolve("tsx")).href,
        "--conditions=@steamfield/decks/source",
        fileURLToPath(new URL("../cli/cli.ts", import.meta.url)),
        ...args,
      ],
    };
  return {
    command: process.execPath,
    args: [fileURLToPath(new URL("./cli.js", import.meta.url)), ...args],
  };
}

/** The environment for a CLI child: no colour, and no Claude Code project to lint against. */
export function decksEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env, NO_COLOR: "1", NODE_NO_WARNINGS: "1" };
  // `decks hook lint` scopes files to CLAUDE_PROJECT_DIR when it is set; the folder is the project.
  delete env.CLAUDE_PROJECT_DIR;
  // Under Claude Desktop, process.execPath is the app's Electron binary, which runs a script as
  // plain Node only with this set; without it a CLI child would start another copy of the app.
  if (process.versions.electron) env.ELECTRON_RUN_AS_NODE = "1";
  return env;
}

/**
 * Runs `decks <args>` in `root` to completion.
 *
 * @param signal Aborting it kills the child; the promise then rejects once the child has exited.
 * @returns The exit code, stdout alone, and stdout and stderr interleaved as `output`, all
 * without terminal colour codes.
 * @throws {Error} When the child cannot be started at all (the Node binary is missing), or the
 * AbortError when `signal` aborts.
 */
export async function runDecks(
  root: string,
  args: string[],
  stdin = "",
  signal?: AbortSignal,
): Promise<{ code: number; stdout: string; output: string }> {
  const { command, args: argv } = decksCommand(args);
  const child = spawn(command, argv, { cwd: root, env: decksEnv(), signal });
  let stdout = "";
  let output = "";
  child.stdout.on("data", (chunk) => {
    stdout += String(chunk);
    output += String(chunk);
  });
  child.stderr.on("data", (chunk) => {
    output += String(chunk);
  });
  const code = await exitCode(child, stdin);
  return {
    code: code ?? 1,
    stdout: stripVTControlCharacters(stdout),
    output: stripVTControlCharacters(output),
  };
}

/** Feeds stdin and waits for the child to close; an error rejects once the child is gone. */
function exitCode(running: ChildProcessWithoutNullStreams, stdin: string): Promise<number | null> {
  return new Promise((resolve, reject) => {
    let failure: Error | undefined;
    running.once("error", (error) => {
      failure = error;
      // A child that never started has nothing left to wait for.
      if (running.pid === undefined) reject(error);
    });
    running.once("close", (code: number | null) => (failure ? reject(failure) : resolve(code)));
    running.stdin.on("error", (error: NodeJS.ErrnoException) => {
      // A child killed or exiting before it reads stdin closes the pipe; its exit reports why.
      if (error.code !== "EPIPE") failure ??= error;
    });
    running.stdin.end(stdin);
  });
}
