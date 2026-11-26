/** The independent scales and least-squares fit for a scatter chart. */
import { type LinearScale, xScale, yScale } from "../geometry/scales";
import { invalid } from "./validate";

const TICK_COUNT = 5;

/** Places validated points inside round axis bounds and optionally clips a fitted line to the plot.
 * @throws {Error} When a fitted line is requested and all x values are equal.
 */
export function scatterLayout(points: readonly { x: number; y: number }[], trend: boolean) {
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  if (trend && minX === maxX)
    invalid("scatter", "trend", "have at least two distinct x values", minX);

  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const xAxis = xScale([minX, maxX], [0, 100]).nice(TICK_COUNT);
  const yAxis = yScale([minY, maxY], [100, 0]).nice(TICK_COUNT);
  const [xMin = minX, xMax = maxX] = xAxis.domain();
  const [yMin = minY, yMax = maxY] = yAxis.domain();
  const positions = points.map(({ x, y }) => ({ left: xAxis(x), top: yAxis(y) }));
  return {
    xMin,
    xMax,
    yMin,
    yMax,
    xDigits: axisDigits(xAxis),
    yDigits: axisDigits(yAxis),
    points: positions,
    trend: trend ? fitLine(positions) : null,
  };
}

function axisDigits(axis: LinearScale): number {
  // A wide axis may show whole numbers while its neighbour needs fractional ticks.
  const values = [...axis.domain(), ...axis.ticks(TICK_COUNT)];
  return Math.max(
    0,
    ...values.map((value) => {
      const [coefficient, exponent = "0"] = String(value).split("e");
      return (coefficient?.split(".")[1]?.length ?? 0) - Number(exponent);
    }),
  );
}

function fitLine(points: readonly { left: number; top: number }[]) {
  // Fitting in plot coordinates keeps the regression and the clipping on the same scale.
  const meanX = points.reduce((sum, { left }) => sum + left, 0) / points.length;
  const meanY = points.reduce((sum, { top }) => sum + top, 0) / points.length;
  let covariance = 0;
  let variance = 0;
  for (const { left, top } of points) {
    const dx = left - meanX;
    covariance += dx * (top - meanY);
    variance += dx * dx;
  }
  const slope = covariance / variance;
  const endpoint = (x: number) => {
    const y = meanY + (x - meanX) * slope;
    if (y >= 0 && y <= 100) return { x, y };
    const edge = y < 0 ? 0 : 100;
    return { x: meanX + (edge - meanY) / slope, y: edge };
  };
  const { x: x1, y: y1 } = endpoint(0);
  const { x: x2, y: y2 } = endpoint(100);
  return { x1, y1, x2, y2 };
}
