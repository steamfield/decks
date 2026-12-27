import { expect, it } from "vitest";
import { COUNTED, MAP, SHRANK } from "./counties";

it("has the counts that slides 18 to 20 give", () => {
  expect(COUNTED).toBe(3104);
  expect(SHRANK.current).toHaveLength(38);
  expect(SHRANK.real).toHaveLength(579);
});

it("lights every county that shrank in current dollars again once inflation is out", () => {
  expect(SHRANK.real).toEqual(expect.arrayContaining(SHRANK.current));
});

it("keeps every county's opening clear of its neighbours", () => {
  const touching = MAP.flatMap(([x, y, side], k) =>
    MAP.slice(k + 1).filter(
      ([x2, y2, side2]) => x < x2 + side2 && x2 < x + side && y < y2 + side2 && y2 < y + side,
    ),
  );
  expect(touching).toEqual([]);
});
