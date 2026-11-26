import { installTheme, resolveTheme } from "@steamfield/decks/kit";
import deckTheme from "./theme.tmp.json";

installTheme(resolveTheme(deckTheme));
