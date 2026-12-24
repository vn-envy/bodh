import { BAR, ON_TRAY, bar, rowZ, tray, type Block } from "../blocks.ts";
import { explain } from "../explain.ts";
import { fraction, gcd } from "../fraction.ts";
import { tasks, type Idea, type Question, type Slip } from "../lesson.ts";
import { random } from "../random.ts";
import { t } from "../text.ts";
import { raised, same, scene } from "./kit.ts";

/** Pieces of 1/`parts` laid end to end, filling one tray after another. The first tray is row `first` of `rows`. */
export const track = (ids: readonly string[], parts: number, first = 0, rows = Math.max(1, Math.ceil(ids.length / parts))): Block[] => [
  ...Array.from({ length: Math.max(1, Math.ceil(ids.length / parts)) }, (_, index) => tray(`t${first + index}`, rowZ(first + index, rows))),
  ...ids.map((id, index) => piece(id, parts, index % parts, rowZ(first + Math.floor(index / parts), rows))),
];

/** One piece of 1/`parts`, `slot` places from the left end of a bar. */
export const piece = (id: string, parts: number, slot: number, z = 0, y = ON_TRAY): Block =>
  ({ ...bar({ id, parts, take: 1, left: -BAR / 2 + (BAR / parts) * slot, y, z, named: parts < 10 })[0], id });

/** Name cards to choose from, side by side in front of the bars. */
export const cards = (names: readonly string[], z: number): Block[] =>
  names.map((name, index) => ({ id: `card-${name}`, at: [(index - (names.length - 1) / 2) * 4, 0.25, z], size: [3.2, 0.5, 2.8], tone: "pick", tag: name, tap: name }));

export const ids = (name: string, count: number) => Array.from({ length: count }, (_, index) => `${name}${index}`);

/** Picks numbers for a question, taking the sizes of part in turn so that a run of questions is not all eighths. */
export function inTurn<T>(seed: number, items: readonly T[], sizeOf: (item: T) => number): T {
  const sizes = [...new Set(items.map(sizeOf))];
  const size = sizes[((seed % 5) + Math.floor(seed / 5)) % sizes.length];
  return random(seed).pick(items.filter((item) => sizeOf(item) === size));
}

const START = ids("a", 3);
const MORE = ids("b", 4);
const SEVEN = [...START, ...MORE];

/** Four loose fifths in front of the 3/5; each one tapped goes to the next free place. */
const placing = (picked: readonly string[]) => {
  const placed = [...START, ...picked];
  const rows = Math.ceil(placed.length / 5) + 1;
  const loose = MORE.map((id, index) => ({ ...piece(id, 5, index * 1.2, rowZ(rows - 1, rows) + 1.2, 0), tap: id }));
  return scene(track(placed, 5, 0, rows), loose.filter(({ id }) => !picked.includes(id)));
};

/* ------------------------------------------------------------- questions */

type Pair = Readonly<{ a: number; c: number; d: number }>;

const PAIRS: Pair[] = [4, 5, 6, 8].flatMap((d) => Array.from({ length: (d - 1) ** 2 }, (_, index) => ({ a: 1 + Math.floor(index / (d - 1)), c: 1 + (index % (d - 1)), d })));
const WITHIN = PAIRS.filter(({ a, c, d }) => a + c < d);
const PAST = PAIRS.filter(({ a, c, d }) => a + c > d);
/** Amounts people weigh and measure: 3/4 kg, never 2/4 kg or 5/6 kg. */
const plain = ({ a, c, d }: Pair) => d !== 6 && gcd(a, d) === 1 && gcd(c, d) === 1;

const sizeOf = ({ d }: Pair) => d;

const sum = ({ a, c, d }: Pair) => ({ kind: "add", a: fraction(a, d), b: fraction(c, d) }) as const;

const bottoms = ({ a, c, d }: Pair): Slip => ({
  value: fraction(a + c, 2 * d),
  say: t(`नीचे की संख्याएँ भी जुड़ गईं। हिस्से अब भी 1/${d} के हैं, सिर्फ़ गिनती बढ़ी।`, `The bottom numbers got added too. The parts are still 1/${d}; only the count grew.`),
});

const together = (seed: number): Question => {
  const pair = inTurn(seed, WITHIN, sizeOf);
  const { a, c, d } = pair;
  return {
    problem: sum(pair),
    ask: t(`चिक्की का ${a}/${d} मीना ने खाया और ${c}/${d} उसके भाई ने। कुल कितना हिस्सा खाया?`, `Meena ate ${a}/${d} of a bar of chikki and her brother ate ${c}/${d}. How much did they eat in all?`),
    answer: { kind: "amount", value: fraction(a + c, d), boxes: "fraction" },
    slips: [bottoms(pair)],
    show: explain(sum(pair)),
  };
};

