/**
 * Builds the Claude Desktop extension `decks.mcpb` from the packed `@steamfield/decks`.
 *
 * Usage: node scripts/pack-mcpb.mjs [--tarball path] [--out path]
 *   --tarball  the packed package to bundle (default: build and pack packages/decks)
 *   --out      where to write the bundle (default dist/decks.mcpb at the repo root)
 *
 * The bundle is a production npm install of the packed package plus React, with the native
 * binaries for every target platform merged in, so one file runs on macOS (arm64, x64) and
 * Windows x64 whichever machine builds it. `natives.json` beside the manifest lists, per
 * target, the native packages the lockfile says it needs, so a test of the bundle can check
 * them without the lockfile (which mcpb leaves out).
 */
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import {
  copyFile,
  cp,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, promisify } from "node:util";

const root = fileURLToPath(new URL("../", import.meta.url));
const mcpbBin = join(root, "node_modules/.bin/mcpb");

/** The platforms the bundle runs on. */
const targets = [
  { os: "darwin", cpu: "arm64" },
  { os: "darwin", cpu: "x64" },
  { os: "win32", cpu: "x64" },
];

/** Runs `bin args` in `cwd`; a failure carries the command and its output. */
async function command(cwd, bin, args) {
  try {
    return await promisify(execFile)(bin, args, {
      cwd,
      timeout: 300_000,
      maxBuffer: 64 * 1024 * 1024,
    });
  } catch (cause) {
    throw new Error(
      `${bin} ${args.join(" ")} in ${cwd} failed\n${cause.stdout ?? ""}\n${cause.stderr ?? ""}`,
      { cause },
    );
  }
}

