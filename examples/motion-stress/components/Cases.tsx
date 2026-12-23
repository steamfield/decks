import { useSlide } from "@steamfield/decks";
import { ChartSteps, scaleChartTheme, slideChartTheme, useFrameScale } from "@steamfield/decks/kit";
import {
  duration,
  ease,
  Morph,
  SplitText,
  Steps,
  stagger,
  useTimeline,
  useTween,
} from "@steamfield/decks/motion";
import { type ComponentProps, useRef } from "react";
import { levels } from "../data/levels";

function Rail({
  seconds = duration.slow,
  rebuild = false,
}: {
  seconds?: number;
  rebuild?: boolean;
}) {
  const { clicks } = useSlide();
  const end = rebuild && clicks === 2 ? 60 : 100;
  const p = useTween({ width: 10 });
  useTimeline(
    (tl, beat) => {
      beat(0);
      tl.fromTo(p, { width: 10 }, { width: 45, duration: seconds, ease: ease.heavy });
      beat(1);
      tl.fromTo(
        p,
        { width: 45 },
        { width: end, duration: seconds, immediateRender: false, ease: ease.heavy },
      );
      beat(2);
    },
    [p, end, seconds],
  );
  return (
    <div className="rail">
      <div role="img" aria-label="Fill" style={{ width: `${p.width}%` }} />
    </div>
  );
}
export function Pair() {
  return (
    <section>
      <h1>Two timelines share a click.</h1>
      <Rail seconds={duration.quick} />
      <Rail />
    </section>
  );
}
export function Rebuild() {
  return (
    <section>
      <h1>The second click rebuilds the timeline.</h1>
      <Rail rebuild />
      10% → 45% → 60%
    </section>
  );
}
export function Mixed() {
  const scale = useFrameScale();
  const specs: ComponentProps<typeof ChartSteps>["specs"] = levels.map((value) => ({
    mark: "bar",
    data: [
      { series: "Test", value },
      { series: "Reference", value: 60 },
    ],
    encoding: {
      x: { field: "value", type: "quantitative", scale: { domain: [0, 100] } },
      y: { field: "series", type: "nominal" },
    },
    theme: scaleChartTheme(slideChartTheme, scale),
    watermark: false,
  }));
  return (
    <section>
      <h1>Three animations share each click.</h1>
      <div style={{ height: 340 }}>
        <ChartSteps at={1} specs={specs} />
      </div>
      <Rail />
      <Steps from={1}>
        <div>Test rises above the reference.</div>
        <div>Test falls below it.</div>
      </Steps>
      <small>Synthetic data · Reference above, test below · Arbitrary units</small>
    </section>
  );
}
export function Long() {
  return (
    <section>
      <h1>Each leg takes three seconds.</h1>
      <Rail seconds={5 * duration.slow} />
    </section>
  );
}
export function Zero() {
  const { clicks } = useSlide();
  return (
    <section>
      <h1>Each change takes zero seconds.</h1>
      <div className="rail">
        <div role="img" aria-label="Fill" style={{ width: `${[10, 45, 100][clicks]}%` }} />
      </div>
    </section>
  );
}
export function Nested() {
  const { clicks } = useSlide();
  return (
    <section>
      <h1>The dot crosses a moving frame.</h1>
      <div style={{ paddingLeft: clicks * 800 }}>
        <Morph name="box" className="frame">
          <div style={{ paddingLeft: clicks * 340 }}>
            <Morph name="dot" className="point">
              <span />
            </Morph>
          </div>
        </Morph>
      </div>
    </section>
  );
}
export function Wrap() {
  const ref = useRef<HTMLHeadingElement>(null);
  useTimeline((tl, beat) => {
    beat(0);
    if (!ref.current) return;
    const split = SplitText.create(ref.current, { type: "words", mask: "words", tag: "span" });
    tl.fromTo(
      split.words,
      { yPercent: 110 },
      { yPercent: 0, duration: duration.base, stagger, ease: ease.land },
    );
    beat(1);
    return () => split.revert();
  });
  return (
    <section>
      SplitText
      <h1 className="wrap" ref={ref}>
        Watch the masks as the words wrap across several lines.
      </h1>
    </section>
  );
}
