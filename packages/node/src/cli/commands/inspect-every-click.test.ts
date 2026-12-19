import { expect, it, onTestFinished } from "vitest";
import { cli, fixture, skipBrowserTests } from "../../dev/server.test-support";

const browserTest = it.skipIf(skipBrowserTests);

// Overflow shows only before the last click: on arrival on slide 1, at click 1 of 2 on slide 2.
const intermediateOverflow = {
  "slides/01-first.mdx": [
    "---",
    "clicks: 1",
    "---",
    "",
    '<ArrivalOnly><h1 style={{position: "absolute", right: -20}}>Arrival headline</h1></ArrivalOnly>',
  ].join("\n"),
  "components/ArrivalOnly.tsx": [
    'import type { ReactNode } from "react";',
    'import { useSlide } from "@react-decks/runtime";',
    "export function ArrivalOnly({ children }: { children: ReactNode }) {",
    "  return useSlide().clicks === 0 ? children : null;",
    "}",
  ].join("\n"),
  "slides/02-reveal.mdx": [
    '<Step at={1} until={2}><h2 style={{position: "absolute", right: -30}}>Passing headline</h2></Step>',
    "<Step at={2}><p>Final point</p></Step>",
  ].join("\n\n"),
};

async function inspect(flags: string[]) {
  const { dir } = await fixture(onTestFinished, intermediateOverflow);
  const command = cli(dir, ["inspect", ".", ...flags]);
  const [code] = await command.exit;
  return { code, ...command.output() };
}

browserTest(
  "with --every-click, reports overflow on arrival and at an intermediate click, naming the click",
  async () => {
    expect(await inspect(["--every-click"])).toEqual({
      code: 1,
      stdout: [
        'slide 1 click 0 (01-first.mdx): outside by 20px right: h1 "Arrival headline"',
        'slide 2 click 1 (02-reveal.mdx): outside by 30px right: h2 "Passing headline"',
        "2 findings in 2 slides\n",
      ].join("\n"),
      stderr: "",
    });
  },
);

browserTest("without --every-click, checks only each slide's last click", async () => {
  expect(await inspect([])).toEqual({
    code: 0,
    stdout: "no layout findings in 2 slides\n",
    stderr: "",
  });
});

browserTest("with --slide and --every-click, inspects only that slide at every click", async () => {
  expect(await inspect(["--slide", "2", "--every-click"])).toEqual({
    code: 1,
    stdout: [
      'slide 2 click 1 (02-reveal.mdx): outside by 30px right: h2 "Passing headline"',
      "1 finding in 1 slide\n",
    ].join("\n"),
    stderr: "",
  });
});

browserTest("with --slide alone, inspects only that slide at its last click", async () => {
  expect(await inspect(["--slide", "1"])).toEqual({
    code: 0,
    stdout: "no layout findings in 1 slide\n",
    stderr: "",
  });
});

it("refuses a --slide past the last slide in decks shot's words", async () => {
  expect(await inspect(["--slide", "3", "--every-click"])).toEqual({
    code: 1,
    stdout: "",
    stderr: "decks inspect: Unknown slide 3. Use 1 through 2.\n",
  });
});
