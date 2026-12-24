import { chmod, cp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { basename } from "node:path";
import { build } from "tsdown";

const config = {
  entry: ["./src/index.ts", "./src/motion.ts", "./src/kit.ts", "./src/node.ts", "./src/cli.ts"],
  format: "esm",
  fixedExtension: false,
  target: "node22",
  deps: {
    alwaysBundle: [/^@react-decks\//],
    neverBundle: (id) =>
      id.endsWith(".css") ||
      (!id.startsWith(".") && !id.startsWith("/") && !id.startsWith("@react-decks/")),
  },
  outputOptions: {
    codeSplitting: true,
    paths: (id) =>
      id.endsWith(".css") && (id.startsWith(".") || id.startsWith("/")) ? `./${basename(id)}` : id,
  },
};

await build({ ...config, dts: false });
// Declaration-only tree shaking drops CSS side effects without dropping runtime styles.
await build({ ...config, clean: false, dts: { dtsOnly: true } });

// JS chunks retain relative CSS imports; ship those files at the same level.
// The kit's global stylesheets ship whole under dist/kit/ below; its CSS Modules are imported
// from JS like runtime's and motion's.
for (const name of ["runtime", "motion", "kit"]) {
  const source = new URL(`../${name}/src/`, import.meta.url);
  for (const file of await readdir(source, { recursive: true })) {
    if (name === "kit" ? file.endsWith(".module.css") : file.endsWith(".css"))
      await cp(new URL(file, source), new URL(`dist/${basename(file)}`, import.meta.url));
  }
}
await cp(new URL("../kit/src/", import.meta.url), new URL("dist/kit/", import.meta.url), {
  recursive: true,
  filter: async (source) =>
    (await stat(source)).isDirectory() || /\.(css|woff2)$|LICENSE\.txt$|theme\.json$/.test(source),
});
await writeFile(new URL("dist/kit/styles.css", import.meta.url), '@import "./styles/index.css";\n');
await cp(
  new URL("../node/templates/", import.meta.url),
  new URL("dist/templates/", import.meta.url),
  { recursive: true },
);
await cp(new URL("../node/lint/", import.meta.url), new URL("dist/lint/", import.meta.url), {
  recursive: true,
});
await cp(new URL("../node/term/", import.meta.url), new URL("dist/term/", import.meta.url), {
  recursive: true,
});
await cp(
  new URL("../../plugins/decks/skills/", import.meta.url),
  new URL("dist/plugin/skills/", import.meta.url),
  { recursive: true },
);
await rm(new URL("docs/", import.meta.url), { recursive: true, force: true });
await cp(new URL("../../docs/guide/", import.meta.url), new URL("docs/", import.meta.url), {
  recursive: true,
});
// Each template ships as readable source to copy into a deck, so its workspace imports become the
// public entry points. The two components that pick a template by name are not copied.
const publicImports = [
  [/from "@react-decks\/motion"/g, 'from "@steamfield/decks/motion"'],
  [/from "@react-decks\/runtime"/g, 'from "@steamfield/decks"'],
  [
    /from "(?:@react-decks\/core|\.\.\/(?!motion-templates|data-templates)[^"]+)"/g,
    'from "@steamfield/decks/kit"',
  ],
];
for (const folder of ["motion-templates", "data-templates"]) {
  const out = new URL(`docs/${folder}/`, import.meta.url);
  await cp(new URL(`../kit/src/${folder}/`, import.meta.url), out, {
    recursive: true,
    filter: (source) => !/\.test\.|test-support|(?:motion|data)-template\.tsx$/.test(source),
  });
  for (const file of await readdir(out)) {
    if (!/\.tsx?$/.test(file)) continue;
    const source = await readFile(new URL(file, out), "utf8");
    await writeFile(
      new URL(file, out),
      publicImports.reduce((text, [from, to]) => text.replace(from, to), source),
    );
  }
}
await cp(new URL("../../LICENSE", import.meta.url), new URL("LICENSE", import.meta.url));
await chmod(new URL("dist/cli.js", import.meta.url), 0o755);
