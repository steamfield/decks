/**
 * Returns `actual` with every number that is within `within` of its counterpart in `expected`
 * replaced by it, so `expect(near(actual, expected)).toEqual(expected)` allows that much.
 * The default is one pixel, for anything measured from layout. Pass less for a scale or a ratio.
 */
export function near<T>(actual: T, expected: unknown, within = 1): T {
  const number = /-?\d+(?:\.\d+)?(?:e-?\d+)?/g;
  const wanted = JSON.stringify(expected ?? null).match(number) ?? [];
  let next = 0;
  return JSON.parse(
    JSON.stringify(actual).replace(number, (found) => {
      const want = wanted[next++];
      return want && Math.abs(Number(found) - Number(want)) <= within ? want : found;
    }),
  );
}
