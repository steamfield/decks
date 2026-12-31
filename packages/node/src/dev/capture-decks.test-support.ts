import type { layoutFindings } from "./layout-findings";

// The play view mounts the slides either side of the current one, so every case sits between
// blank slides and never shares the page with another case's components.
const blank = '<div className="field" />';
const oneClick = (body: string) => `---\nclicks: 1\n---\n${body}`;

/** A component that runs authored Web Animations on its slide's first click. */
function scene(name: string, onClick: string, setup = "", background = "black") {
  return `import { useRef, useLayoutEffect } from "react";
import { gsap } from "@react-decks/motion";
import { useSlide, registerSettleProbe } from "@react-decks/runtime";
export function ${name}() {
  const { clicks } = useSlide();
  const ref = useRef(null);
  const saved = useRef(null);
  useLayoutEffect(() => { const ink = ref.current; ${setup} }, []);
  useLayoutEffect(() => {
    if (!clicks) return;
    const ink = ref.current;
    const reveal = (duration, id) => ink.animate([{opacity: 0}, {opacity: 1}], {duration, id, fill: "forwards"});
    ${onClick}
  }, [clicks]);
  return <div className="field" style={{background: clicks ? "${background}" : "black"}}><div ref={ref} className="ink" style={{opacity: 0}} /></div>;
}`;
}

/** A one-click case whose slide shows a `scene` component named after it. */
const sceneCase = (name: string, ...rest: [string, string?, string?]) => ({
  slides: [oneClick(`<${name} />`)],
  component: scene(name, ...rest),
});

/** Each case's slides in order, and the component file they use, named after the case. */
function entrance(name: string, transition: string) {
  return {
    slides: [`---\ntransition: ${transition}\n---\n${blank}`, `<${name} />`],
    component: `import { useRef } from "react";
import { useStageEntrance } from "@react-decks/kit";
import { useSlide } from "@react-decks/runtime";
export function ${name}() {
  const ink = useRef(null);
  const { isActive } = useSlide();
  useStageEntrance(tl => tl.fromTo(ink.current, {opacity:0}, {opacity:1, duration:0.6}));
  return <div className="field"><div ref={ink} className="ink" />{isActive && <img alt="" src="/slow.svg" />}</div>;
}`,
  };
}

const cases = {
  push: entrance("PushEntrance", "push"),
  cut: entrance("CutEntrance", "cut"),
  "css-step": {
    slides: [oneClick('<div className="field"><Step at={1}><div className="ink" /></Step></div>')],
  },
  "gsap-beat": {
    slides: [oneClick('<div className="field"><Beat /></div>')],
    component: `import { useRef } from "react";
import { useTimeline } from "@react-decks/motion";
export function Beat() {
  const ink = useRef(null);
  useTimeline((tl, beat) => { beat(0); tl.fromTo(ink.current, { opacity: 0 }, { opacity: 1, duration: 0.6, ease: "none" }); beat(1); });
  return <div className="ink" ref={ink} />;
}`,
  },
  "no-motion": {
    slides: [oneClick("<Panel />")],
    component: `import {useSlide} from "@react-decks/runtime";
export function Panel() {return <div className={useSlide().clicks ? "ink" : "field"} />}`,
  },
  "focused-cut": {
    slides: [
      '---\ntransition: cut\n---\n<div className="field"><input autoFocus aria-label="Answer" /></div>',
      '<div className="ink" />',
    ],
  },
  "second-frame": sceneCase(
    "SecondFrame",
    "requestAnimationFrame(() => requestAnimationFrame(() => reveal(300)));",
  ),
  "late-birth": sceneCase(
    "LateBirth",
    `const remove = registerSettleProbe(() => true);
    setTimeout(() => { reveal(300); remove(); }, 70);`,
  ),
  "released-tween": sceneCase(
    "ReleasedTween",
    "reveal(300).finished.then(() => gsap.to(ink, {x: 100, duration: 0.6}));",
  ),
  "paused-diagram": sceneCase(
    "PausedDiagram",
    "saved.current.play();",
    `
      saved.current = ink.animate([{opacity: 0}, {opacity: 1}], {duration: 600, fill: "forwards"});
      saved.current.pause();
      saved.current.currentTime = 120;`,
  ),
  "brief-fade": sceneCase(
    "BriefFade",
    'ink.style.transition = "opacity 10ms linear"; ink.style.opacity = 1;',
  ),
  "retargeted-fade": sceneCase(
    "RetargetedFade",
    `ink.style.transition = "opacity 100ms linear";
    const value = { opacity: 0 };
    gsap.to(value, { opacity: 1, duration: 0.6, onUpdate: () => { ink.style.opacity = value.opacity; } });`,
  ),
  "stopped-loop": sceneCase(
    "StoppedLoop",
    "saved.current.cancel();",
    "saved.current = ink.animate([{opacity: 1}, {opacity: 1}], {duration: 400, iterations: Infinity});",
  ),
  "cancelled-fade": sceneCase(
    "CancelledFade",
    "const fade = reveal(600); setTimeout(() => fade.cancel(), 200);",
  ),
  "slowed-fade": sceneCase(
    "SlowedFade",
    "const fade = reveal(400); setTimeout(() => { fade.playbackRate = 0.5; }, 200);",
  ),
  "reversed-fade": {
    slides: [oneClick("<ReversedFade />")],
    component: `import { useLayoutEffect, useRef } from "react";
import { useSlide } from "@react-decks/runtime";
export function ReversedFade() {
  const { clicks } = useSlide();
  const ink = useRef(null);
  const fade = useRef(null);
  useLayoutEffect(() => {
    if (clicks) fade.current = ink.current.animate([{opacity: 0}, {opacity: 1}], {duration: 300, fill: "both"});
    else fade.current?.reverse();
  }, [clicks]);
  return <div className="field"><div ref={ink} className="ink" style={{opacity: 0}} /></div>;
}`,
  },
  "grey-reveal": sceneCase("GreyReveal", "reveal(300);", "", "rgb(75, 75, 75)"),
} satisfies Record<string, { slides: string[]; component?: string }>;