const lift = (seed: number): Question => {
  const pair = inTurn(seed, WITHIN, sizeOf);
  const { a, c, d } = pair;
  return {
    problem: sum(pair),
    ask: t(`इस पट्टी से ${a}/${d} + ${c}/${d} जितने हिस्से उठाओ।`, `Take ${a}/${d} + ${c}/${d} of this bar.`),
    scene: scene(tray("t"), bar({ id: "p", parts: d, y: ON_TRAY, named: true, tap: (index) => `take:${index}` })),
    answer: { kind: "take", count: a + c },
    show: explain(sum(pair)),
  };
};

const which = (seed: number): Question => {
  const pair = inTurn(seed, PAST.filter(({ a, c }) => a !== c), sizeOf);
  const { a, c, d } = pair;
  const [right, both, flipped] = [`${a + c}/${d}`, `${a + c}/${2 * d}`, `${d}/${a + c}`];
  const most = Math.max(a, c);
  return {
    problem: sum(pair),
    ask: t(`${a}/${d} + ${c}/${d} कितना है?`, `How much is ${a}/${d} + ${c}/${d}?`),
    scene: scene(track(ids("a", a), d, 0, 2), track(ids("b", c), d, 1, 2)),
    answer: { kind: "choice", options: random(seed).shuffle([right, both, flipped]).map(same), right },
    slips: [
      { value: both, say: t(`${both} तो ${most}/${d} से भी कम है। जोड़ने पर मात्रा घटती नहीं।`, `${both} is less than ${most}/${d}. Adding more cannot make it smaller.`) },
      { value: flipped, say: t(`${flipped} एक पट्टी से कम है। यहाँ एक पट्टी भरकर भी हिस्से बचते हैं।`, `${flipped} is less than one bar. Here one bar fills up and parts are left over.`) },
    ],
    show: explain(sum(pair)),
  };
};

const pastOne = (seed: number): Question => {
  const pair = random(seed).pick(PAST.filter(plain));
  const { a, c, d } = pair;
  const total = a + c;
  return {
    problem: sum(pair),
    ask: d === 5
      ? t(`नेहा सुबह ${a}/5 किलोमीटर चली और शाम को ${c}/5 किलोमीटर। कुल कितना चली?`, `Neha walked ${a}/5 km in the morning and ${c}/5 km in the evening. How far in all?`)
      : t(`रोटी में ${a}/${d} किलो आटा लगा और पराठों में ${c}/${d} किलो। कुल कितना आटा लगा?`, `Rotis took ${a}/${d} kg of flour and parathas took ${c}/${d} kg. How much flour in all?`),
    answer: { kind: "amount", value: fraction(total, d), boxes: "mixed" },
    slips: [
      bottoms(pair),
      { value: fraction(d, total), say: t(`${total}/${d} सही संख्या है, उलटने की ज़रूरत नहीं। वह बस एक पूरे से ज़्यादा है।`, `${total}/${d} is a real number, so no need to flip it. It is just more than one whole.`) },
      { value: fraction(1), say: t("एक पूरा भर गया, पर कुछ हिस्से बचे हैं। उन्हें भी गिनो।", "One whole is full, but some parts are left over. Count those too.") },
      { value: fraction(total + d, d), say: t(`जोड़ ठीक है। अब गिनो: 1/${d} के कितने हिस्सों से एक पूरा भरता है?`, `The adding is fine. Now count: how many parts of 1/${d} fill one whole?`) },
      { value: fraction(total + 1, d), say: t("एक हिस्सा ज़्यादा गिन लिया। भरी पट्टी के बाहर के हिस्से फिर से गिनो।", "That is one part too many. Count the parts outside the full bar again.") },
    ],
    show: explain(sum(pair)),
  };
};

/** Takes c/d from 1 a/d with a smaller than c, so the whole has to be cut open. */
const ribbon = (seed: number): Question => {
  const { a, c, d } = random(seed).pick(PAIRS.filter((pair) => plain(pair) && pair.a < pair.c));
  const all = d + a;
  const problem = { kind: "subtract", a: fraction(all, d), b: fraction(c, d) } as const;
  return {
    problem,
    ask: t(`रिबन 1 ${a}/${d} मीटर लंबा है। उसमें से ${c}/${d} मीटर कट गया। कितना बचा?`, `A ribbon is 1 ${a}/${d} metres long. Then ${c}/${d} metre is cut off. How much is left?`),
    answer: { kind: "amount", value: fraction(all - c, d), boxes: "mixed" },
    slips: [
      { value: fraction(d + c - a, d), say: t(`घटाना उल्टा हो गया। पूरे 1 को काटो, तब 1/${d} के ${all} हिस्से मिलेंगे।`, `That takes away the other way round. Cut the 1 whole, and you have ${all} parts of 1/${d}.`) },
      { value: fraction(all + c, d), say: t("यह तो जोड़ हो गया। कटा हुआ रिबन हटाओ।", "That is adding. Take the cut ribbon away.") },
    ],
    show: [
      { say: t(`पूरे 1 को ${d} हिस्सों में काटो: अब ${all}/${d} है।`, `Cut the 1 whole into ${d} parts: now we have ${all}/${d}.`), scene: scene(track(ids("a", all), d)) },
      explain(problem).at(-1)!,
    ],
  };
};

