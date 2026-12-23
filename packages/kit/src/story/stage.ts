/** Story copy and visit state paired with the shared stage entrance. */
import type { gsap } from "@react-decks/motion";
import { useStageEntrance } from "./entrance";
import { useScriptedDemo } from "./scripted-demo";

/**
 * Select the current card and play the stage's entrance and click beats.
 * @throws When copy is empty or the timeline has invalid beats.
 */
export function useStage<C extends { lead: string; body?: string }>({
  copy,
  enter,
  beats,
}: {
  copy: readonly C[];
  enter?: (tl: gsap.core.Timeline) => void;
  beats: (tl: gsap.core.Timeline, beat: (n: number) => void) => void;
}) {
  const demo = useScriptedDemo();
  const { clicks } = demo;
  useStageEntrance((tl) => enter?.(tl), { beats });
  const card = copy[Math.min(Math.max(clicks, 0), copy.length - 1)];
  if (!card) throw new Error("useStage needs at least one copy entry");
  return { ...demo, copy: card, beats: copy.length };
}
