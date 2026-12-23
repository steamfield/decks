/** Handoff between a rejected jump and the target's lazy error boundary. */
import type { SlideLoader } from "../source";

/** The shared loader clears its cache on failure. Reuse that rejection for the first render. */
export const failedImports = new WeakMap<object, ReturnType<SlideLoader>>();
