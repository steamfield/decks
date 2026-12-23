/** An illustrated rail map and a deck-local camera for the same journey. */
import { duration, ease, useTimeline } from "@steamfield/decks/motion";
import { useRef } from "react";

const ink = "var(--gallery-ink)";
const muted = "var(--gallery-muted)";
const water = "var(--gallery-canvas)";
const land = "var(--gallery-panel)";
const express = "var(--gallery-accent)";
const local = "var(--gallery-warm)";
const width = 1688;
const height = 780;
const stations: [string, number, number, string?][] = [
  ["Orchard", 120, 300],
  ["West End", 310, 300, "west"],
  ["Museum", 490, 300],
  ["Clifton", 660, 470],
  ["Central", 860, 470],
  ["Foundry", 1050, 470],
  ["Docklands", 1240, 280, "docks"],
  ["East Pier", 1430, 280, "pier"],
  ["Hillcrest", 310, 115],
  ["Park Lane", 310, 530],
  ["Stadium", 470, 690],
  ["Southbank", 860, 690],
  ["Junction", 860, 145],
  ["Theatre", 1050, 145],
  ["Botanic", 1240, 145],
  ["Customs", 1240, 540],
  ["Shipyard", 1390, 690],
  ["Arcade", 660, 145],
  ["Northgate", 860, 40],
  ["Market", 1050, 690],
];

const streets = [
  ...Array.from({ length: 72 }, (_, i) => ({
    d: `M${i * 36 - 420} -400v1700`,
    major: i % 5 === 0,
  })),
  ...Array.from({ length: 42 }, (_, i) => ({
    d: `M-500 ${i * 46 - 540}h2800`,
    major: i % 4 === 0,
  })),
];

/** The three named interchanges are also targets for the built-in camera. */
export function RailMap() {
  return (
    <svg
      role="img"
      aria-label="Cross-city rail network"
      width={width}
      height={height}
      style={{ display: "block", overflow: "visible" }}
    >
      <rect x="-600" y="-500" width="3000" height="1900" fill={land} />
      <g transform="rotate(-16 800 380)">
        {streets.map(({ d, major }) => (
          <path key={d} d={d} fill="none" stroke={water} strokeWidth={major ? 5 : 2} />
        ))}
      </g>
      <path
        d="M-500 460 C150 70 400 980 810 610 S1200 620 1560 350 S1900 180 2300 450"
        stroke={water}
        strokeWidth="84"
        fill="none"
      />
      <g strokeLinecap="round" strokeLinejoin="round" strokeWidth="10" fill="none">
        <path stroke={muted} d="M-300 690H1390L1850 230M490 -250V300L860 670V1200M1050 470V-300" />
        <path
          stroke={local}
          d="M310 -210V530L470 690M860 -180V690M660 470V145H1240V540L1390 690H2120"
        />
        <path stroke={express} d="M-350 300H490L660 470H1050L1240 280H2110" />
      </g>
      {stations.map(([name, x, y, id]) => (
        <g key={name} transform={`translate(${x} ${y})`}>
          <circle
            className={id}
            r={id ? 16 : 10}
            fill={id ? express : ink}
            stroke={water}
            strokeWidth="5"
          />
          {id && <circle r="5" fill={water} />}
          <text
            y={id === "pier" || name === "Museum" ? 46 : -24}
            x={id === "pier" || name === "Museum" ? -10 : 11}
            textAnchor={id === "pier" || name === "Museum" ? "end" : "start"}
            fill={id ? express : ink}
            stroke={land}
            strokeWidth="7"
            paintOrder="stroke"
            fontSize={id ? 24 : 18}
          >
            {name}
          </text>
        </g>
      ))}
    </svg>
  );
}

/**
 * Replace Camera and its children with OwnCamera to play the same route with public primitives.
 * @throws When the map or a named station is missing.
 */
export function OwnCamera() {
  const layer = useRef<HTMLDivElement>(null);
  useTimeline((tl, beat) => {
    const map = layer.current;
    if (!map) throw new Error("Rail map is missing");
    const [west, docks, pier] = [".west", ".docks", ".pier"].map((selector) => {
      const dot = map.querySelector(selector);
      if (!dot) throw new Error(`Missing station ${selector}`);
      const rect = dot.getBoundingClientRect();
      const origin = map.getBoundingClientRect();
      const scale = width / origin.width;
      return {
        x: (rect.x + rect.width / 2 - origin.x) * scale,
        y: (rect.y + rect.height / 2 - origin.y) * scale,
      };
    });
    if (!west || !docks || !pier) throw new Error("Incomplete rail route");
    const stationZoom = 4;
    const overviewZoom = 1.6;
    const pose = { ...west, distance: 0 };
    const paint = () => {
      const zoom = stationZoom - (stationZoom - overviewZoom) * Math.sin(Math.PI * pose.distance);
      map.style.transform = `translate(${width / 2 - pose.x * zoom}px,${height / 2 - pose.y * zoom}px) scale(${zoom})`;
    };
    paint();
    tl.eventCallback("onUpdate", paint);
    beat(0);
    tl.to(pose, { ...docks, distance: 1, duration: 2 * duration.slow, ease: ease.heavy });
    beat(1);
    tl.to(pose, { ...pier, duration: duration.long, ease: ease.heavy });
    beat(2);
    return () => {
      map.style.transform = "";
    };
  });
  return (
    <div style={{ overflow: "clip", width, height }}>
      <div ref={layer} style={{ transformOrigin: "0 0" }}>
        <RailMap />
      </div>
    </div>
  );
}
