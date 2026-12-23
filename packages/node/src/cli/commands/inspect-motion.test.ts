/** Motion inspection through the published command syntax. */
import { expect, it, onTestFinished } from "vitest";
import { cli, fixture, skipBrowserTests } from "../../dev/server.test-support";

async function inspect(...flags: string[]) {
  const { dir } = await fixture(onTestFinished, {
    "slides/01-first.mdx": "---\nclicks: 1\ntransition: cut\n---\n# Unchanged",
    "styles/index.css":
      "@keyframes appear {from {opacity:0} to {opacity:1}} h1 {animation: appear 350ms both}",
    "slides/02-next.mdx": "<canvas />",
  });
  const command = cli(dir, ["inspect", ".", ...flags]);
  const [code] = await command.exit;
  return { code, ...command.output() };
}
it.skipIf(skipBrowserTests)(
  "reports the opening, forward, Back and slide arrival in one JSON document",
  { timeout: 90000 },
  async () => {
    const result = await inspect("--motion", "--json");
    expect(result.stderr).toBe("");
    expect(result.code).toBe(1);
    expect(JSON.parse(result.stdout)).toMatchObject([
      { to: { slide: 1, click: 0 }, tracks: [{ label: expect.stringContaining("Unchanged") }] },
      { to: { slide: 1, click: 1 }, findings: [{ kind: "still" }] },
      { from: { slide: 1, click: 1 }, to: { slide: 1, click: 0 }, findings: [{ kind: "still" }] },
      { from: { slide: 1, click: 1 }, to: { slide: 2, click: 0 } },
    ]);
  },
);
it.skipIf(skipBrowserTests)(
  "marks drawn surfaces on a selected arrival",
  { timeout: 90000 },
  async () => {
    const result = await inspect("--motion", "--slide", "2");
    expect(result.code, result.stderr).toBe(0);
    expect(result.stdout).toContain("slide 2 arrival");
    expect(result.stdout).not.toContain("slide 1");
    expect(result.stdout).toContain("drawn surface, motion not measured");
  },
);
it.each([
  [["--motion", "--every-click"], "without --every-click"],
  [["--json"], "with --motion"],
  [["--motion", "--slide", "3"], "Unknown slide 3"],
] as const)("rejects %j before opening a page", async (flags, message) => {
  const result = await inspect(...flags);
  expect(result.code).toBe(1);
  expect(result.stderr).toContain(message);
});
