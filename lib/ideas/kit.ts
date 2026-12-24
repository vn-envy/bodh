/** Small moves every lesson uses. */
import { BAR, HIGH, ON_TRAY, type Block, type Label, type Scene } from "../blocks.ts";
import { t } from "../text.ts";

export const scene = (...blocks: readonly (Block | readonly Block[])[]): Scene => ({ blocks: blocks.flat() });

export const labelled = ({ blocks }: Scene, ...labels: readonly Label[]): Scene => ({ blocks, labels });

/** A place to cut: a thin upright marker, `at` units from the left end of a bar lying on a tray. */
export const blade = (at: number, tap: string, z = 0): Block => ({ id: `cut-${z}-${at}`, at: [-BAR / 2 + at, ON_TRAY + HIGH + 0.45, z], size: [0.34, 0.9, 3.5], tone: "mark", tap });

export const raised = (block: Block, by = 1.1): Block => ({ ...block, at: [block.at[0], block.at[1] + by, block.at[2]] });

export const tagged = (blocks: readonly Block[], tag: string | undefined) => blocks.map((block) => ({ ...block, tag }));

/** Options that read the same in both languages: letters, numbers, fractions. */
export const same = (id: string) => ({ id, label: t(id, id) });