/* ------------------------------------------------------------------ idea */

export const addSame: Idea = {
  id: "add-same",
  title: t("एक-जैसे हिस्से जोड़ो", "Add same-size parts"),
  gist: t("हिस्से एक ही नाप के हों, तो बस गिनो कि कितने हैं।", "When the parts are the same size, just count how many there are."),
  cover: scene(track(ids("a", 3), 5).map((block) => (block.id === "a2" ? raised(block) : block))),
  build: tasks([
    {
      say: t("दोनों पट्टियों के हिस्से साथ रखें, तो कितना होगा?", "Put the parts of both bars together. How much is that?"),
      scene: ([card]) => card
        ? scene(track(START, 5, 0, 2), tray("t1", rowZ(1, 2)), bar({ id: "guess", parts: 10, take: 3, y: ON_TRAY, z: rowZ(1, 2) }))
        : scene(track(["a0", "a1"], 5, 0, 3), track(["a2"], 5, 1, 3), cards(["3/5", "3/10"], rowZ(2, 3))),
      notice: ([card]) => (card === "3/5" ? null : t("3/10 के हिस्से छोटे हैं। हमारे तीनों हिस्से 1/5 के हैं।", "The parts of 3/10 are smaller. Our three parts are all 1/5.")),
    },
    {
      say: t("3/5 हुआ। अब इसमें 4/5 और जोड़ो, एक-एक हिस्सा रखकर।", "That makes 3/5. Now add 4/5 more, one part at a time."),
      scene: placing,
      need: 4,
    },
    {
      say: t("एक पट्टी भर गई, तो दूसरी आ गई। अब कुल कितना है?", "One bar filled up, so another came. How much is there now?"),
      scene: ([card]) => {
        if (!card) return scene(track(SEVEN, 5, 0, 3), cards(["7/10", "7/5", "5/7"], rowZ(2, 3)));
        const [take, parts] = card.split("/").map(Number);
        return scene(track(SEVEN, 5, 0, 3), tray("t2", rowZ(2, 3)), bar({ id: "guess", parts, take, y: ON_TRAY, z: rowZ(2, 3) }));
      },
      notice: ([card]) => (card === "7/5" ? null : t(`आगे ${card} रखा है। वह एक पट्टी भी नहीं भरता, हमारे पास उससे ज़्यादा है।`, `In front is ${card}. It does not fill even one bar, and we have more than that.`)),
    },
    {
      say: t("7/5 यानी 1 2/5। अब इसमें से 3/5 हटाओ। कितना बचेगा?", "7/5 is 1 2/5. Now take 3/5 away. How much is left?"),
      scene: ([card]) => (card
        ? scene(track(SEVEN, 5).map((block) => (SEVEN.indexOf(block.id) > 3 ? { ...block, look: "ghost" as const, tag: undefined } : block)))
        : scene(track(SEVEN, 5, 0, 3), cards(["2/5", "3/5", "4/5"], rowZ(2, 3)))),
      notice: ([card]) => (card === "4/5" ? null : t("3 हिस्से हट गए। जो बचे हैं, उन्हें गिनो।", "3 parts are gone. Count the ones that stay.")),
    },
  ], {
    say: t("4/5 बचा। जोड़ा हो या घटाया, हमने बस हिस्से गिने।", "4/5 is left. To add or to take away, we just counted parts."),
    scene: scene(track(SEVEN.slice(0, 4), 5)),
  }),
  why: [
    { say: t("सारे हिस्से 1/6 के हैं, इसलिए इन्हें साथ गिन सकते हैं: 2 और 1 मिलकर 3।", "All the parts are 1/6, so we can count them together: 2 and 1 make 3."), scene: scene(track(["a0", "a1", "b0"], 6).map((block) => (block.id === "b0" ? raised(block) : block))) },
    { say: t("5 हिस्सों से एक पट्टी भरती है और 2 बचते हैं: 7/5 यानी 1 2/5।", "5 parts fill one bar and 2 are left over: 7/5 is 1 2/5."), scene: scene(track(SEVEN, 5)) },
    { say: t("आगे 7/10 है, जिसके हिस्से छोटे हैं। हमारे हिस्से ज़्यादा हुए, छोटे नहीं।", "In front is 7/10, made of smaller parts. We got more parts, not smaller ones."), scene: scene(track(SEVEN, 5, 0, 3), tray("t2", rowZ(2, 3)), bar({ id: "tenth", parts: 10, take: 7, y: ON_TRAY, z: rowZ(2, 3) })) },
  ],
  question(seed) {
    return [together, lift, which, pastOne, ribbon][seed % 5](seed);
  },
};
