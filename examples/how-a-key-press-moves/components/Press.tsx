import { duration, ease, Morph, Step, useTimeline, useTween } from "@steamfield/decks/motion";

function Key({ pose, depth = 0 }: { pose: string; depth?: number }) {
  return (
    <Morph name="arrow" className={`key ${pose}`}>
      <kbd style={{ transform: `translateY(${depth * 18}px)` }}>
        <svg viewBox="0 0 200 160" role="img" aria-label="Right arrow">
          <path
            d="M38 80H157M109 32L157 80L109 128"
            fill="none"
            stroke="currentColor"
            strokeWidth="15"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </svg>
      </kbd>
    </Morph>
  );
}

export function Address() {
  const p = useTween({ digit: 0, depth: 0 });
  useTimeline(
    (tl, beat) => {
      beat(0);
      for (const i of [1, 2]) {
        tl.to(p, { depth: 1, duration: duration.quick, ease: ease.land })
          .to(p, { digit: i, duration: duration.long, ease: ease.heavy }, "<")
          .to(p, { depth: 0, duration: duration.slow, ease: ease.soft }, `<${duration.quick}`);
        beat(i);
      }
    },
    [p],
  );
  return (
    <>
      <h1 className="press">The URL keeps your place.</h1>
      <div className="hash">
        #/3<span style={{ width: `${Math.min(1, p.digit * 2) * 8}ch` }}>?clicks=</span>
        <span style={{ width: `${Math.min(1, p.digit) * 1.1}ch` }}>
          <b style={{ transform: `translateY(${-p.digit * 1.3}em)` }}>
            0<br />1<br />2
          </b>
        </span>
      </div>
      <div className="legend">
        Slide 3
        <span style={{ clipPath: `inset(-20% ${100 - Math.min(1, p.digit) * 100}% -20% 0)` }}>
          Click within the slide
        </span>
      </div>
      <Key pose="address" depth={p.depth} />
    </>
  );
}

export function Opening() {
  const p = useTween({ depth: 0, open: 0 });
  useTimeline(
    (tl, beat) => {
      beat(0);
      tl.to(p, { depth: 1, duration: duration.quick, ease: ease.land })
        .to(p, { open: 1, duration: duration.long, ease: ease.heavy }, "<")
        .to(p, { depth: 0, duration: duration.slow, ease: ease.soft }, `<${duration.quick}`);
      beat(1);
    },
    [p],
  );
  return (
    <>
      <h1 className="press cover">
        How a key press
        <br />
        <span style={{ clipPath: `inset(-20% ${100 - p.open * 100}% -20% 0)` }}>
          becomes motion
        </span>
      </h1>
      <Key pose="start" depth={p.depth} />
    </>
  );
}

export function Dispatch() {
  const p = useTween({ s: 0 });
  useTimeline(
    (tl, beat) => {
      beat(0);
      for (const i of [1, 2]) {
        tl.to(p, { s: i, duration: duration.long, ease: ease.heavy });
        beat(i);
      }
    },
    [p],
  );
  const route = "M0 200 C280 200 280 40 560 40 S840 200 1120 200";
  return (
    <>
      <h1 className="press">Right asks for the next position.</h1>
      <Key pose="send" />
      <svg
        className="wire"
        width="1200"
        height="450"
        role="img"
        aria-label="The key sends next to the store"
      >
        <path d={route} fill="none" stroke="var(--od-border)" strokeWidth="12" />
        <path
          d={route}
          fill="none"
          stroke="var(--od-cyan)"
          strokeWidth="12"
          pathLength="2"
          strokeDasharray={`${p.s} 2`}
        />
        {["ArrowRight", "next()", "Store"].map((label, i) => (
          <g key={label} transform={`translate(${560 * i} ${i === 1 ? 40 : 200})`}>
            <circle
              r={16 + 16 * Math.max(0, 1 - Math.abs(p.s - i))}
              fill={p.s >= i ? "var(--od-cyan)" : "var(--od-text)"}
            />
            <text
              y="120"
              textAnchor={i === 0 ? "start" : i === 1 ? "middle" : "end"}
              fill="var(--od-text)"
            >
              {label}
            </text>
          </g>
        ))}
      </svg>
    </>
  );
}

