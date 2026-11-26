import { expect, it } from "vitest";
import { shownLabels } from "./axis-labels";

it.each([
  [2, [0, 1]],
  [8, [0, 1, 2, 3, 4, 5, 6, 7]],
  [9, [0, 2, 4, 6, 8]],
  [12, [0, 2, 4, 6, 8, 11]],
  [24, [0, 4, 8, 12, 16, 20, 23]],
])("prints %s labels as indexes %j", (count, indexes) => {
  expect(shownLabels(count)).toEqual(indexes);
});
