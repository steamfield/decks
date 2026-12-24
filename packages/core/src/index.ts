// Pure deck logic shared by the browser runtime and the Node tooling.
export { type CanvasFit, fitCanvas } from "./canvas";
export { clicksForSlide, type StepState, stepState } from "./clicks";
export {
  COMPOSITION_PARTS,
  COMPOSITIONS,
  type Composition,
  TEMPLATE_COMPOSITIONS,
} from "./composition";
export {
  DATA_TEMPLATE_BEATS,
  DATA_TEMPLATE_NAMES,
  type DataTemplateBeatName,
  type DataTemplateBeatRule,
} from "./data-template-beats";
export { type DeckLocation, type DeckView, formatHash, parseLocation } from "./location";
export { assertManifest, type CanvasSize, type DeckManifest, type SlideMeta } from "./manifest";
export { type MermaidSteps, STEPPED_MERMAID_KINDS, splitMermaidSteps } from "./mermaid-steps";
export {
  MOTION_TEMPLATE_BEATS,
  MOTION_TEMPLATE_NAMES,
  type MotionTemplateBeatName,
  type MotionTemplateBeatRule,
} from "./motion-template-beats";
export {
  clampNav,
  type NavAction,
  type NavDirection,
  type NavState,
  navDirection,
  navigate,
} from "./navigation";
export { type NoteSegment, noteClickCount, segmentNotes } from "./notes";
export {
  REMOTE_INTENT,
  REMOTE_POSITION,
  type RemoteClientMessage,
  type RemoteDeck,
  type RemoteIntent,
  type RemotePosition,
  type RemoteServerMessage,
  type RemoteSlide,
} from "./remote-protocol";
export {
  createMemoryHub,
  createSyncSession,
  type DeckSignal,
  type MemoryHub,
  type SyncMessage,
  type SyncSession,
  type SyncSessionOptions,
  type SyncStamp,
  type SyncState,
  syncChannelId,
  type Transport,
} from "./sync";
export {
  BUILD_TEMPLATES,
  buildBeats,
  TEMPLATE_BUILDS,
  type TemplateBuild,
} from "./template-build";
export {
  TERM_ATTACH,
  TERM_DATA,
  TERM_GONE,
  TERM_INPUT,
  TERM_POSITION,
  TERM_READY,
  TERM_STATE,
  type TermAttach,
  type TermData,
  type TermGone,
  type TermInput,
  type TermPaneSpec,
  type TermPosition,
  type TermReady,
  type TermState,
} from "./term-protocol";
export { THEME_NAMES, type ThemeName } from "./theme-names";
