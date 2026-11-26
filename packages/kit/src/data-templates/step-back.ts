import type { gsap } from "@react-decks/motion";
import { theme } from "../theme/theme";

/** Dims competing marks and their text at the focus beat. */
export function addStepBack(
  tl: gsap.core.Timeline,
  { marks, texts }: { marks: (Element | null)[]; texts: (Element | null)[] },
  at: number,
  timing: Pick<gsap.TweenVars, "duration" | "ease">,
): void {
  const data = theme().data;
  // The build owns opacity until this beat. Rendering early could expose unrevealed marks.
  if (marks.length)
    tl.fromTo(
      marks,
      { opacity: 1 },
      { ...timing, opacity: Number(data["step-back"]), immediateRender: false },
      at,
    );
  if (texts.length)
    tl.fromTo(
      texts,
      { opacity: 1 },
      { ...timing, opacity: Number(data["text-step-back"]), immediateRender: false },
      at,
    );
}