export type CaseName = keyof typeof cases;

/** The deck's files: an opening blank, then each case's slides followed by a blank. */
export function filmDeck() {
  const files: Record<string, string> = {
    "slides/01-first.mdx": blank,
    "styles/index.css":
      ".field { position: absolute; inset: 0; background: black } .ink { position: absolute; inset: 0; background: white }",
  };
  let no = 1;
  for (const [name, entry] of Object.entries(cases)) {
    for (const [index, source] of [...entry.slides, blank].entries()) {
      const label = index === entry.slides.length ? "blank" : `${name}-${index + 1}`;
      files[`slides/${String(++no).padStart(2, "0")}-${label}.mdx`] = source;
    }
    if ("component" in entry) files[`components/${name}.tsx`] = entry.component;
  }
  return files;
}

/** The slide number a case starts on, counted the way `filmDeck` lays them out. */
export function slideOf(name: CaseName) {
  let no = 2;
  for (const [key, { slides }] of Object.entries(cases)) {
    if (key === name) return no;
    no += slides.length + 1;
  }
  throw new Error(`No film case named ${name}`);
}

interface Case {
  name: string;
  source: string;
  findings: Awaited<ReturnType<typeof layoutFindings>>;
}

type Finding = Exclude<Case["findings"][number], { kind: "image" }>;
const outside = (pixels: number, side: Finding["side"], selector: string, excerpt: string) =>
  ({ kind: "outside", pixels, side, selector, excerpt }) satisfies Finding;
const clipped = (pixels: number, side: Finding["side"], selector: string, excerpt: string) =>
  ({ kind: "clipped", pixels, side, selector, excerpt }) satisfies Finding;

