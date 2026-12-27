/**
 * US county economies in 2024 beside 2019, and what two runs of one benchmark question said about
 * them (data-sources.md, slides 18 to 21).
 */

import type { Spot } from "../scene/scene";
import csv from "./counties.csv?raw";

/** Each county with a figure in both years, from left to right on the map. */
const COUNTIES = csv
  .trim()
  .split("\n")
  .slice(1)
  .map((line) => {
    const [, x, y, side, shrank] = line.split(",");
    return { spot: [Number(x), Number(y), Number(side)] as const, shrank };
  });

export const COUNTED = COUNTIES.length;
/** Where each county is on the map, in page pixels from its corner. */
export const MAP: readonly Spot[] = COUNTIES.map(({ spot }) => spot);

const which = (shrank: readonly (string | undefined)[]) =>
  COUNTIES.flatMap((county, k) => (shrank.includes(county.shrank) ? [k] : []));
/** The counties, by index, whose economy was smaller in 2024, measured each way. */
export const SHRANK = {
  /** In current dollars. Every one of these also shrank after inflation. */
  current: which(["both"]),
  real: which(["both", "real"]),
} as const;

/** The benchmark's question, as asked. The second sentence, which says how to count, is left out. */
export const QUESTION =
  "How many US counties had a smaller inflation-adjusted economy in 2024 than in 2019?";
/** Part of the wrong answer, about the table our description had mislabeled. */
export const BELIEVED = "values already in chained/real dollars";

/** What the dataset's description said about the table, until September 26, 2026 and since. */
export const DESCRIPTION = {
  before: "CAGDP2 covers real GDP by industry",
  after:
    "CAGDP2 covers current-dollar (nominal) GDP by industry and CAGDP9 covers real GDP (chained 2017 dollars)",
} as const;

export const count = (n: number) => n.toLocaleString("en-US");
