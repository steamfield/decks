import { Readable } from "node:stream";
import { format, stripVTControlCharacters } from "node:util";
import { vi } from "vitest";
import { runCli } from "./cli-command";

/**
 * Runs a command inside the test's process, from `cwd`, and returns its exit code and output.
 * Starting Node and the CLI costs a second or more under load, so a test starts a process with
 * `cli` only when the process is its subject: a signal, a real pipe, or a server that stays up.
 */
export async function runDecks(cwd: string, args: string[], stdin = "") {
  const output = { stdout: "", stderr: "" };
  const print =
    (channel: keyof typeof output) =>
    (...values: unknown[]) => {
      output[channel] += `${stripVTControlCharacters(format(...values))}\n`;
    };
  const spies = [
    vi
      .spyOn(process, "stdin", "get")
      .mockReturnValue(Readable.from([stdin]) as typeof process.stdin),
    vi.spyOn(console, "log").mockImplementation(print("stdout")),
    vi.spyOn(console, "info").mockImplementation(print("stdout")),
    vi.spyOn(console, "warn").mockImplementation(print("stderr")),
    vi.spyOn(console, "error").mockImplementation(print("stderr")),
  ];
  const before = { cwd: process.cwd(), exitCode: process.exitCode };
  process.exitCode = undefined;
  process.chdir(cwd);
  try {
    await runCli(args);
    return { code: process.exitCode ?? 0, ...output };
  } finally {
    process.chdir(before.cwd);
    process.exitCode = before.exitCode;
    for (const spy of spies) spy.mockRestore();
  }
}