/** Whether `path` exists; errors other than its absence are thrown. */
async function exists(path) {
  try {
    await stat(path);
    return true;
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
}

/** Builds packages/decks and packs it into `dir`; returns the tarball's path. */
async function packPackage(dir) {
  const packageDir = join(root, "packages/decks");
  await command(packageDir, "node", ["build.mjs"]);
  const { stdout } = await command(packageDir, "npm", [
    "pack",
    "--json",
    "--pack-destination",
    dir,
  ]);
  const [{ filename }] = JSON.parse(stdout);
  return join(dir, filename);
}

/** The bundle's package.json: the packed package and the root's React. */
async function bundlePackageJson(tarball) {
  const { devDependencies } = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
  return {
    name: "decks-mcpb",
    private: true,
    dependencies: {
      "@steamfield/decks": `file:${tarball}`,
      react: devDependencies.react,
      "react-dom": devDependencies["react-dom"],
    },
  };
}

/** Whether an npm `os` or `cpu` list (with `!` exclusions) admits `value`; absent admits all. */
function admits(list, value) {
  if (!list) return true;
  if (list.includes(`!${value}`)) return false;
  const allowed = list.filter((item) => !item.startsWith("!"));
  return allowed.length === 0 || allowed.includes(value);
}

/**
 * The lockfile paths (like `node_modules/@rolldown/binding-darwin-x64`) of every optional
 * package that declares a platform and that `target` installs.
 */
function nativesFor(lockfile, target) {
  return Object.entries(lockfile.packages)
    .filter(
      ([path, entry]) =>
        path &&
        entry.optional &&
        (entry.os || entry.cpu) &&
        admits(entry.os, target.os) &&
        admits(entry.cpu, target.cpu),
    )
    .map(([path]) => path)
    .sort();
}

/**
 * Every installed package directory under `modules`, relative to it, parents before the
 * packages nested in their own node_modules.
 */
async function packageDirs(modules, prefix = "") {
  if (!(await exists(join(modules, prefix)))) return [];
  const found = [];
  for (const entry of await readdir(join(modules, prefix), { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
    const name = join(prefix, entry.name);
    // A scope directory holds packages; it is not a package itself.
    const packages = entry.name.startsWith("@")
      ? (await readdir(join(modules, name), { withFileTypes: true }))
          .filter((scoped) => scoped.isDirectory())
          .map((scoped) => join(name, scoped.name))
      : [name];
    for (const pkg of packages)
      found.push(pkg, ...(await packageDirs(modules, join(pkg, "node_modules"))));
  }
  return found;
}

/**
 * Installs the bundle's lockfile for one target platform in a sibling of `staging` (so the
 * tarball's relative path in the lockfile still resolves) and copies in the packages the
 * staging install lacks: that target's optional native binaries.
 */
async function mergeTarget(staging, target) {
  const dir = join(dirname(staging), `${target.os}-${target.cpu}`);
  await mkdir(dir);
  for (const file of ["package.json", "package-lock.json"])
    await copyFile(join(staging, file), join(dir, file));
  await command(dir, "npm", [
    "ci",
    "--omit=dev",
    "--no-audit",
    "--no-fund",
    `--os=${target.os}`,
    `--cpu=${target.cpu}`,
  ]);
  const targetModules = join(dir, "node_modules");
  const stagingModules = join(staging, "node_modules");
  for (const name of await packageDirs(targetModules))
    if (!(await exists(join(stagingModules, name))))
      await cp(join(targetModules, name), join(stagingModules, name), { recursive: true });
}

/**
 * Checks that every target's native packages, as the lockfile lists them, are in `staging`,
 * and writes the lists to natives.json.
 *
 * @throws {AssertionError} Naming the target and the packages it lacks.
 */
async function checkNatives(staging) {
  const lockfile = JSON.parse(await readFile(join(staging, "package-lock.json"), "utf8"));
  const natives = {};
  for (const target of targets) {
    const name = `${target.os}-${target.cpu}`;
    natives[name] = nativesFor(lockfile, target);
    const missing = [];
    for (const path of natives[name])
      if (!(await exists(join(staging, path, "package.json")))) missing.push(path);
    assert.deepEqual(missing, [], `The bundle lacks native packages for ${name}.`);
  }
  await writeFile(join(staging, "natives.json"), `${JSON.stringify(natives, null, 2)}\n`);
}

/** Writes the bundle's manifest, with the package version, and its icon into `staging`. */
async function writeManifest(staging, version) {
  const source = join(root, "packages/decks/mcpb");
  const manifest = JSON.parse(await readFile(join(source, "manifest.json"), "utf8"));
  await writeFile(
    join(staging, "manifest.json"),
    `${JSON.stringify({ ...manifest, version }, null, 2)}\n`,
  );
  await copyFile(join(source, "icon.png"), join(staging, "icon.png"));
}

/**
 * Builds decks.mcpb at `out` from `tarball` (or a fresh pack of packages/decks) and returns
 * its size in bytes.
 */
async function packBundle(tarball, out) {
  const scratch = await mkdtemp(join(tmpdir(), "decks-mcpb-"));
  try {
    const packed = tarball ?? (await packPackage(scratch));
    const staging = join(scratch, "bundle");
    await mkdir(staging);
    await writeFile(
      join(staging, "package.json"),
      `${JSON.stringify(await bundlePackageJson(packed), null, 2)}\n`,
    );
    await command(staging, "npm", ["install", "--omit=dev", "--no-audit", "--no-fund"]);
    for (const target of targets) await mergeTarget(staging, target);
    await checkNatives(staging);
    // The version of the package actually bundled, which --tarball may not have built here.
    const { version } = JSON.parse(
      await readFile(join(staging, "node_modules/@steamfield/decks/package.json"), "utf8"),
    );
    await writeManifest(staging, version);
    await command(staging, mcpbBin, ["validate", join(staging, "manifest.json")]);
    await mkdir(dirname(out), { recursive: true });
    await command(staging, mcpbBin, ["pack", staging, out]);
    return (await stat(out)).size;
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}

const { values } = parseArgs({
  options: { tarball: { type: "string" }, out: { type: "string" } },
});
const out = resolve(values.out ?? join(root, "dist/decks.mcpb"));
const size = await packBundle(values.tarball && resolve(values.tarball), out);
console.log(`Wrote ${out} (${(size / 1024 / 1024).toFixed(1)} MB)`);
