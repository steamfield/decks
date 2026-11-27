import { defineDeck } from "@steamfield/decks/node";

// One data template per slide. Each slide is the live demo beside a code fence in
// docs/guide/data-templates.md (`demo="data-templates/<slide>"`); the site checks that the
// slide contains the fence's code. Played whole, the deck is the reel of every template.
export default defineDeck({
  title: "Data templates",
  author: "Steamfield",
  transition: "fade",
  credit: false,
});
