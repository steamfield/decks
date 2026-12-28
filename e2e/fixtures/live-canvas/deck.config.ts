/** Use cuts so adjacent slides can share one canvas. */
import { defineDeck } from "@steamfield/decks/node";

export default defineDeck({ title: "Live canvas", transition: "cut" });
