import styles from "./Boundary.module.css";
import { Keycap } from "./Keycap";
import { Reservations } from "./Reveal";
import reveal from "./Reveal.module.css";
import { Signal } from "./Signal";

export function Boundary() {
  return (
    <div className={`circuit filmstrip ${styles.strip}`}>
      <h1>After the last click, Right changes slides.</h1>
      <div className={styles.frame} />
      <div className={`traveller ${styles.key}`}>
        <Keycap />
      </div>
      <div className={styles.frame} style={{ left: 1020 }} aria-hidden="true">
        <div className={`circuit ${reveal.mini}`}>
          <Reservations />
        </div>
      </div>
      <Signal x={450} />
      <div className={styles.index}>
        Slide 4 <span>Slide 5</span>
      </div>
    </div>
  );
}