const badData = `data:image/png;base64,${"A".repeat(80)}`;
const layout: Case[] = [
  {
    name: "checks visible decoration and shortens data URLs, ignoring offscreen and cropped images",
    source: [
      '<div aria-hidden="true"><img src="/decoration.svg" alt="" width="50" height="50" /></div>',
      `<img src="${badData}" alt="Inline" />`,
      '<img aria-hidden="true" src="/away.svg" alt="" style={{position:"absolute", left:2100}} />',
      '<div style={{overflow:"clip", width:80, height:80}}><img src="/cropped.svg" alt="Cropped" style={{marginLeft:100}} /></div>',
    ].join("\n\n"),
    findings: [
      { kind: "image", src: "/decoration.svg" },
      { kind: "image", src: `${badData.slice(0, 59)}…` },
    ],
  },
  {
    name: "reports a headline that runs past the canvas edge with its overflow in px and side",
    source:
      '<h1 className="headline highlight" style={{position: "absolute", margin: 0, left: 1898, top: -9, width: 60, whiteSpace: "nowrap"}}>A headline reaches beyond the right edge of the slide.</h1>',
    findings: [outside(38, "right", "h1.headline", "A headline reaches beyond the right edg…")],
  },
  {
    name: "reports a box with overflow hidden that clips its text",
    source: [
      '<p className="card" style={{overflow: "hidden", height: 38, lineHeight: "30px"}}>First line<br />Second line</p>',
      '<p className="narrow" style={{overflowX: "hidden", width: 38}}><span style={{display: "inline-block", width: 60}}>Wide text</span></p>',
      '<p style={{overflow: "visible", height: 38, lineHeight: "30px"}}>Free line<br />Another free line</p>',
      '<p style={{overflowX: "clip", overflowY: "visible", height: 38, lineHeight: "30px"}}>Free line<br />Another free line</p>',
      '<div style={{overflow: "hidden", height: 38}}><div style={{height: 60}} /></div>',
    ].join("\n\n"),
    findings: [
      clipped(22, "bottom", "p.card", "First line Second line"),
      clipped(22, "right", "p.narrow", "Wide text"),
    ],
  },
  {
    name: "treats overflow clip as a deliberate crop and still reports hidden",
    source: [
      '<p style={{overflow: "clip", height: 38, lineHeight: "30px"}}>Masked line<br />Cropped line</p>',
      '<p className="card" style={{overflow: "hidden", height: 38, lineHeight: "30px"}}>First line<br />Second line</p>',
    ].join("\n\n"),
    findings: [clipped(22, "bottom", "p.card", "First line Second line")],
  },
  {
    name: "measures what a clipping ancestor leaves visible, not the content it crops",
    source: [
      '<div style={{overflow: "clip", width: 400, height: 200}}><div style={{width: 3000, marginLeft: -900}}>Cropped tour</div></div>',
      '<div className="loose" style={{width: 400, height: 200}}><div style={{width: 3000, marginLeft: -900}}>Loose tour</div></div>',
    ].join("\n\n"),
    findings: [outside(900, "left", "div", "Loose tour")],
  },
  {
    // The deck's above and credit layers (files below) sit past the right edge too.
    name: "reports nothing for a slide whose content fits, ignoring the above and credit layers",
    source: [
      "# Fits inside",
      '<p style={{overflow: "hidden", height: 60}}>Also inside</p>',
      '<span style={{position: "absolute", right: -1}}>One pixel of tolerance</span>',
    ].join("\n\n"),
    findings: [],
  },
  {
    name: "skips hidden, transparent and zero-size elements",
    source: [
      '<div style={{position: "absolute", left: 1940, visibility: "hidden"}}>Hidden text</div>',
      '<div style={{opacity: 0, height: 30}}><p style={{position: "absolute", left: 1940}}>Transparent text</p></div>',
      '<div style={{position: "absolute", left: 1940, width: 0, height: 30}} />',
    ].join("\n\n"),
    findings: [],
  },
  {
    name: "reports a nested overflow once, at the outermost element",
    source:
      '<div className="outer" style={{position: "absolute", right: -20, width: 100}}><p style={{position: "relative", left: 30}}>Nested text</p></div>',
    findings: [outside(20, "right", "div.outer", "Nested text")],
  },
  {
    name: "reports independent clipping inside an element outside the canvas",
    source:
      '<div className="outer" style={{position: "absolute", right: -20, width: 100}}><p style={{position: "relative", left: 30, overflow: "hidden", height: 20, lineHeight: "20px"}}>First line<br />Second line</p></div>',
    findings: [
      outside(20, "right", "div.outer", "First line Second line"),
      clipped(20, "bottom", "p", "First line Second line"),
    ],
  },
  {
    name: "reports text clipped by a box collapsed to zero height",
    source: '<p style={{overflow: "hidden", height: 0, lineHeight: "20px"}}>Collapsed copy</p>',
    findings: [clipped(20, "bottom", "p", "Collapsed copy")],
  },
  {
    name: "skips visually hidden subtrees and still reports visible overflow in small layouts",
    source: [
      '<p style={{position: "absolute", overflow: "hidden", width: 1, height: 1, lineHeight: "20px"}}>One-pixel screen-reader copy</p>',
      '<div style={{position: "absolute", overflow: "hidden", width: 1, height: 1}}><p style={{position: "absolute", left: 1940}}>Child of a one-pixel box</p></div>',
      '<div style={{position: "absolute", width: 40, height: 40, clip: "rect(0px, 0px, 0px, 0px)"}}><p style={{position: "absolute", left: 1940}}>Zero rect child</p></div>',
      '<div style={{position: "absolute", width: 40, height: 40, clip: "rect(5px, 15px, 5px, 1px)"}}><p style={{position: "absolute", left: 1940}}>Empty rect child</p></div>',
      '<div style={{position: "absolute", width: 40, height: 40, clip: "rect(auto, 0px, auto, 0px)"}}><p style={{position: "absolute", left: 1940}}>Empty rect with auto edges</p></div>',
      '<div style={{position: "absolute", width: 40, height: 40, clipPath: "inset(50%)"}}><p style={{position: "absolute", left: 1940}}>Inset child</p></div>',
      '<div style={{display: "contents"}}><p style={{overflow: "hidden", height: 2, lineHeight: "20px"}}>Short label</p></div>',
      '<div style={{height: 0}}><p style={{position: "absolute", right: -27}}>Visible child of a zero-height wrapper</p></div>',
      '<div style={{width: 1, height: 1}}><p style={{position: "absolute", right: -23}}>Visible child of a one-pixel box</p></div>',
    ].join("\n\n"),
    findings: [
      clipped(18, "bottom", "p", "Short label"),
      outside(27, "right", "p", "Visible child of a zero-height wrapper"),
      outside(23, "right", "p", "Visible child of a one-pixel box"),
    ],
  },
  {
    name: "reports horizontal clipping on the left for right-to-left text",
    source:
      '<p dir="rtl" style={{marginLeft: 100, overflow: "hidden", width: 38}}><span style={{display: "inline-block", width: 60}}>טקסט רחב</span></p>',
    findings: [clipped(22, "left", "p", "טקסט רחב")],
  },
  {
    name: "measures the SVG box and an HTML overlay without measuring SVG descendants",
    source: [
      '<svg width="100" height="100" viewBox="0 0 100 100"><rect x="2100" y="0" width="20" height="20" /></svg>',
      '<svg width="100" height="100" style={{position: "absolute", right: -16, top: 120}}><rect x="5" y="5" width="20" height="20" /></svg>',
      '<h2 style={{position: "absolute", right: -24, top: 0}}>HTML overlay</h2>',
    ].join("\n\n"),
    findings: [outside(16, "right", "svg", ""), outside(24, "right", "h2", "HTML overlay")],
  },
  {
    name: "skips aria-hidden decoration and still reports aria-hidden elements with text",
    source: [
      '<div aria-hidden="true" style={{position: "absolute", right: -30, width: 100, height: 40}}><span style={{display: "block", position: "relative", left: 80, height: 20}} /></div>',
      '<div aria-hidden="true" style={{position: "absolute", right: -24, width: 120}}><span>Visual label</span></div>',
      '<div style={{position: "absolute", right: -18, width: 100, height: 40}} />',
    ].join("\n\n"),
    findings: [outside(24, "right", "div", "Visual label"), outside(18, "right", "div", "")],
  },
  {
    name: "reports when the slide root clips text",
    source:
      '<p style={{position: "absolute", bottom: 0, margin: 0, height: 30, lineHeight: "30px"}}>First line<br />Second line</p>',
    findings: [clipped(30, "bottom", "div", "First line Second line")],
  },
];

/** Expected findings indexed by the one-based slide number in the shared layout deck. */
export const slides = layout.map((row, index) => ({ ...row, slide: index + 1 }));
// Only the final slide clips at the root. Keep overflowing layers off that slide so
// they cannot contribute to its scroll width or text excerpt.
const root = `[data-deck-slide="${slides.length}"]`;
/** Sources for the deck built once before layout measurements. */
export const layoutDeck = {
  ...Object.fromEntries(
    slides.map(({ slide, source }) => [
      slide === 1 ? "slides/01-first.mdx" : `slides/${String(slide).padStart(2, "0")}-case.mdx`,
      source,
    ]),
  ),
  "styles/index.css": `${root} { overflow: hidden; } ${root} [data-deck-layer] { display: none; }`,
  "layers/above.tsx":
    'export default function Above() { return <p style={{position: "absolute", right: -30}}>Overlay</p>; }',
  "layers/credit.tsx":
    'export default function Credit() { return <p style={{position: "absolute", right: -30}}>Credit</p>; }',
};
