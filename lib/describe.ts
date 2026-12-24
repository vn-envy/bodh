import { BAR, type Block, type Scene } from "./blocks.ts";
import { t, type Text } from "./text.ts";

const some = (count: number, one: Text, many: Text): Text => (count === 1 ? t(`1 ${one.hi}`, `1 ${one.en}`) : t(`${count} ${many.hi}`, `${count} ${many.en}`));
const list = (parts: readonly Text[]): Text => t(parts.map(({ hi }) => hi).join(", "), parts.map(({ en }) => en).join(", "));

/** Where a place to cut is; other blocks are told apart by their names. */
export function placeOf({ tone, at: [x] }: Block): Text | null {
  if (tone !== "mark") return null;
  return Math.abs(x) < 0.05 ? t("बीच में", "in the middle") : x < 0 ? t("बीच से बाएँ", "left of the middle") : t("बीच से दाएँ", "right of the middle");
}

/** One bar or pile: how many pieces there are, whether they match, and which are lifted or missing. */
function describeRow(blocks: readonly Block[]): Text {
  if (blocks[0].tone === "mark") return some(blocks.length, t("काटने की जगह", "place to cut"), t("काटने की जगहें", "places to cut"));
  if (blocks[0].shape === "ball") {
    const taken = blocks.filter(({ tone }) => tone === "pick").length;
    const all = some(blocks.length, t("गोला", "ball"), t("गोले", "balls"));
    return taken > 0 ? list([all, t(`${taken} चुने हुए`, `${taken} chosen`)]) : all;
  }
  const here = blocks.filter(({ look }) => look !== "ghost");
  const missing = blocks.length - here.length;
  const widths = here.map(({ size }) => size[0]);
  const equal = widths.every((width) => Math.abs(width - widths[0]) < 0.05);
  const chosen = here.filter(({ tone }) => tone === "pick").length;
  const pieces = here.length === 1
    ? (widths[0] > BAR - 0.05 ? t("1 पूरी पट्टी", "1 whole bar") : t("1 टुकड़ा", "1 piece"))
    : equal ? t(`${here.length} बराबर टुकड़े`, `${here.length} equal pieces`) : t(`${here.length} टुकड़े, सब बराबर नहीं`, `${here.length} pieces, not all equal`);
  return list([
    ...(here.length > 0 ? [pieces] : []),
    ...(chosen > 0 && chosen < here.length ? [t(`${chosen} अलग रंग के`, `${chosen} in another colour`)] : []),
    ...(missing > 0 ? [some(missing, t("ख़ाली जगह", "empty place"), t("ख़ाली जगहें", "empty places"))] : []),
  ]);
}

/** The picture in words, for a child who hears the page: what lies in each row, from the back to the front. */
export function describe({ blocks, labels = [] }: Scene): Text {
  const rows = new Map<string, Block[]>();
  for (const block of blocks) {
    // Trays and the posts of a number line hold no amount, and cards to choose from are read out as buttons.
    if (block.tone === "tray" || (block.tone === "whole" && block.size[2] < 2) || (block.tap && block.tag && block.size[1] < 0.5)) continue;
    const layer = `${block.at[2].toFixed(1)}/${(block.at[1] - block.size[1] / 2).toFixed(1)}`;
    const key = block.shape === "ball" ? "balls" : layer;
    rows.set(key, [...(rows.get(key) ?? []), block]);
  }
  const said = [...rows.values()].toSorted(([a], [b]) => a.at[2] - b.at[2] || a.at[1] - b.at[1]).map(describeRow);
  const numbered = said.length > 1 ? said.map((row, index) => t(`${index + 1}: ${row.hi}`, `${index + 1}: ${row.en}`)) : said;
  const names = labels.map(({ text }) => text).filter(Boolean).join(", ");
  return t([...numbered.map(({ hi }) => hi), ...(names ? [names] : [])].join("; "), [...numbered.map(({ en }) => en), ...(names ? [names] : [])].join("; "));
}
