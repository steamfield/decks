/**
 * Drug overdose deaths in Los Angeles County, CDC provisional counts. Each row is the total for
 * the twelve months that end in its month (data-sources.md, slides 18 to 21).
 */
export const ROWS = [
  { month: "January", deaths: 2290 },
  { month: "February", deaths: 2252 },
  { month: "March", deaths: 2234 },
  { month: "April", deaths: 2207 },
  { month: "May", deaths: 2145 },
  { month: "June", deaths: 2111 },
  { month: "July", deaths: 2014 },
  { month: "August", deaths: 1899 },
  { month: "September", deaths: 1894 },
  { month: "October", deaths: 1898 },
  { month: "November", deaths: 1886 },
  { month: "December", deaths: 1829 },
] as const;

/** The wrong answer: every row added up. */
export const ADDED_UP = ROWS.reduce((sum, { deaths }) => sum + deaths, 0);
/** The right one: December's row covers January to December 2024. */
export const IN_2024 = ROWS[11].deaths;
/** What the product's own agent answered on a local test copy, December 23, 2026. */
export const ANSWERED = "About 24,700";
/** What another agent said of the same total about ten minutes earlier, before it reread the rows. */
export const DOUBTED = { quote: "looks about 12 times too high", minutesApart: "ten" } as const;

export const DESCRIPTION = {
  before: "Provisional count of drug overdose deaths",
  after:
    "Provisional drug overdose deaths in the 12 months ending in this row’s month (a rolling total; do not add months together)",
} as const;

export const count = (n: number) => n.toLocaleString("en-US");
