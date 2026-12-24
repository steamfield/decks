import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import type { ThemeSwitchData } from "../../data/theme-switch";
import type { StageController } from "../../lib/stage/controller";
import { DeckStage } from "./DeckStage";
import "../../styles/theme-switch.css";

/**
 * One deck built in every theme, and the theme.json that picks between them. The builds stay on
 * the same step: the one on show plays each move, and the hidden ones are put where it goes, so a
 * change of theme shows at once and on the slide the reader was looking at.
 */
export function ThemeSwitch({
  builds,
  steps,
  slideTitles,
  children,
}: ThemeSwitchData & { children?: ReactNode }) {
  const name = useId();
  const [theme, setTheme] = useState(builds[0]?.theme);
  const [index, setIndex] = useState(0);
  // The controls are in the server's HTML, and only work once this has hydrated.
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const stages = useRef(new Map<string, StageController>());
  const at = steps[index];
  if (!at) throw new Error(`The theme switch has no step ${index}`);

  // A deck that never answers keeps its poster, so the reader is told and given the deck itself.
  const [silent, setSilent] = useState<string[]>([]);
  const follow = (key: string, moved: ReturnType<StageController["show"]>) => {
    moved.then(
      ({ cancelled }) => {
        if (!cancelled) setSilent((keys) => keys.filter((each) => each !== key));
      },
      (error: unknown) => {
        // A stage that has gone away rejects what was waiting on it.
        if (!stages.current.has(key)) return;
        console.error(`The ${key} deck did not answer.`, error);
        setSilent((keys) => [...keys.filter((each) => each !== key), key]);
      },
    );
  };

  const move = (next: number) => {
    const step = steps[next];
    if (!step) return;
    setIndex(next);
    for (const [key, stage] of stages.current)
      follow(
        key,
        key === theme
          ? stage.go(step.slide, step.beat, { direction: next > index ? "forward" : "backward" })
          : stage.show(step.slide, step.beat),
      );
  };

  return (
    <div className="theme-live">
      <div className="theme-live-stages">
        {builds.map((build) => (
          <div
            key={build.theme}
            className="theme-live-stage"
            data-theme-build={build.theme}
            data-selected={build.theme === theme}
            aria-hidden={build.theme !== theme}
          >
            <DeckStage
              src={build.src}
              poster={build.poster}
              label={`"${slideTitles[at.slide - 1] ?? `Slide ${at.slide}`}" in the ${build.theme} theme`}
              deferPoster
              sizes="(min-width: 1024px) 800px, 100vw"
              onController={(stage) => {
                if (!stage) stages.current.delete(build.theme);
                else {
                  stages.current.set(build.theme, stage);
                  follow(build.theme, stage.show(at.slide, at.beat));
                }
              }}
            />
          </div>
        ))}
        <div className="theme-live-moves">
          <button
            type="button"
            className="button-secondary"
            disabled={!hydrated || index === 0}
            onClick={() => move(index - 1)}
          >
            Back
          </button>
          <button
            type="button"
            className="button-secondary"
            disabled={!hydrated || index === steps.length - 1}
            onClick={() => move(index + 1)}
          >
            Next
          </button>
          <span className="theme-live-count" aria-live="polite">
            Slide {at.slide} of {steps.at(-1)?.slide}
          </span>
        </div>
        {builds
          .filter((build) => build.theme === theme && silent.includes(build.theme))
          .map((build) => (
            <p key={build.theme} role="alert">
              The deck did not load. <a href={build.src}>Open it on its own page</a>
            </p>
          ))}
      </div>
      <div className="theme-live-source">
        <fieldset className="theme-live-file">
          <legend>theme.json</legend>
          <span aria-hidden="true">{"{"}</span>
          <div className="theme-live-line">
            <span aria-hidden="true" className="theme-live-key">
              "extends":
            </span>
            <div className="theme-live-names">
              {builds.map((build) => (
                <label key={build.theme}>
                  <input
                    type="radio"
                    name={name}
                    className="sr-only"
                    disabled={!hydrated}
                    checked={build.theme === theme}
                    onChange={() => setTheme(build.theme)}
                  />
                  <span aria-hidden="true">"</span>
                  {build.theme}
                  <span aria-hidden="true">"</span>
                </label>
              ))}
            </div>
          </div>
          <span aria-hidden="true">{"}"}</span>
        </fieldset>
        {children}
      </div>
    </div>
  );
}
