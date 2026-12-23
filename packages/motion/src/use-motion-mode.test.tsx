/** External engines follow changes to the runtime's live mode. */
import { screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { useMotionMode } from "./index";
import { setupMotion } from "./motion.test-support";

it("switches the mounted consumer between live and instant", async () => {
  await setupMotion(() => <output>{useMotionMode()}</output>);
  expect(screen.getByText("live")).toBeVisible();
  for (const mode of ["instant", "live"]) {
    document.documentElement.setAttribute("data-deck-motion", mode);
    expect(await screen.findByText(mode)).toBeVisible();
  }
});
