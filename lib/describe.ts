import { BAR, type Block, type Scene } from "./blocks.ts";
import { t, type Text } from "./text.ts";

const some = (count: number, one: Text, many: Text): Text => (count === 1 ? t(`1 ${one.hi}`, `1 ${one.en}`) : t(`${count} ${many.hi}`, `${count} ${many.en}`));
const list = (parts: readonly Text[]): Text => t(parts.map(({ hi }) => hi).join(", "), parts.map(({ en }) => en).join(", "));

/** Where a place to cut is; other blocks are told apart by their names. */
export function placeOf({ tone, at: [x] }: Block): Text | null {
  if (tone !== "mark") return null;
  return Math.abs(x) < 0.05 ? t("बीच में", "in the middle") : x < 0 ? t("बीच से बाएँ", "left of the middle") : t("बीच से दाएँ", "right of the middle");
}

const under = (block: Block) => block.at[1] - block.size[1] / 2;
const over = (block: Block) => block.at[1] + block.size[1] / 2;
const overlaps = (one: Block, other: Block, axis: 0 | 2) => Math.abs(one.at[axis] - other.at[axis]) < (one.size[axis] + other.size[axis]) / 2 - 0.1;

/** How far each block hangs above where it came from. One resting on a lifted block is lifted too. */
function heights(blocks: readonly Block[]): Map<Block, number> {
  const lifted = new Map<Block, number>();
  const solid = blocks.filter(({ look, tone }) => look !== "ghost" && tone !== "mark").sort((one, other) => under(one) - under(other));
  for (const [index, block] of solid.entries()) {
    const below = solid.slice(0, index).filter((other) => over(other) < under(block) + 0.1 && overlaps(block, other, 0) && overlaps(block, other, 2));
    const support = below.reduce<Block | undefined>((best, other) => (!best || over(other) > over(best) ? other : best), undefined);
    const gap = under(block) - (support ? over(support) : 0);
    const height = (gap > 0.45 ? gap : 0) + (support ? lifted.get(support)! : 0);
    lifted.set(block, height);
  }
  return lifted;
}

/** One bar or pile: how many pieces there are, whether they match, and which are lifted or missing. */
function describeRow(blocks: readonly Block[], isUp: (block: Block) => boolean): Text {
  if (blocks[0].tone === "mark") return some(blocks.length, t("काटने की जगह", "place to cut"), t("काटने की जगहें", "places to cut"));
  const here = blocks.filter(({ look }) => look !== "ghost");
  const missing = blocks.length - here.length;
  const up = here.filter(isUp).length;
  const chosen = here.filter((block) => block.tone === "pick" && !isUp(block)).length;
  const isBall = blocks[0].shape === "ball";
  // The thin gap beside a cut piece belongs to it.
  const widthOf = ({ size: [wide] }: Block) => (wide > BAR - 0.05 ? wide : wide < 0.56 ? wide / 0.8 : wide + 0.14);
  const widths = here.map(widthOf);
  const shortest = Math.min(...widths);
  const equal = widths.every((width) => Math.abs(width - widths[0]) < 0.05);
  const pieces = isBall ? some(here.length, t("गोला", "ball"), t("गोले", "balls"))
    : here.length === 1 ? (widths[0] > BAR - 0.05 ? t("1 पूरी पट्टी", "1 whole bar") : t("1 टुकड़ा", "1 piece"))
      : equal ? t(`${here.length} बराबर टुकड़े`, `${here.length} equal pieces`) : t(`${here.length} टुकड़े, सब बराबर नहीं`, `${here.length} pieces, not all equal`);
  const measured = !isBall && !equal && here.length <= 8;
  const lengths = [...here].sort((one, other) => one.at[0] - other.at[0]).map((block) => {
    const exact = widthOf(block) / shortest;
    const half = Math.round(exact * 2) / 2;
    const size = Math.abs(exact - half) < 0.1 ? half : Math.round(exact * 10) / 10;
    return isUp(block) ? t(`${size} (उठा हुआ)`, `${size} (lifted)`) : t(`${size}`, `${size}`);
  });
  return list([
    ...(here.length > 0 ? [pieces] : []),
    ...(measured ? [t(`बाएँ से लंबाई ${list(lengths).hi}`, `lengths from the left ${list(lengths).en}`)] : []),
    ...(up > 0 && !measured ? [some(up, t("उठा हुआ", "lifted"), t("उठे हुए", "lifted"))] : []),
    ...(chosen > 0 && (up > 0 || chosen < here.length) ? [isBall
      ? some(chosen, t("चुना हुआ", "chosen"), t("चुने हुए", "chosen"))
      : some(chosen, t("अलग रंग का", "in another colour"), t("अलग रंग के", "in another colour"))] : []),
    ...(missing > 0 ? [some(missing, t("ख़ाली जगह", "empty place"), t("ख़ाली जगहें", "empty places"))] : []),
  ]);
}

const marksIn = (count: number, where: Text) => t(`${where.hi} ${count} निशान`, `${count} mark${count === 1 ? "" : "s"} ${where.en}`);

