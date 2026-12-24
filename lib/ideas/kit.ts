/** Small moves every lesson uses. */
import { BAR, HIGH, ON_TRAY, bar, rowZ, tray, type Block, type Label, type Scene } from "../blocks.ts";
import { random } from "../random.ts";
import { t } from "../text.ts";

export const scene = (...blocks: readonly (Block | readonly Block[])[]): Scene => ({ blocks: blocks.flat() });

export const labelled = ({ blocks }: Scene, ...labels: readonly Label[]): Scene => ({ blocks, labels });

/** A place to cut: a thin upright marker, `at` units from the left end of a bar lying on a tray. */
export const blade = (at: number, tap: string, z = 0): Block => ({ id: `cut-${z}-${at}`, at: [-BAR / 2 + at, ON_TRAY + HIGH + 0.45, z], size: [0.34, 0.9, 3.5], tone: "mark", tap });

export const raised = (block: Block, by = 1.1): Block => ({ ...block, at: [block.at[0], block.at[1] + by, block.at[2]] });

export const tagged = (blocks: readonly Block[], tag: string | undefined) => blocks.map((block) => ({ ...block, tag }));

/** Options that read the same in both languages: letters, numbers, fractions. */
export const same = (id: string) => ({ id, label: t(id, id) });

/** Cards to choose an answer from, side by side in front of the blocks. The name is also the tap. */
export const cards = (names: readonly string[], z = 5): Block[] => names.map((name, index) => ({
  id: `card-${name}`, at: [(index - (names.length - 1) / 2) * 4, 0.2, z], size: [3.2, 0.4, 3], tone: "pick", tag: name, tap: name,
}));

export const ids = (name: string, count: number) => Array.from({ length: count }, (_, index) => `${name}${index}`);

/** One piece of 1/`parts`, `slot` places from the left end of a bar. */
export const piece = (id: string, parts: number, slot: number, z = 0, y = ON_TRAY): Block =>
  ({ ...bar({ id, parts, take: 1, left: -BAR / 2 + (BAR / parts) * slot, y, z, named: parts <= 12 })[0], id });

/** Pieces of 1/`parts` laid end to end, filling one tray after another. The first tray is row `first` of `rows`. */
export const track = (names: readonly string[], parts: number, first = 0, rows = Math.max(1, Math.ceil(names.length / parts))): Block[] => [
  ...Array.from({ length: Math.max(1, Math.ceil(names.length / parts)) }, (_, index) => tray(`t${first + index}`, rowZ(first + index, rows))),
  ...names.map((id, index) => piece(id, parts, index % parts, rowZ(first + Math.floor(index / parts), rows))),
];

/** Picks numbers for a question, taking the sizes of part in turn so that a run of questions is not all eighths. */
export function inTurn<T>(seed: number, items: readonly T[], sizeOf: (item: T) => number): T {
  const sizes = [...new Set(items.map(sizeOf))];
  const size = sizes[((seed % 5) + Math.floor(seed / 5)) % sizes.length];
  return random(seed).pick(items.filter((item) => sizeOf(item) === size));
}