export function Boundary() {
  return (
    <>
      <h1 className="press crossing">
        After the last click,
        <br />
        Right changes slides.
      </h1>
      <Key pose="cross" />
    </>
  );
}

export function Reveal() {
  return (
    <>
      <h1 className="press">A Step waits for its click.</h1>
      <Key pose="show" />
      <div className="steps">
        <div>
          at=&#123;1&#125;{" "}
          <Step enter="mask" at={1}>
            The first line appears.
          </Step>
        </div>
        <div>
          at=&#123;2&#125;{" "}
          <Step enter="mask" at={2}>
            The first line stays put.
          </Step>
        </div>
      </div>
    </>
  );
}

export function Labels() {
  const p = useTween({ x: 0 });
  useTimeline(
    (tl, beat) => {
      beat(0);
      tl.to(p, { x: 560, duration: duration.base, ease: ease.land });
      beat(1);
      tl.to(p, { x: 1120, duration: duration.long, ease: ease.heavy });
      beat(2);
    },
    [p],
  );
  return (
    <>
      <h1 className="press">Each beat stops the playhead.</h1>
      <Key pose="send" />
      <svg
        className="wire"
        width="1200"
        height="460"
        textAnchor="middle"
        role="img"
        aria-label="Two equal distances in 0.3 and 0.9 seconds"
      >
        <path d="M0 200H1120" stroke="var(--od-border)" strokeWidth="10" />
        <path d={`M0 200h${p.x}`} stroke="var(--od-cyan)" strokeWidth="10" />
        <path
          d={Array.from({ length: 41 }, (_, i) => `M${28 * i} 200v${i % 5 === 0 ? 48 : 22}`).join(
            " ",
          )}
          stroke="var(--od-text)"
          strokeWidth="4"
        />
        <path
          transform={`translate(${p.x} 200)`}
          d="M-32 -88H32V-28L0 4L-32 -28Z"
          fill="var(--od-cyan)"
        />
        {[0, 1, 2].map((i) => (
          <text key={i} x={560 * i} y="350" fill="var(--od-text)">
            beat({i})
          </text>
        ))}
        <text x="280" y="100" fill="var(--od-text)">
          0.3 s
        </text>
        <text x="840" y="100" fill="var(--od-text)">
          0.9 s
        </text>
      </svg>
    </>
  );
}

export function Quiet() {
  const p = useTween({ wave: 1, frames: 0 });
  useTimeline(
    (tl, beat) => {
      beat(0);
      tl.to(p, { wave: 0, duration: duration.slow, ease: ease.land }).to(p, {
        frames: 2,
        duration: duration.slow,
        ease: ease.draw,
      });
      beat(1);
    },
    [p],
  );
  return (
    <>
      <h1 className="press">Decks waits for two quiet frames.</h1>
      <Key pose="rest" />
      <svg
        className="signal"
        width="1200"
        height="460"
        role="img"
        aria-label="Motion subsides before settled resolves"
      >
        <polyline
          points={Array.from(
            { length: 801 },
            (_, i) =>
              `${i},${180 + 130 * p.wave * Math.sin((i * Math.PI) / 80) * Math.sin((i * Math.PI) / 800)}`,
          ).join(" ")}
          fill="none"
          stroke="var(--od-cyan)"
          strokeWidth="12"
        />
        {[0, 1].map((i) => (
          <g key={i} transform={`translate(${850 + 170 * i} 110)`}>
            <rect width="130" height="140" rx="16" fill="var(--od-border)" />
            <rect
              width={130 * Math.min(1, Math.max(0, p.frames - i))}
              height="140"
              rx="16"
              fill="var(--od-cyan)"
            />
            <text
              x="65"
              y="95"
              textAnchor="middle"
              fill={p.frames > i + 0.5 ? "var(--od-canvas)" : "var(--od-text)"}
            >
              {i + 1}
            </text>
          </g>
        ))}
        <text y="420" fill="var(--od-text)">
          await window.__deck.settled()
        </text>
      </svg>
    </>
  );
}
