import { type Encoding, isEncodingChannel } from "@opendata-ai/openchart-core";
import type { ChartSpec, LayerSpec } from "@opendata-ai/openchart-react";
import { duration, shouldTweenStep, stepIndex } from "@react-decks/motion";
import { useSlide } from "@react-decks/runtime";
import { type ReactNode, useState } from "react";
import { OpenChart } from "./open-chart";

function marks(
  spec: ChartSpec | LayerSpec,
  inherited?: Encoding,
): { type: string; encoding: Encoding }[] {
  const encoding = { ...inherited, ...spec.encoding };
  if ("layer" in spec) return spec.layer.flatMap((layer) => marks(layer, encoding));
  return [{ type: typeof spec.mark === "string" ? spec.mark : spec.mark.type, encoding }];
}

function validate(specs: readonly (ChartSpec | LayerSpec)[]) {
  let previous: ReturnType<typeof marks> = [];
  for (const [index, spec] of specs.entries()) {
    const current = marks(spec);
    if (index > 0) {
      const differ = (what: string, before: unknown, after: unknown) => {
        throw new Error(
          `ChartSteps specs[${index - 1}] and specs[${index}] differ in ${what} (${before} vs ${after}); a step can only morph data`,
        );
      };
      for (const [layer, next] of current.entries()) {
        const prev = previous[layer];
        if (!prev) continue;
        if (prev.type !== next.type) differ("mark type", prev.type, next.type);
        for (const channel of ["x", "y", "color", "key"] as const) {
          const a = prev.encoding[channel];
          const b = next.encoding[channel];
          for (const property of ["field", "type"] as const) {
            const before = isEncodingChannel(a) ? a[property] : undefined;
            const after = isEncodingChannel(b) ? b[property] : undefined;
            if (before !== after) differ(`${channel} encoding ${property}`, before, after);
          }
        }
      }
    }
    previous = current;
  }
}

/** Caps how long a chart's update and exit take at `duration.base`. */
function quick(animation: ChartSpec["animation"]): ChartSpec["animation"] {
  if (animation === false) return false;
  const config = typeof animation === "string" ? { preset: animation } : animation;
  const phases = typeof config === "object" ? config : {};
  const { update = true, exit } = phases;
  const cap = ({ spring: _, ...phase }: Exclude<typeof update, boolean>) => ({
    ...phase,
    duration: Math.min(phase.duration ?? Infinity, duration.base * 1000),
  });
  return {
    ...phases,
    update: update && cap(update === true ? {} : update),
    exit: typeof exit === "object" ? cap(exit) : exit,
  };
}

/** Going back is at most `duration.base`, as for every built-in. */
function quickly(spec: ChartSpec | LayerSpec): ChartSpec | LayerSpec {
  if (document.documentElement.dataset.deckMotionStyle === "classic") return spec;
  const animation = quick(spec.animation);
  if ("layer" in spec || !spec.overrides) return { ...spec, animation };
  const overrides = { ...spec.overrides };
  for (const size of ["compact", "medium", "full"] as const) {
    const own = overrides[size]?.animation;
    if (own !== undefined) overrides[size] = { ...overrides[size], animation: quick(own) };
  }
  return { ...spec, animation, overrides };
}

export function ChartSteps({
  specs,
  at,
}: {
  specs: readonly (ChartSpec | LayerSpec)[];
  at: number;
}): ReactNode {
  const { clicks, isActive, renderContext } = useSlide();
  if (!(at >= 1)) throw new Error(`ChartSteps at must be at least 1, got ${at}`);
  const index = stepIndex(clicks, at, specs.length);
  const [last, setLast] = useState<{
    clicks: number;
    isActive: boolean;
    index: number;
    step?: number | false;
    back?: boolean;
  }>({ clicks, isActive, index });
  const spec = specs[index];
  if (!spec) throw new Error("ChartSteps specs must contain at least one spec, got []");
  validate(specs);
  if (last.clicks !== clicks || last.isActive !== isActive || last.index !== index) {
    let { step, back } = last;
    if (isActive !== last.isActive) step = undefined;
    else if (!shouldTweenStep(last.clicks, clicks, isActive, renderContext)) step = false;
    else if (index !== last.index) {
      step = index;
      back = index < last.index;
    }
    setLast({ clicks, isActive, index, step, back });
  }
  return <OpenChart spec={last.back ? quickly(spec) : spec} step={last.step} />;
}
