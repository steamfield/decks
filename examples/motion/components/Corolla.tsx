/** A radial cut-paper flower for the custom step pose. */
import type { CSSProperties } from "react";

const angles = Array.from({ length: 18 }, (_, i) => i * 20);

/** A single whorl, with a curled edge on each petal. */
export function Corolla() {
  return (
    <svg viewBox="-250 -250 500 500" aria-hidden="true">
      {angles.map((angle, i) => {
        const style: CSSProperties & { "--i": number } = { "--i": i };
        return (
          <g key={angle} transform={`rotate(${angle})`}>
            <path
              style={style}
              d="M0 0 Q-115 -171 -10 -236 Q58 -165 0 0"
              fill="currentColor"
              stroke="var(--gallery-canvas)"
              strokeWidth="3"
            />
          </g>
        );
      })}
      <circle r="52" fill="var(--gallery-canvas)" />
      <circle r="34" fill="var(--gallery-ink)" />
    </svg>
  );
}
