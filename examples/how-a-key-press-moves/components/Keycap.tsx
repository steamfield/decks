import { useId } from "react";

export function Keycap({ depth = 0 }: { depth?: number }) {
  const id = useId();
  const paint = (part: string) => `url(#${id}-${part})`;
  return (
    <svg viewBox="0 0 1080 900" role="img" aria-label="Right arrow key">
      <defs>
        <linearGradient id={`${id}-side`} x2="0" y2="1">
          <stop stopColor="var(--steel)" />
          <stop offset=".7" stopColor="var(--od-canvas)" />
          <stop offset=".95" stopColor="var(--deep)" />
          <stop offset="1" stopColor="var(--arc)" />
        </linearGradient>
        <linearGradient id={`${id}-rim`} x2="0.8" y2="1">
          <stop stopColor="var(--od-text)" />
          <stop offset=".36" stopColor="var(--steel)" />
          <stop offset=".75" stopColor="var(--od-text-muted)" />
          <stop offset="1" stopColor="var(--ice)" />
        </linearGradient>
        <linearGradient id={`${id}-face`} x2=".24" y2="1">
          <stop stopColor="var(--steel)" />
          <stop offset=".62" stopColor="var(--od-canvas)" />
          <stop offset="1" stopColor="var(--deep)" />
        </linearGradient>
        <linearGradient id={`${id}-arrow`} x2="0" y2="1">
          <stop stopColor="var(--od-text-highlight)" />
          <stop offset="1" stopColor="var(--ice)" />
        </linearGradient>
      </defs>
      <rect
        x="25"
        y="603"
        width="1030"
        height="254"
        rx="104"
        fill="var(--od-canvas)"
        stroke="var(--steel)"
        strokeWidth="10"
      />
      <rect x="52" y="630" width="976" height="186" rx="88" fill="var(--arc)" />
      <g transform={`translate(0 ${depth * 93})`}>
        <path
          d="M49 473L161 155Q175 91 259 90H821Q905 91 919 155L1031 473L1049 656Q1053 747 950 747H130Q27 747 31 656Z"
          fill={paint("side")}
          stroke="var(--steel)"
          strokeWidth="4"
        />
        <path
          d="M49 473L161 155Q175 91 259 90H821Q905 91 919 155L1031 473Q1051 577 934 577H146Q29 577 49 473Z"
          fill={paint("face")}
          stroke={paint("rim")}
          strokeWidth="9"
        />
        <path d="M117 493Q530 562 963 493" fill="none" stroke="var(--edge)" strokeWidth="3" />
        <path
          d="M304 326H753M618 215L753 326L618 437"
          fill="none"
          stroke={paint("arrow")}
          strokeWidth="64"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}
