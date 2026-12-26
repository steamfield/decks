import { defineDeck } from "@steamfield/decks/node";

// The slides behind the guide's option pickers (`option="<legend>: <label>"` fences in
// docs/guide/*.md): one slide per value of a prop, alike apart from that prop. A picker's slides
// have to share a deck, and guide-demos has no two-digit numbers left.
export default defineDeck({
  title: "Guide options",
  author: "Steamfield",
  transition: "fade",
  credit: false,
});
