/** Small slide pairs used by the gallery's browser tests. */
const stage = (crew: string) => `import { StoryStage, StoryCard } from "@steamfield/decks/kit";

<StoryStage card={<StoryCard lead="The ${crew} crew" />} />`;

function morph(name: string, target: boolean) {
  const position = target ? 900 : 100;
  const card = target
    ? '<div style={{position:"absolute",inset:0,background:"gray",zIndex:2}} />'
    : "";
  const mark = `<Morph name="${name}">${name}</Morph>`;
  const box = `position:"absolute",color:"white",top:200,left:${position},fontSize:${target ? 100 : 200},width:900`;
  if (name === "svg")
    return `${card}
<svg width="1600" height="800" viewBox="0 0 160 80" style={{position:"absolute",top:0,left:0}}>
  <Morph as="g" name="svg"><rect fill="white" aria-label="svg" x={${position / 10}} y="20" width="10" height="10" /></Morph>
</svg>`;
  return `${card}
<div style={{${box},overflow:"${name === "clipped" ? "hidden" : "visible"}"}}>${mark}</div>`;
}

/** The route, stages, dynamic pieces and pairs in navigation order. */
export const carrySlides = [
  "<h1>The route</h1>",
  stage("first"),
  stage("second"),
  `<h1>On duty</h1>
<ul><li>North</li><Step as="li" at={1}>Central</Step><li>South</li></ul>`,
  "<h1>Previous</h1>",
  `---
clicks: 1
---

<Arrival />`,
  `import { StoryStage } from "@steamfield/decks/kit";

<StoryStage enterAfterTransition overlay={<p className="od-enter-a">Arrived</p>} />`,
  ...["svg", "clipped", "wide"].flatMap((name) => [morph(name, false), morph(name, true)]),
  "<h1>Before chart</h1>",
  "<Sales />",
];

/** Real entrance builders, so GSAP reads the element's position during carry. */
export const carryComponents = `
import { useSlide } from "@steamfield/decks";
import { useStage, OpenChart } from "@steamfield/decks/kit";
import { useRef } from "react";

export function Arrival() {
  const { clicks } = useSlide();
  const fade = useRef(null);
  const move = useRef(null);
  useStage({
    copy: [{lead:"Crew"}], beats: (_, beat)=>beat(0),
    enter(tl) {
      tl.fromTo(fade.current, {opacity:0}, {opacity:1,duration:0.5}, 0);
      tl.to(move.current, {x:40,duration:0.5}, 0);
    },
  });
  return <>
    <h1>{clicks > 0 && "Update: "}Two crews</h1>
    <div ref={fade}>Fade</div>
    <div ref={move}>Shift</div>
    <div style={{opacity:clicks ? 0.3 : 1, translate:"-50% -50%",clipPath:"inset(1px)"}}>Click</div>
  </>;
}

export function Sales() {
  const spec = {width:600,height:400,mark:"bar",data:[{name:"Pier",value:20}],
    encoding:{x:{field:"name",type:"nominal"}, y:{field:"value",type:"quantitative"}}};
  return <>
    <section aria-label="Sales"><OpenChart spec={spec}/></section>
    <section aria-label="Static"><OpenChart spec={{...spec,animation:false}}/></section>
  </>;
}
`;
