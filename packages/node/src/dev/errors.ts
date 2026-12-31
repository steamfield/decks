import { relative } from "node:path";
import { stripVTControlCharacters } from "node:util";
import type { z } from "zod";

/** Appended to an error that the framework, not the author, caused. */
export const bugNotice = "This is a bug in react-decks.";

export const displayPath = (file: string) => relative(process.cwd(), file) || ".";

/** Quotes an argument in a suggested command so a shell treats it as one literal word. */
export function shellWord(value: string): string {
  return /^[a-zA-Z0-9_./-]+$/.test(value) ? value : `'${value.replaceAll("'", "'\\''")}'`;
}

/** Author input is reported at the CLI or Vite boundary, never where it is detected. */
export class DeckError extends Error {
  readonly file: string | undefined;
  readonly id: string | undefined;
  constructor(
    message: string,
    file?: string,
    readonly loc?: { line: number; column: number },
    options?: ErrorOptions & { prefix?: boolean },
  ) {
    const path = file === undefined ? undefined : displayPath(file);
    super(
      `${path && options?.prefix !== false ? `${path}${loc ? `:${loc.line}:${loc.column}` : ""}: ` : ""}${message}`,
      options,
    );
    this.name = "DeckError";
    this.file = file;
    this.id = file;
    // Vite otherwise includes the detector's internal stack in the author overlay.
    this.stack = "";
  }
}

export function validationError(
  file: string,
  issues: readonly z.core.$ZodIssue[],
  input: unknown,
  knownKeys: readonly string[] = [],
  frontmatter = false,
): DeckError {
  const lines = issues.flatMap((issue) => {
    const key = issue.path.join(".");
    let value = input;
    for (const part of issue.path) {
      value = typeof value === "object" && value !== null ? Reflect.get(value, part) : undefined;
    }
    const field = `${frontmatter ? "frontmatter " : ""}${key || "config"}`;
    const got =
      typeof value === "number" && !Number.isFinite(value)
        ? String(value)
        : (JSON.stringify(value) ?? String(value));
    if (issue.code === "unrecognized_keys")
      return issue.keys.map(
        (key) => `unknown key ${JSON.stringify(key)}. Known keys: ${knownKeys.join(", ")}.`,
      );
    if (frontmatter && key === "clicks")
      return [`${field} must be a whole number 0 or greater, got ${got}.`];
    if (frontmatter && key === "layers")
      return [`${field} must be false, "above" or "below", got ${got}.`];
    if (issue.code === "invalid_type")
      return [
        value === undefined
          ? `${field} is required (a ${issue.expected}).`
          : `${field} must be ${/^[aeiou]/.test(issue.expected) ? "an" : "a"} ${issue.expected}, got ${got}.`,
      ];
    if (issue.code === "too_small" && issue.origin === "string")
      return [`${field} must not be empty, got ${got}.`];
    return [`${field}: ${issue.message}, got ${got}.`];
  });
  return new DeckError(lines.join(`\n${displayPath(file)}: `), file);
}

export function compileError(cause: unknown, file: string): DeckError {
  if (cause instanceof DeckError) return cause;
  if (
    !(cause instanceof Error) ||
    !("source" in cause) ||
    typeof cause.source !== "string" ||
    !("ruleId" in cause) ||
    typeof cause.ruleId !== "string"
  )
    throw cause;
  const loc =
    cause instanceof Error &&
    "line" in cause &&
    typeof cause.line === "number" &&
    "column" in cause &&
    typeof cause.column === "number"
      ? { line: cause.line, column: cause.column }
      : undefined;
  const message = cause instanceof Error ? cause.message : String(cause);
  return new DeckError(
    `${message}${/[.!?]$/.test(message) ? "" : "."} Check the slide and its MDX plugins.`,
    file,
    loc,
    { cause },
  );
}

