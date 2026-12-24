import { expect, it, onTestFinished } from "vitest";
import { fixture, skipBrowserTests } from "../../dev/server.test-support";
import { runDecks } from "../cli-run.test-support";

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
  return runDecks(dir, ["inspect", ".", ...flags]);
}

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

it("refuses a --slide past the last slide in decks shot's words", async () => {
  expect(await inspect(["--slide", "3", "--every-click"])).toEqual({
    code: 1,
    stdout: "",
    stderr: "decks inspect: Unknown slide 3. Use 1 through 2.\n",
  });
});
