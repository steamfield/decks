/** Observes painted slide content independently of the engine driving it. */
import type { Page } from "playwright-core";
import { DeckError } from "./errors";
import { playStep, type Step } from "./play-step";

/** A painted pose in viewport pixels. A negative time denotes the predecessor. */
export interface Pose {
  time: number;
  x: number;
  y: number;
  width: number;
  height: number;
  opacity: number;
  color: string;
  stroke: string;
  clip: string;
  text: string;
  shape: string;
  lines: number[][];
}

/** A sparse path, holding each pose until the next change. */
export interface MotionTrack {
  id: number;
  label: string;
  ancestors: number[];
  group: number;
  start: number;
  stop: number;
  path: Pose[];
}

/** The observed interval and moving marks, including unmeasurable surfaces separately. */
export interface StepTrace extends Step {
  span: number;
  tracks: MotionTrack[];
  surfaces: string[];
  transition: boolean;
  overlaps: { elements: string[]; start: number; stop: number }[];
}

// Only the browser has DOM types. Keep the recorder in the page and transfer changed poses once.
const sample = String.raw`(() => {
 const ids = new WeakMap();
 let serial = 0;
 function id(el) {
   if (!ids.has(el)) ids.set(el, ++serial);
   return ids.get(el);
 }
 const round = n => Math.round(n*100)/100;
 const surfaces = new Set();
 const tracks = new Map();
 const hits = new Map();
 const overlaps = [];
 function compare(poses,time) {
   const texts = [...poses.values()].filter(t=>t.pose.text && t.pose.opacity>=0.15);
   for (const [i,a] of texts.entries()) for (const b of texts.slice(i+1)) {
     if (a.pose.text===b.pose.text || a.group && a.group===b.group ||
         b.ancestors.includes(a.id) || a.ancestors.includes(b.id)) continue;
     if (!a.pose.lines.some(p=>b.pose.lines.some(q=>
       Math.min(p[2],q[2])-Math.max(p[0],q[0])>=8 &&
       Math.min(p[3],q[3])-Math.max(p[1],q[1])>=8))) continue;
     const key = [a.id,b.id].sort().join(",");
     let hit = hits.get(key);
     if (!hit || hit.frame!==frame-1) {
       hit = {frame,count:0,interval:{elements:[a.label,b.label],start:time,stop:time}};
       hits.set(key,hit);
     }
     hit.frame=frame;
     hit.interval.stop=time;
     if (++hit.count===3) overlaps.push(hit.interval);
   }
 }
 let frame = 0;
 function textLines(nodes, visible) {
   const lines = [];
   for (const node of nodes) {
     const range = document.createRange();
     range.selectNodeContents(node);
     for (const b of range.getClientRects()) lines.push([
       Math.max(b.left,visible[0]), Math.max(b.top,visible[1]),
       Math.min(b.right,visible[2]), Math.min(b.bottom,visible[3])]);
   }
   return lines;
 }
 function visit(el, opacity, ancestors, clip, visible, poses) {
   if (el.matches('[data-deck-layer],defs,title,desc,style,script')) return;
   const s = getComputedStyle(el);
   const r = el.getBoundingClientRect();
   if (s.display === "none" || s.clipPath === "inset(50%)" ||
     (s.clip.startsWith("rect(") && r.width <= 1) ||
     (r.width <= 1 && r.height <= 1 && s.overflow === "hidden")) return;
   opacity *= Number(s.opacity);
   if (!opacity) return;
   if (s.clipPath !== "none") clip += s.clipPath;
   // SVG reveals animate geometry inside defs while the computed URL stays fixed.
   const ref = s.clipPath.match(/^url\("#(.+)"\)$/);
   const mask = ref && document.getElementById(ref[1]);
   const key = id(el);
   const nodes = [...el.childNodes].filter(n => n.nodeType === 3 && n.data.trim());
   const text = nodes.map(n => n.data.trim()).join(" ");
   const svg = el instanceof SVGGraphicsElement;
   const paint = mask || text || el.matches("img,video,canvas,path,circle,line,rect,polygon,polyline,ellipse,image,use") ||
     s.backgroundColor !== "rgba(0, 0, 0, 0)" || s.backgroundImage !== "none" || parseFloat(s.borderTopWidth);
   if (ancestors.length && paint && s.visibility === "visible" && r.right >= visible[0] && r.bottom >= visible[1] &&
       r.left <= visible[2] && r.top <= visible[3]) {
     const label = el.localName + (el.classList.length ? "."+el.classList[0] : "") +
       (text ? " "+JSON.stringify(text.slice(0,48)) : "") + " #"+key;
     if (el.localName === "canvas") surfaces.add(label + ": drawn surface, motion not measured");
     const lines = textLines(nodes,visible);
     const split = el.closest('[aria-label] [aria-hidden="true"]')?.closest("[aria-label]");
     const pose = {x:round(r.x),y:round(r.y),width:round(r.width),height:round(r.height),
       opacity:round(opacity),text,clip:mask ? clip+mask.innerHTML : clip,lines,
       color:[s.backgroundColor,s.backgroundImage,text?s.color:"",svg?s.fill:""].join(" "),
       stroke:svg?[s.stroke,s.strokeWidth,s.strokeDasharray,s.strokeDashoffset].join(" "):s.borderColor,
       shape:el.getAttribute("d") || el.getAttribute("points") || el.currentSrc || ""};
     poses.set(key,{id:key,label,ancestors,group:split?id(split):0,pose});
   }
   const box = [...visible];
   if (s.overflowX !== "visible") { box[0]=Math.max(box[0],r.left); box[2]=Math.min(box[2],r.right); }
   if (s.overflowY !== "visible") { box[1]=Math.max(box[1],r.top); box[3]=Math.min(box[3],r.bottom); }
   for (const child of el.children) visit(child,opacity,[...ancestors,key],clip,box,poses);
 }
 function record(poses,time) {
   for (const [key,{pose,...meta}] of poses) {
     let track = tracks.get(key);
     if (!track) {
       track = {...meta,start:time,stop:time,path:[]};
       if (frame) track.path.push({...pose,opacity:0,time:previous});
       tracks.set(key,track);
     }
     const value = JSON.stringify(pose);
     if (track.value === value) continue;
     if (track.path.length === 1) track.start = time;
     track.stop = time;
     track.path.push({...pose,time});
     track.value = value;
   }
   for (const [key,track] of tracks) {
     if (poses.has(key) || !track.value) continue;
     if (track.path.length === 1) track.start = time;
     track.stop = time;
     track.path.push({...track.path.at(-1),opacity:0,time});
     track.value = null;
   }
 }
 let previous = -1;
 return {
   read(time) {
     const poses = new Map();
     const root = document.querySelector('#deck-frame [data-deck-active][data-deck-slide]');
     if (!root) return;
     visit(root,1,[],"",[0,0,innerWidth,innerHeight],poses);
     compare(poses,time); record(poses,time);
     previous = time;
     frame++;
   },
   finish() {
     return {tracks:[...tracks.values()].filter(t=>t.path.length>1).map(({value,...track})=>track),
       surfaces:[...surfaces],overlaps};
   }
 };
})()`;

