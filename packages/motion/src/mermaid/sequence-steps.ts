/**
 * Reads a sequence diagram's `%% step` blocks into the block each participant, message, note,
 * activation and frame belongs to, indexed the way Mermaid 12 numbers them in its SVG.
 */

/** The step block of each sequence-diagram part. */
export interface SequenceSteps {
  /** Participant id to the first block whose lines mention it. */
  readonly participants: ReadonlyMap<string, number>;
  /**
   * Block by Mermaid's statement index (the `n` of `data-id="i<n>"`). A frame's closing `end`
   * carries the block where the frame opened, since Mermaid draws the frame under that index.
   */
  readonly statements: readonly number[];
  /** Block of each activation, in the order the activations close (Mermaid's drawing order). */
  readonly activations: readonly number[];
}

const PARTICIPANT = /^(?:create\s+)?(?:participant|actor)\s+(.+?)(?:\s+as\s+.*)?$/;
const DESTROY = /^destroy\s+(.+)$/;
const ACTIVATION = /^(activate|deactivate)\s+(.+)$/;
const NOTE = /^note\s+(?:left of|right of|over)\s+([^:]+):/i;
const FRAME_OPEN = /^(?:loop|alt|opt|par|par_over|critical|break|rect)\b/;
const FRAME_DIVIDER = /^(?:else|and|option)\b/;
const AUTONUMBER = /^autonumber\b/;
const MESSAGE = /^(.+?)\s*(<<-{1,2}>>|-{1,2}(?:>>|>|x|\)))\s*([+-]?)\s*([^:]+?)\s*:/;

interface Reader {
  readonly participants: Map<string, number>;
  readonly statements: number[];
  readonly activations: number[];
  /** Open activations per participant: the block each one started in. */
  readonly open: Map<string, number[]>;
  /** Open frames and boxes: a frame's block, or `box`, whose `end` adds no statement. */
  readonly frames: (number | "box")[];
}

/**
 * Maps each participant, statement and activation of a sequence diagram to the step block
 * that reveals it. Lines it does not recognise add nothing, so their parts show from click 0.
 */
export function sequenceSteps(blocks: readonly string[]): SequenceSteps {
  const reader: Reader = {
    participants: new Map(),
    statements: [],
    activations: [],
    open: new Map(),
    frames: [],
  };
  for (const [block, text] of blocks.entries())
    for (const line of text.split(/\r?\n/)) readLine(reader, line.trim(), block);
  return reader;
}

function readLine(reader: Reader, line: string, block: number): void {
  if (line === "" || line.startsWith("%%")) return;
  const participant = PARTICIPANT.exec(line) ?? DESTROY.exec(line);
  const activation = ACTIVATION.exec(line);
  const note = NOTE.exec(line);
  const message = MESSAGE.exec(line);
  if (participant?.[1]) mention(reader, [participant[1]], block);
  else if (activation?.[1] && activation[2]) {
    mention(reader, [activation[2]], block);
    if (activation[1] === "activate") activate(reader, activation[2], block);
    else deactivate(reader, activation[2], block);
  } else if (note?.[1]) {
    mention(reader, note[1].split(","), block);
    reader.statements.push(block);
  } else if (line === "box" || line.startsWith("box ")) reader.frames.push("box");
  else if (FRAME_OPEN.test(line)) {
    reader.frames.push(block);
    reader.statements.push(block);
  } else if (FRAME_DIVIDER.test(line) || AUTONUMBER.test(line)) reader.statements.push(block);
  else if (line === "end") closeFrame(reader, block);
  else if (message?.[1] && message[4])
    readMessage(reader, message[1], message[4], message[3], block);
}

function readMessage(
  reader: Reader,
  from: string,
  to: string,
  sign: string | undefined,
  block: number,
) {
  mention(reader, [from, to], block);
  reader.statements.push(block);
  // `A->>+B` activates B and `A->>-B` deactivates A, each as a statement after the message.
  if (sign === "+") activate(reader, to, block);
  if (sign === "-") deactivate(reader, from, block);
}

function mention(reader: Reader, names: readonly string[], block: number): void {
  for (const name of names.map((name) => name.trim()))
    if (name !== "" && !reader.participants.has(name)) reader.participants.set(name, block);
}

function activate(reader: Reader, name: string, block: number): void {
  reader.statements.push(block);
  reader.open.set(name, [...(reader.open.get(name) ?? []), block]);
}

function deactivate(reader: Reader, name: string, block: number): void {
  reader.statements.push(block);
  const started = reader.open.get(name) ?? [];
  const start = started.pop();
  if (start !== undefined) reader.activations.push(start);
}

function closeFrame(reader: Reader, block: number): void {
  const opened = reader.frames.pop();
  if (opened === "box") return;
  reader.statements.push(opened ?? block);
}
