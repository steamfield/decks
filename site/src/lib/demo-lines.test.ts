// @vitest-environment node
import { createHighlighter } from "shiki";
import { describe, expect, it } from "vitest";
import { demoMeta } from "./demo-figure";
import { checkSteps, parseLines } from "./demo-lines";

describe("parseLines", () => {
  it("reads one entry per step, with ranges, lists and empty steps", () => {
    expect(parseLines('demo="d/step" lines="|1-3|4,6-7"')).toEqual([[], [1, 2, 3], [4, 6, 7]]);
  });

  it("ignores a fence without the attribute", () => {
    expect(parseLines("{3-6} at=1 lines=10")).toBeNull();
    expect(parseLines(undefined)).toBeNull();
  });

  it.each(["|a", "|3-1", "|0", "|1-", "|1,,2"])('rejects lines="%s", quoting it', (value) => {
    expect(() => parseLines(`lines="${value}"`)).toThrow(`lines="${value}"`);
  });
});

it("rejects a step count that is not the recording's", () => {
  expect(() => checkSteps([[], [1]], 3, 'demo="d/step"')).toThrow(
    'demo="d/step": lines has 2 entries, and the demo has 3 steps',
  );
});

describe("a rendered fence", () => {
  const render = async (lines: string) => {
    const shiki = await createHighlighter({ themes: ["github-dark"], langs: ["ts"] });
    return shiki.codeToHtml("a();\nb();\nc();", {
      lang: "ts",
      theme: "github-dark",
      meta: { __raw: `demo="guide-demos/step" lines="${lines}"` },
      transformers: [demoMeta],
    });
  };

  it("carries the steps that run each line", async () => {
    const template = (await render("|1-2|2")).match(/<span class="line"[^>]*>/g);
    expect(template).toEqual([
      '<span class="line" data-steps="1">',
      '<span class="line" data-steps="1 2">',
      '<span class="line">',
    ]);
  });

  it("rejects a line past the end of the block, quoting the fence", async () => {
    await expect(render("|4")).rejects.toThrow(
      'demo="guide-demos/step" lines="|4": line 4 is past the end of a block of 3 lines',
    );
  });
});
