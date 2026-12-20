import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { expect, it, onTestFinished } from "vitest";
import { cli, repoPath } from "../../dev/server.test-support";

async function check(slides: Record<string, string>) {
  await mkdir(repoPath(".tmp"), { recursive: true });
  const dir = await mkdtemp(repoPath(".tmp/check-reach-"));
  onTestFinished(() => rm(dir, { recursive: true, force: true }));
  const files = {
    "decks.json": JSON.stringify({ q3: { dir: "decks/quarterly" } }),
    "decks/quarterly/deck.config.ts": 'export default { title: "Quarterly" };',
    "decks/quarterly/data/ferry.ts":
      'export const ferry = { series: [{ label: "Harbour", values: [12, 4] }] };',
    ...Object.fromEntries(
      Object.entries(slides).map(([name, source]) => [`decks/quarterly/slides/${name}`, source]),
    ),
  };
  for (const [file, contents] of Object.entries(files)) {
    await mkdir(dirname(join(dir, file)), { recursive: true });
    await writeFile(join(dir, file), contents);
  }
  const process = cli(dir, ["check"]);
  const [code] = await process.exit;
  return { code, ...process.output() };
}

function slide(clicks: number | undefined, body: string) {
  return `---\ntitle: Ferry riders fell.\n${clicks === undefined ? "" : `clicks: ${clicks}\n`}---\n\nimport { ferry } from "../data/ferry"\n\n${body}\n`;
}

it.each([
  [
    "a line-trend",
    '<DataTemplate template="line-trend" series={[harbour, river]} />',
    'line-trend shows its last beat on click 2. Raise clicks to 2, or set build="together" to show it on arrival.',
  ],
  [
    "a step",
    "<Step at={2}>Then the ferry.</Step>",
    "<Step> shows its last beat on click 2. Raise clicks to 2.",
  ],
])(
  "fails a slide whose declared clicks stop before %s's last beat, naming the fix",
  async (_, body, finding) => {
    const result = await check({ "04-ferry.mdx": slide(1, body) });
    expect(result).toEqual({
      code: 1,
      stdout: "",
      stderr: `q3: clicks: decks/quarterly/slides/04-ferry.mdx:8 declares clicks: 1, but its ${finding}\n`,
    });
  },
);

it("passes a declared count above the last beat and leaves a slide without clicks: alone", async () => {
  const result = await check({
    "01-held.mdx": slide(4, '<DataTemplate template="line-trend" series={[a, b]} />'),
    "02-counted.mdx": slide(undefined, '<DataTemplate template="line-trend" series={[a, b]} />'),
  });
  expect(result).toEqual({ code: 0, stdout: "All decks check out.\n", stderr: "" });
});

it("notes a steps line-trend with an imported series as unverified without failing", async () => {
  const result = await check({
    "04-ferry.mdx": slide(1, '<DataTemplate template="line-trend" series={ferry.series} />'),
  });
  expect(result).toEqual({
    code: 0,
    stdout:
      'q3: note: decks/quarterly/slides/04-ferry.mdx:8 declares clicks: 1, but its line-trend series is not an array literal, so check cannot count its beats. Set build="focus" or "together" for a fixed count, or check with decks shot at click 1 that its last beat shows.\nAll decks check out.\n',
    stderr: "",
  });
});

it("counts a together build with an imported series as one beat, with no note", async () => {
  const result = await check({
    "04-ferry.mdx": slide(
      0,
      '<DataTemplate template="line-trend" build="together" series={ferry.series} />',
    ),
  });
  expect(result).toEqual({ code: 0, stdout: "All decks check out.\n", stderr: "" });
});

it("fails a focus build with an imported series whose emphasis beat is past the declared count", async () => {
  const result = await check({
    "04-ferry.mdx": slide(
      0,
      '<DataTemplate template="line-trend" build="focus" series={ferry.series} />',
    ),
  });
  expect(result).toEqual({
    code: 1,
    stdout: "",
    stderr:
      'q3: clicks: decks/quarterly/slides/04-ferry.mdx:8 declares clicks: 0, but its line-trend shows its last beat on click 1. Raise clicks to 1, or set build="together" to show it on arrival.\n',
  });
});

it.each([
  ["without note cues", "- Open", "Raise clicks to 2.", "- Open"],
  [
    "with note cues",
    "- Open\n\n[click]\n- Harbour",
    "Raise clicks to 2 and give the notes 2 [click] cues.",
    "- Open\n\n[click]\n- Harbour\n\n[click]\n- Ferry",
  ],
])("a slide %s passes check once it follows the reach advice", async (_, notes, advice, fixed) => {
  const body = (cues: string) =>
    `<Step at={2}>Then the ferry.</Step>\n\n<Notes>\n${cues}\n</Notes>`;
  const short = await check({ "04-ferry.mdx": slide(1, body(notes)) });
  expect(short).toEqual({
    code: 1,
    stdout: "",
    stderr: `q3: clicks: decks/quarterly/slides/04-ferry.mdx:8 declares clicks: 1, but its <Step> shows its last beat on click 2. ${advice}\n`,
  });
  const followed = await check({ "04-ferry.mdx": slide(2, body(fixed)) });
  expect(followed).toEqual({ code: 0, stdout: "All decks check out.\n", stderr: "" });
});
