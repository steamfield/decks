import { duration, ease, useTimeline, useTween } from "@steamfield/decks/motion";
import styles from "./Address.module.css";
import { Signal } from "./Signal";

export function Address() {
  const p = useTween({ x: 544, digit: 0 });
  useTimeline(
    (tl, beat) => {
      beat(0);
      tl.to(p, { x: 1745, duration: duration.long, ease: ease.heavy }).to(
        p,
        { digit: 1, duration: duration.slow, ease: ease.land },
        duration.slow,
      );
      beat(1);
      tl.to(p, { digit: 2, duration: duration.slow, ease: ease.draw });
      beat(2);
    },
    [p],
  );
  return (
    <div className={`circuit ${styles.address}`}>
      <h1>The URL remembers your click.</h1>
      <div className={`mono ${styles.hash}`}>
        #/3
        <span style={{ clipPath: `inset(-20% ${Math.max(-2, 100 - (p.x - 544) / 10.5)}% -20% 0)` }}>
          ?clicks=
        </span>
        <span className={styles.wheel}>
          <span style={{ transform: `translateY(${-p.digit * 100}%)` }}>
            <br />1<br />2
          </span>
        </span>
      </div>
      <div className={styles.caret} style={{ left: p.x }} />
      <Signal x={p.x} />
      <div className={styles.caption}>
        Slide 3
        <span style={{ clipPath: `inset(-20% ${100 - Math.min(1, p.digit) * 100}% -20% 0)` }}>
          Click within the slide
        </span>
      </div>
    </div>
  );
}
