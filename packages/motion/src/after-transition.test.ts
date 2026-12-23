/** Arrival callbacks share the runtime transition signal. */
import { expect, it, onTestFinished } from "vitest";
import { afterTransition } from "./index";

it("waits for transition removal and drops cancelled arrivals", async () => {
  const html = document.documentElement;
  html.setAttribute("data-deck-transition", "fade");
  onTestFinished(() => html.removeAttribute("data-deck-transition"));
  const arrivals: string[] = [];
  afterTransition(() => arrivals.push("left"))();
  afterTransition(() => arrivals.push("active"));
  expect(arrivals).toEqual([]);
  html.removeAttribute("data-deck-transition");
  await Promise.resolve();
  expect(arrivals).toEqual(["active"]);
});
