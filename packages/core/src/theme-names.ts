/** The themes the kit ships, by the name a deck's `theme.json` gives in `extends`. */
export const THEME_NAMES = ["planes", "spot"] as const;
/** The name of a built-in theme. A deck that names none, or `"classic"`, has no theme. */
export type ThemeName = (typeof THEME_NAMES)[number];