type Sampling = {
  read(time: number): void;
  finish(): Pick<StepTrace, "tracks" | "surfaces" | "overlaps">;
};

/** Slide one has no key press. Advance its opening until the runtime confirms settle.
 * @throws {DeckError} If the opening does not settle.
 */
async function* opening(page: Page) {
  // Exclude Suspense module loading from the measured delay.
  await page.evaluate("window.__deck.preload(1)");
  for (let i = 0; await page.evaluate('window.__deck.busy().includes("slide load")'); i++) {
    if (i >= 600) throw new DeckError("Slide 1 did not load. Check its module and imports.");
    await page.clock.runFor(17);
  }
  const ready = await page.evaluateHandle<{ seek(t: number): boolean }>(`(() => {
    const starts = new Map();
    let done = false;
    window.__deck.settled().then(()=>done=true);
    return {seek(t) {
      for (const a of document.getAnimations()) {
        if (a.playState !== "running" || !Number.isFinite(a.effect?.getComputedTiming().endTime)) continue;
        a.pause();
        starts.set(a,t);
      }
      for (const [a,start] of starts) {
        if (t-start >= a.effect.getComputedTiming().endTime) {
          a.finish();
          starts.delete(a);
        } else a.currentTime = t-start;
      }
      return done && !starts.size && !window.__deck.busy().length;
    }};
  })()`);
  let time = 0;
  try {
    for (let tick = 0; time < 10000; tick++) {
      const next = Math.round((tick * 1000) / 60);
      if (next > time) await page.clock.runFor(next - time);
      time = next;
      const done = await ready.evaluate((state, t) => state.seek(t), time);
      yield { time, phase: "during", transition: false };
      if (done) return time;
    }
    throw new DeckError("Slide 1 did not settle in 10 s. Check its opening animations.");
  } finally {
    await ready.dispose();
  }
}

/** Samples each tick on a fresh clocked page. An equal start and end marks initial load.
 * @throws {DeckError} If navigation or settle fails.
 */
export async function traceStep(page: Page, step: Step): Promise<StepTrace> {
  const sampler = await page.evaluateHandle<Sampling>(sample);
  const initial = step.from.slide === step.to.slide && step.from.click === step.to.click;
  const moments = initial ? opening(page) : playStep(page, step);
  let transition = false;
  try {
    let moment = await moments.next();
    for (; !moment.done; moment = await moments.next()) {
      const { time, phase } = moment.value;
      transition ||= moment.value.transition;
      await sampler.evaluate((s, t) => s.read(t), phase === "before" ? -1 : time);
    }
    const result = await sampler.evaluate((s) => s.finish());
    const span = initial ? Math.max(0, ...result.tracks.map((t) => t.stop)) : moment.value;
    return { ...step, ...result, span, transition };
  } finally {
    await sampler.dispose();
  }
}