/** Vite and Rolldown may wrap a plugin error while retaining its cause. */
export function authorError(error: unknown): DeckError | undefined {
  if (error instanceof DeckError) return error;
  if (error instanceof Error && error.cause) return authorError(error.cause);
  if (hasErrors(error)) {
    for (const child of error.errors) {
      const found = authorError(child);
      if (found) return found;
    }
  }
  return undefined;
}

/**
 * The author's mistake behind a failed build that could not find an import: a package that is not
 * installed, or a file that is not there. Undefined for any other failure, and for an import that an
 * installed package makes, which is not theirs to fix.
 */
export function missingImport(error: unknown): DeckError | undefined {
  for (const child of hasErrors(error) ? error.errors : [error]) {
    if (!(child instanceof Error)) continue;
    const message = stripVTControlCharacters(child.message);
    const script =
      message.match(/failed to resolve import "([^"]+)" from "([^"]+)"/) ??
      message.match(/Could not resolve '([^']+)' in (\S+)/);
    const style = message.match(/^\[postcss\] ENOENT: .*, open '([^']+)'/);
    const specifier = script?.[1] ?? style?.[1];
    const file = script?.[2] ?? ("id" in child ? child.id : undefined);
    if (!specifier || typeof file !== "string" || /[\\/]node_modules[\\/]/.test(file)) continue;
    const name = specifier.match(/^(@[\w-][\w.-]*\/)?[\w-][\w.-]*(?=\/|$)/)?.[0];
    const fix = name
      ? `Install the package, for example with npm install ${name}, or start the path with ./ if it is a file in the deck.`
      : "Check the path.";
    // The error names the stylesheet the build began with, which may only import the one at fault.
    const nested =
      style &&
      "pluginCode" in child &&
      typeof child.pluginCode === "string" &&
      !child.pluginCode.includes(specifier);
    return new DeckError(
      `cannot find ${JSON.stringify(specifier)}${nested ? ", which a stylesheet it imports asks for" : ""}. ${fix}`,
      file,
      undefined,
      { cause: error },
    );
  }
  return undefined;
}

/**
 * The author's mistake behind a failed build that could not parse one of their modules. Undefined for
 * any other failure, and for a module of an installed package.
 */
export function syntaxError(error: unknown): DeckError | undefined {
  for (const child of hasErrors(error) ? error.errors : [error]) {
    if (!(child instanceof Error)) continue;
    // The file and the position are only in the text: "[who] What is wrong", then a drawing of the line.
    // Vite reads TypeScript and JSX, and Rolldown plain JavaScript.
    const [, problem, file, line, column] =
      stripVTControlCharacters(child.message).match(
        /^\[(?:builtin:vite-transform|PARSE_ERROR)\] (.+)\n\s*╭─\[ (.+):(\d+):(\d+) \]/,
      ) ?? [];
    if (!problem || !file || /[\\/]node_modules[\\/]/.test(file)) continue;
    return new DeckError(
      `${problem}${/[.!?]$/.test(problem) ? "" : "."} Check the syntax.`,
      file,
      { line: Number(line), column: Number(column) },
      { cause: error },
    );
  }
  return undefined;
}

/** What the system said about a file or folder it would not read or write, such as a wrong --out. */
export function fileError(error: unknown): DeckError | undefined {
  if (!(error instanceof Error) || !("code" in error) || !("path" in error)) return undefined;
  if (typeof error.code !== "string" || typeof error.path !== "string") return undefined;
  if (!["EACCES", "EEXIST", "EISDIR", "ENOSPC", "ENOTDIR", "EPERM", "EROFS"].includes(error.code))
    return undefined;
  return new DeckError(
    `Cannot use ${JSON.stringify(displayPath(error.path))}: ${error.message}. Check the path and its permissions.`,
    undefined,
    undefined,
    { cause: error },
  );
}

function hasErrors(error: unknown): error is { errors: unknown[] } {
  return (
    typeof error === "object" && error !== null && "errors" in error && Array.isArray(error.errors)
  );
}
