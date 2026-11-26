/** The amount of accent ink in each cell of a heat grid. */

/** Maps the observed value range linearly to tint percentages from 6 to 55. */
export function heatGridLayout(rows: readonly (readonly number[])[]): number[][] {
  const values = rows.flat();
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min;
  return rows.map((row) =>
    row.map((value) => {
      const position = range === 0 ? 0.5 : (value - min) / range;
      return 6 + (55 - 6) * position;
    }),
  );
}
