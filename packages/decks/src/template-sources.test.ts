import { spawnSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { expect, inject, it, onTestFinished } from "vitest";

const FOLDERS = ["motion-templates", "data-templates"];

// tsc reads the whole public API; this only bounds a hang.
it("ships template sources that compile when copied into a deck", {
  timeout: 120_000,
}, async () => {
  const packageDir = inject("builtPackage");
  await mkdir(resolve(".tmp"), { recursive: true });
  const deck = await mkdtemp(resolve(".tmp/copied-templates-"));
  onTestFinished(() => rm(deck, { recursive: true, force: true }));
  await mkdir(join(deck, "node_modules/@steamfield"), { recursive: true });
  await symlink(packageDir, join(deck, "node_modules/@steamfield/decks"), "dir");
  // What Vite's client types and the kit's own source declare for these files.
  await writeFile(
    join(deck, "env.d.ts"),
    'declare module "*.module.css" { const classes: Record<string, string>; export default classes; }',
  );
  await cp(resolve("packages/kit/src/style.d.ts"), join(deck, "style.d.ts"));
  const sources: string[] = [];
  for (const folder of FOLDERS) {
    await cp(join(packageDir, "docs", folder), join(deck, "components", folder), {
      recursive: true,
    });
    for (const file of await readdir(join(deck, "components", folder)))
      if (/\.tsx?$/.test(file)) sources.push(join("components", folder, file));
  }
  expect(sources).toContain("components/motion-templates/word-swap.tsx");
  expect(sources).toContain("components/data-templates/line-trend.tsx");

  const compiled = spawnSync(
    resolve("node_modules/.bin/tsc"),
    [
      "--noEmit",
      "--ignoreConfig",
      "--strict",
      "--skipLibCheck",
      "--module",
      "esnext",
      "--moduleResolution",
      "bundler",
      "--target",
      "esnext",
      "--jsx",
      "react-jsx",
      "env.d.ts",
      "style.d.ts",
      ...sources,
    ],
    { cwd: deck, encoding: "utf8" },
  );
  if (compiled.error) throw compiled.error;
  expect(compiled.status, compiled.stdout + compiled.stderr).toBe(0);
});
