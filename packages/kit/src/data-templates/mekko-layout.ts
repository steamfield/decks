/** Column widths and stacked cell heights for a Mekko chart. */

/** Places valid columns and cells in a 0 to 100 plot and rounds the printed shares. */
export function mekkoLayout(columns: readonly (readonly number[])[]) {
  const totals = columns.map((values) => values.reduce((sum, value) => sum + value, 0));
  const grandTotal = totals.reduce((sum, total) => sum + total, 0);
  let preceding = 0;
  return Array.from(columns.entries(), ([index, values]) => {
    const total = totals[index] ?? 0;
    const left = (preceding / grandTotal) * 100;
    preceding += total;
    const width = (total / grandTotal) * 100;
    let below = 0;
    const cells = values.map((value) => {
      const bottom = (below / total) * 100;
      below += value;
      const height = (value / total) * 100;
      return { bottom, height, share: Math.round(height) };
    });
    return { left, width, total, cells };
  });
}
