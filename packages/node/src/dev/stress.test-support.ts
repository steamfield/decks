/** Stresses a slide of the shared scene deck. */
import { inject } from "vitest";
import { type SceneName, sceneClicks, slideWith } from "./scene-decks.test-support";
import { type StressLine, stressSlide } from "./stress";

export async function stressScene(
  name: SceneName,
  click: number,
  until?: string,
): Promise<StressLine[]> {
  const lines: StressLine[] = [];
  const run = stressSlide(inject("captureDecks").scenes, slideWith(name), click, sceneClicks);
  for await (const line of run) {
    lines.push(line);
    if (line.condition === until) break;
  }
  return lines;
}