/** A number line: its marks, and where the flag stands or could stand. */
function describeLine(blocks: readonly Block[]): Text[] {
  const xs = (pattern: RegExp) => blocks.filter(({ id, tap }) => !tap && pattern.test(id)).map(({ at }) => at[0]).sort((one, other) => one - other);
  const posts = xs(/^n\d+$/);
  const marks = xs(/^m\d+$|^mark\d+-\d+$/);
  const near = (one: number, other: number) => Math.abs(one - other) < 0.05;
  const wholeBefore = (x: number) => posts.filter((post) => post < x + 0.05).length - 1;
  const inside = posts.slice(0, -1).map((post, index) => marks.filter((x) => x > post + 0.05 && x < posts[index + 1] - 0.05).length);
  const said: Text[] = [];
  const line = posts.length - 1;
  said.push(t(`0 से ${line} तक की रेखा`, `a line from 0 to ${line}`));
  if (inside[0] > 0 && inside.every((count) => count === inside[0])) {
    said.push(line === 1
      ? marksIn(inside[0], t("0 और 1 के बीच", "between 0 and 1"))
      : marksIn(inside[0], t("हरेक पूरे में", "inside each whole")));
  } else {
    inside.forEach((count, index) => {
      if (count > 0) said.push(marksIn(count, t(`${index} और ${index + 1} के बीच`, `between ${index} and ${index + 1}`)));
    });
  }
  for (const flag of blocks.filter(({ id, tap }) => id.endsWith("-pole") && !tap)) {
    const x = flag.at[0];
    const start = wholeBefore(x);
    const step = marks.filter((mark) => mark > posts[start] + 0.05 && mark < x + 0.05).length;
    said.push(near(x, posts[start]) ? t(`झंडा ${start} पर`, `a flag at ${start}`)
      : marks.some((mark) => near(mark, x)) ? t(`झंडा ${start} के बाद निशान ${step} पर`, `a flag on mark ${step} after ${start}`)
        : t(`झंडा ${start} और ${start + 1} के बीच`, `a flag between ${start} and ${start + 1}`));
  }
  const pins = blocks.filter(({ id, shape }) => shape === "ball" && id.startsWith("plant:")).map(({ at }) => at[0]);
  if (pins.length > 0) {
    const places = posts.flatMap((post, index) => {
      const on = pins.filter((x) => near(x, post)).length;
      const after = pins.filter((x) => x > post + 0.05 && x < (posts[index + 1] ?? Infinity) - 0.05).length;
      return [
        ...(on > 0 ? [t(`${index} पर ${on}`, `${on} at ${index}`)] : []),
        ...(after > 0 ? [t(`${index} और ${index + 1} के बीच ${after}`, `${after} between ${index} and ${index + 1}`)] : []),
      ];
    });
    said.push(t(`झंडे के लिए जगहें: ${list(places).hi}`, `places for the flag: ${list(places).en}`));
  }
  const handfuls = blocks.filter(({ id }) => /^hand\d+$/.test(id)).length;
  if (handfuls > 0) said.push(t(`चुनने के लिए निशानों के ${handfuls} ढेर`, `${handfuls} handfuls of marks to choose from`));
  return said;
}

/** The picture in words, for a child who hears the page: what lies in each row, from the back to the front. */
export function describe({ blocks, labels = [] }: Scene): Text {
  const isLine = blocks.some(({ id }) => id === "n0") && blocks.some(({ id }) => id === "rail");
  const height = heights(blocks);
  const isUp = (block: Block) => (height.get(block) ?? 0) > 0;
  const rows = new Map<string, Block[]>();
  for (const block of blocks) {
    // Trays and the posts of a number line hold no amount, and cards to choose from are read out as buttons.
    if (block.tone === "tray" || (block.tone === "whole" && block.size[2] < 2) || (block.tag && block.size[1] < 0.5)) continue;
    if (isLine && (block.tone === "mark" || block.id.startsWith("flag"))) continue;
    const layer = `${block.at[2].toFixed(1)}/${(under(block) - (height.get(block) ?? 0)).toFixed(1)}`;
    const key = block.shape === "ball" ? "balls" : layer;
    rows.set(key, [...(rows.get(key) ?? []), block]);
  }
  const said = [...rows.values()].sort(([a], [b]) => a.at[2] - b.at[2] || a.at[1] - b.at[1]).map((row) => describeRow(row, isUp));
  const numbered = said.length > 1 ? said.map((row, index) => t(`${index + 1}: ${row.hi}`, `${index + 1}: ${row.en}`)) : said;
  const names = labels.filter(({ id }) => !isLine || !id.startsWith("name")).map(({ text }) => text).filter(Boolean).join(", ");
  const all = [...(isLine ? [list(describeLine(blocks))] : []), ...numbered, ...(names ? [t(names, names)] : [])];
  return t(all.map(({ hi }) => hi).join("; "), all.map(({ en }) => en).join("; "));
}
