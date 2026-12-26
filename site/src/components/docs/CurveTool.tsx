import { useEffect, useId, useRef, useState } from "react";
import { spring } from "../../../../packages/motion/src/spring";
import { duration, ease, gsap } from "../../../../packages/motion/src/tokens";

/** The ease tokens in the guide's table, each at the duration the guide pairs it with. */
const TOKENS = {
  soft: "slow",
  land: "slow",
  heavy: "long",
  enter: "slow",
  exit: "slow",
  settle: "slow",
  draw: "slow",
} as const satisfies Partial<Record<keyof typeof ease, keyof typeof duration>>;
type Token = keyof typeof TOKENS;
const TOKEN_NAMES = Object.keys(TOKENS) as Token[];

/** The plot, in its own units: time across, and room for a spring to pass its mark by half. */
const PLOT = { width: 320, height: 200, top: 1.6, bottom: -0.1, samples: 120 };
const SPRING = {
  bounce: { min: 0, max: 0.95, step: 0.05 },
  duration: { min: 0.1, max: 2, step: 0.1 },
};
const MOTION = "(prefers-reduced-motion: no-preference)";

type Curve = { ease: string; seconds: number; code: string };

const tokenCurve = (token: Token): Curve => ({
  ease: ease[token],
  seconds: duration[TOKENS[token]],
  code: `gsap.to(card, { x: 400, ease: ease.${token}, duration: duration.${TOKENS[token]} });`,
});

function springCurve(options: { bounce: number; duration: number }): Curve {
  const made = spring(options);
  return {
    ease: made.ease,
    seconds: made.duration,
    code: `const move = spring({ bounce: ${options.bounce}, duration: ${options.duration} });`,
  };
}

const plotY = (value: number) => ((PLOT.top - value) / (PLOT.top - PLOT.bottom)) * PLOT.height;

/** The curve as gsap runs it, as an SVG path. */
function plotPath(name: string) {
  const at = gsap.parseEase(name);
  return Array.from({ length: PLOT.samples + 1 }, (_, index) => {
    const t = index / PLOT.samples;
    return `${index ? "L" : "M"}${(t * PLOT.width).toFixed(1)} ${plotY(at(t)).toFixed(1)}`;
  }).join("");
}

/**
 * The deck's motion curves, drawn and run: pick a token, or shape a spring, and a plate moves on
 * it. The curves are the package's own, so the picture is what a deck plays.
 */
export function CurveTool() {
  const name = useId();
  const [picked, setPicked] = useState<Token | "spring">("soft");
  const [shape, setShape] = useState({ bounce: 0.5, duration: 0.8 });
  const [copied, setCopied] = useState("");
  const plate = useRef<HTMLDivElement>(null);
  const curve = picked === "spring" ? springCurve(shape) : tokenCurve(picked);

  const run = (next: Curve) => {
    setCopied("");
    gsap.fromTo(
      plate.current,
      { left: "0%" },
      { left: "100%", ease: next.ease, duration: next.seconds, overwrite: true },
    );
  };
  /** Picking shows the move, unless the reader asked for less motion; Play always does. */
  const show = (next: Curve) => {
    setCopied("");
    if (window.matchMedia(MOTION).matches) run(next);
  };
  useEffect(() => {
    const element = plate.current;
    return () => gsap.killTweensOf(element);
  }, []);

  const pickToken = (token: Token) => {
    setPicked(token);
    show(tokenCurve(token));
  };
  const pickSpring = (next = shape) => {
    setPicked("spring");
    setShape(next);
    show(springCurve(next));
  };
  const copy = () =>
    navigator.clipboard.writeText(curve.code).then(
      () => setCopied("Copied"),
      () => setCopied("Copy failed. Select the line instead."),
    );

  return (
    <div className="curve-tool">
      <fieldset className="demo-options">
        <legend>ease</legend>
        {TOKEN_NAMES.map((token) => (
          <label key={token}>
            <input
              type="radio"
              name={name}
              checked={picked === token}
              onChange={() => pickToken(token)}
            />
            <span>{token}</span>
          </label>
        ))}
        <label>
          <input
            type="radio"
            name={name}
            checked={picked === "spring"}
            onChange={() => pickSpring()}
          />
          <span>spring()</span>
        </label>
      </fieldset>
      <div className="curve-tool-body">
        <svg
          viewBox={`0 0 ${PLOT.width} ${PLOT.height}`}
          role="img"
          aria-label={`The ${picked} curve: progress over ${curve.seconds} seconds`}
        >
          <title>{`The ${picked} curve`}</title>
          <line x1="0" x2={PLOT.width} y1={plotY(1)} y2={plotY(1)} />
          <line x1="0" x2={PLOT.width} y1={plotY(0)} y2={plotY(0)} />
          <path d={plotPath(curve.ease)} />
        </svg>
        <div className="curve-tool-side">
          <div className="curve-tool-track" aria-hidden="true">
            <div className="curve-tool-plate" ref={plate} />
          </div>
          <button type="button" onClick={() => run(curve)}>
            Play
          </button>
          <p>Shape your own with spring()</p>
          {(["bounce", "duration"] as const).map((key) => (
            <label key={key} className="docs-tool-slider">
              <span>
                {key} <output>{shape[key]}</output>
              </span>
              <input
                type="range"
                {...SPRING[key]}
                value={shape[key]}
                onChange={(event) => pickSpring({ ...shape, [key]: Number(event.target.value) })}
              />
            </label>
          ))}
        </div>
      </div>
      <div className="curve-tool-code">
        <code>{curve.code}</code>
        <button type="button" onClick={copy}>
          Copy
        </button>
        <span role="status">{copied}</span>
      </div>
    </div>
  );
}
