import { defineDeck } from "@steamfield/decks/node";

// The browser-test fixture for built-in math, Mermaid diagrams, video and the presenter's
// countdown, blank screen and laser pointer. Each feature owns its own slides.
export default defineDeck({
  title: "Parity fixture",
  transition: "cut",
  credit: false,
  math: true,
});
