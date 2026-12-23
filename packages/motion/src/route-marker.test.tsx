/** Author errors are reported through the slide fallback. */
import { expect, it } from "vitest";
import { RouteMarker } from "./index";
import { setupMotion } from "./motion.test-support";

it.each([[-0.1], [1.1], [NaN], [Infinity]])("rejects an unreachable stop %s", async (value) => {
  const { errors } = await setupMotion(
    () => (
      <svg role="img" aria-label="Route">
        <RouteMarker d="M0 0H100" at={1} stops={[0, value]} />
      </svg>
    ),
    { error: true },
  );
  expect(errors).toContainEqual(
    new Error(`RouteMarker stops[1] must be between 0 and 1, got ${value}`),
  );
});

it("requires an initial stop", async () => {
  const { errors } = await setupMotion(
    () => (
      <svg role="img" aria-label="Route">
        <RouteMarker d="M0 0H100" at={1} stops={[]} />
      </svg>
    ),
    { error: true },
  );
  expect(errors).toContainEqual(
    new Error("RouteMarker stops must contain at least one stop, got []"),
  );
});
