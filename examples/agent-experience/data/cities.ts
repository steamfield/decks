/**
 * Sales tax the Texas Comptroller paid to six cities, January to November 2026, in millions of
 * dollars (data-sources.md, slide 8). In the order an unsorted chart draws them.
 */
export const CITIES = [
  { name: "Austin", millions: 354.0 },
  { name: "Dallas", millions: 432.5 },
  { name: "Fort Worth", millions: 250.1 },
  { name: "Houston", millions: 879.0 },
  { name: "Round Rock", millions: 203.9 },
  { name: "San Antonio", millions: 435.8 },
] as const;

/** Vega-Lite's shorthand for "largest first". */
export const SORT = '"sort": "-y"';
