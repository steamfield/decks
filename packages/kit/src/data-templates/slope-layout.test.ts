/** Percent positions and spacing for slope endpoints and their labels. */
import { expect, it } from "vitest";
import { slopeLayout } from "./slope-layout";

it("scales both sides over the observed range and keeps the input order", () => {
  expect(
    slopeLayout([
      { label: "Harbour", from: 50, to: 30 },
      { label: "River", from: 20, to: 60 },
      { label: "Lake", from: 40, to: 40 },
    ]),
  ).toEqual([
    { fromTop: 25, toTop: 75, fromLabelTop: 25, toLabelTop: 75 },
    { fromTop: 100, toTop: 0, fromLabelTop: 100, toLabelTop: 0 },
    { fromTop: 50, toTop: 50, fromLabelTop: 50, toLabelTop: 50 },
  ]);
});

it("centres equal values and still gives their labels separate positions", () => {
  const layout = slopeLayout([
    { label: "Harbour", from: 5, to: 5 },
    { label: "River", from: 5, to: 5 },
  ]);
  expect(layout.map(({ fromTop, toTop }) => [fromTop, toTop])).toEqual([
    [50, 50],
    [50, 50],
  ]);
  expect(layout.map(({ fromLabelTop, toLabelTop }) => [fromLabelTop, toLabelTop])).toEqual([
    [50, 50],
    [62, 62],
  ]);
});

it("fits seven rows with crowded ends without moving their line endpoints", () => {
  const layout = slopeLayout(
    [1, 80, 0.5, 50, 0, 100, 20].map((to, i) => ({ label: `Row ${i}`, from: 100 - to, to })),
  );
  expect(layout.map(({ toTop }) => toTop)).toEqual([99, 20, 99.5, 50, 100, 0, 80]);
  expect(layout.map(({ toLabelTop }) => toLabelTop)).toEqual([76, 20, 88, 50, 100, 0, 64]);
  expect(layout.map(({ fromLabelTop }) => fromLabelTop)).toEqual([24, 80, 12, 50, 0, 100, 36]);
});
