import { describe, expect, it } from "vitest";
import { partState, shownBlock } from "./reveal";

describe("shownBlock", () => {
  it("shows block k from click at + k - 1 and stops at the last block", () => {
    expect([0, 1, 2, 3, 4].map((click) => shownBlock(click, 1, 3))).toEqual([0, 1, 2, 2, 2]);
  });

  it("keeps block 0 alone until click at", () => {
    expect([0, 1, 2, 3, 4].map((click) => shownBlock(click, 3, 3))).toEqual([0, 0, 0, 1, 2]);
  });

  it.each([0, -1, 1.5, Number.NaN])("rejects at = %s", (at) => {
    expect(() => shownBlock(0, at, 2)).toThrow(
      `Mermaid at must be a whole number from 1, got ${at}`,
    );
  });
});

describe("partState", () => {
  it("steps nothing back while only block 0 shows", () => {
    expect([0, 1].map((block) => partState(block, 0))).toEqual(["shown", "hidden"]);
  });

  it("makes the newest block current, earlier ones stepped back and later ones hidden", () => {
    expect([0, 1, 2, 3].map((block) => partState(block, 2))).toEqual([
      "earlier",
      "earlier",
      "current",
      "hidden",
    ]);
  });
});
