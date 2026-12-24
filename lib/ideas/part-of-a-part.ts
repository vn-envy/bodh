import { BAR, DEEP, HIGH, ON_TRAY, bar, rowZ, toneOf, tray, type Block } from "../blocks.ts";
import { explain, grid } from "../explain.ts";
import { add, compare, fraction, gcd, multiply, type Fraction } from "../fraction.ts";
import { tasks, type Frame, type Idea, type Question, type Slip } from "../lesson.ts";
import { spelled } from "../problem.ts";
import { random } from "../random.ts";
import { t, type Text } from "../text.ts";
import { cards, ids, piece, track } from "./add-same.ts";
import { raised, same, scene } from "./kit.ts";

/** Space between the first parts, wide enough to still see them after each one is cut again. */
const SPACE = 0.4;

/** The whole bar in `d` parts with `c` of them in play, each part cut into `b`. The first `taken` of every cut part are lifted, in the parts `lift` allows. */
function recut({ c, d, b = 1, taken = 0, z = 0, lift = () => true }: Readonly<{ c: number; d: number; b?: number; taken?: number; z?: number; lift?: (part: number) => boolean }>): Block[] {
  const room = BAR / d - SPACE;
  return Array.from({ length: d * b }, (_, index) => {
    const [part, inside] = [Math.floor(index / b), index % b];
    const block: Block = {
      id: b === 1 ? `f${part}` : `f${part}-${inside}`,
      from: b === 1 ? undefined : `f${part}`,
      at: [-BAR / 2 + (BAR / d) * part + SPACE / 2 + (room / b) * (inside + 0.5), ON_TRAY + HIGH / 2, z],
      size: [room / b - (b === 1 ? 0 : 0.07), HIGH, DEEP],
      tone: toneOf(d * b),
      look: part < c ? undefined : "dim",
      tag: d * b < 10 ? `1/${d * b}` : undefined,
    };
    return part < c && inside < taken && lift(part) ? raised({ ...block, tone: "pick" }, 0.8) : block;
  });
}

const BACK = rowZ(0, 2);
const FRONT = rowZ(1, 2);
const PARTS = ["f0", "f1", "f2", "f3"];

/** 2/3 of 4/5: every part touched gives two of its three small parts. */
const lifting = (picked: readonly string[], z = 0) => recut({ c: 4, d: 5, b: 3, taken: 2, z, lift: (part) => picked.includes(`f${part}`) });

/** The eight lifted parts pushed together, with the other seven after them. */
const pushed = () => {
  const all = lifting(PARTS);
  const order = [...all.filter(({ tone }) => tone === "pick"), ...all.filter(({ tone }) => tone !== "pick")];
  return order.map((block, index): Block => ({ ...piece(block.id, 15, index), tone: block.tone, look: index < 8 ? undefined : "dim" }));
};

/* ------------------------------------------------------------- questions */

/** a/b of c/d. */
type Pair = Readonly<{ a: number; b: number; c: number; d: number }>;

const PAIRS: Pair[] = [2, 3, 4].flatMap((b) => [2, 3, 4, 5, 6, 8].flatMap((d) =>
  Array.from({ length: (b - 1) * (d - 1) }, (_, index) => ({ a: 1 + Math.floor(index / (d - 1)), b, c: 1 + (index % (d - 1)), d }))))
  .filter(({ a, b, c, d }) => gcd(a, b) === 1 && gcd(c, d) === 1);
/** Few enough small parts to count on a phone. With equal bottom numbers two different slips give the same answer. */
const CUT = PAIRS.filter(({ b, d }) => b !== d && b * d <= 20);

const problemOf = ({ a, b, c, d }: Pair) => ({ kind: "multiply", a: fraction(a, b), b: fraction(c, d) }) as const;

const worked = ({ a, b, c, d }: Pair): Frame[] => [
  { say: t(`पहले ${c}/${d} लो।`, `First take ${c}/${d}.`), scene: scene(tray("t0"), recut({ c, d })) },
  { say: t(`हरेक 1/${d} को ${b} में काटो। पूरी पट्टी में ${d * b} छोटे हिस्से बने।`, `Cut every 1/${d} into ${b}. The whole bar now has ${d * b} small parts.`), scene: scene(tray("t0"), recut({ c, d, b })) },
  { say: t(`${c === 1 ? `1/${d}` : "हरेक"} में से ${a} ${a === 1 ? "छोटा हिस्सा" : "छोटे हिस्से"} लो: ${a} × ${c} = ${a * c}, यानी ${spelled(fraction(a * c, b * d))}।`, `Take ${a} small part${a === 1 ? "" : "s"} from ${c === 1 ? `the 1/${d}` : "each"}: ${a} × ${c} = ${a * c}. That is ${spelled(fraction(a * c, b * d))}.`), scene: scene(tray("t0"), recut({ c, d, b, taken: a })) },
];

const added = ({ a, b, c, d }: Pair): Slip => ({
  value: add(fraction(a, b), fraction(c, d)),
  say: t(`यह ${a}/${b} और ${c}/${d} का जोड़ है। यहाँ ${c}/${d} का ही ${a}/${b} लेना है।`, `That is ${a}/${b} and ${c}/${d} joined. Here we take ${a}/${b} of the ${c}/${d}.`),
});

const small = (seed: number): Question => {
  const pair = random(seed).pick(CUT.filter(({ a, c }) => a === 1 && c === 1));
  const { b, d } = pair;
  return {
    problem: problemOf(pair),
    ask: t(`चिक्की का 1/${d} बचा था। मीना ने उसका 1/${b} खाया। पूरी चिक्की का कितना हिस्सा खाया?`, `1/${d} of a bar of chikki was left. Meena ate 1/${b} of that. How much of the whole bar did she eat?`),
    scene: scene(tray("t0"), recut({ c: 1, d })),
    answer: { kind: "amount", value: fraction(1, b * d), boxes: "fraction" },
    slips: [
      { value: fraction(1, b + d - 1), say: t("बाक़ी हिस्से अभी बड़े हैं। उन्हें भी उतना ही छोटा काटो, फिर गिनो।", "The other parts are still bigger. Cut them just as small, then count.") },
      { value: fraction(1, b + d), say: t(`नीचे की संख्याएँ जुड़ती नहीं। हरेक 1/${d} के ${b} छोटे हिस्से बनते हैं।`, `The bottom numbers are not added. Every 1/${d} makes ${b} small parts.`) },
      { value: fraction(1, b), say: t(`यह बचे हुए टुकड़े का 1/${b} है। पूरी चिक्की का कितना हुआ?`, `That is 1/${b} of the piece that was left. How much of the whole bar is it?`) },
      added(pair),
    ],
    show: worked(pair),
  };
};

/** The parts can already be shared into equal groups, so nothing has to be cut. */
const noCut = (seed: number): Question => {
  const pair = random(seed).pick(PAIRS.filter(({ b, c }) => c % b === 0));
  const { a, b, c, d } = pair;
  const each = c / b;
  const taken = a * each;
  const parts = bar({ id: "p", parts: d, take: c, y: ON_TRAY, named: true });
  /** The equal groups, moved a little apart. */
  const groups = parts.map((block, index): Block => ({ ...block, at: [block.at[0] + Math.floor(index / each) * 0.4, block.at[1], block.at[2]] }));
  return {
    problem: problemOf(pair),
    ask: t(`यहाँ ${c}/${d} है। इसका ${a}/${b} उठाओ।`, `Here is ${c}/${d}. Take ${a}/${b} of it.`),
    scene: scene(tray("t"), parts.map((block, index) => ({ ...block, tap: `take:${index}` }))),
    answer: { kind: "take", count: taken },
    show: [
      { say: t(`${c} हिस्सों के ${b} बराबर समूह बनाओ: हरेक में ${each}।`, `Make ${b} equal groups of the ${c} parts: ${each} in each.`), scene: scene(tray("t"), groups) },
      { say: t(`${a} समूह लो: ${taken} ${taken === 1 ? "हिस्सा" : "हिस्से"}, यानी ${spelled(fraction(taken, d))}।`, `Take ${a} group${a === 1 ? "" : "s"}: ${taken} part${taken === 1 ? "" : "s"}. That is ${spelled(fraction(taken, d))}.`), scene: scene(tray("t"), groups.map((block, index) => (index < taken ? raised({ ...block, tone: "pick" }, 0.8) : block))) },
    ],
  };
};

const MORE_OR_LESS = [{ id: "more", label: t("ज़्यादा", "More") }, { id: "same", label: t("ठीक उतना ही", "The same") }, { id: "less", label: t("कम", "Less") }];

const guess = (seed: number): Question => {
  const { pick } = random(seed);
  const by = pick([fraction(2), fraction(3), fraction(1), fraction(1, 2), fraction(1, 3), fraction(2, 3), fraction(3, 4)]);
  const [c, d] = pick([[1, 2], [2, 3], [3, 4], [2, 5], [3, 5], [4, 5]].filter(([, parts]) => parts !== by.d));
  const [name, part] = [spelled(by), `${c}/${d}`];
  const right = by.d > 1 ? "less" : by.n > 1 ? "more" : "same";
  const why = right === "less" ? t(`${name} × ${part} यानी ${part} का ${name}। वह पूरे ${part} से कम है।`, `${name} × ${part} is ${name} of ${part}. That is less than all of ${part}.`)
    : right === "more" ? t(`${part} यहाँ ${name} बार आता है, इसलिए मात्रा बढ़ती है।`, `Here ${part} comes ${name} times, so the amount grows.`)
      : t(`${part} यहाँ बस 1 बार आता है, इसलिए वह उतना ही रहता है।`, `Here ${part} comes just 1 time, so it stays the same.`);
  return {
    problem: { kind: "multiply", a: by, b: fraction(c, d) },
    ask: t(`${name} × ${part} कितना होगा: ${part} से ज़्यादा, कम या उतना ही?`, `Is ${name} × ${part} more than ${part}, less, or the same?`),
    scene: scene(tray("t0"), recut({ c, d })),
    answer: { kind: "choice", options: MORE_OR_LESS, right },
    slips: MORE_OR_LESS.filter(({ id }) => id !== right).map(({ id }) => ({ value: id, say: why })),
    show: right === "less" ? worked({ a: by.n, b: by.d, c, d }) : [{ say: why, scene: scene(track(ids("c", by.n * c), d)) }],
  };
};

const field = (seed: number): Question => {
  const { pick } = random(seed);
  const pair = pick(CUT.filter(({ a, d }) => a > 1 && d < 8));
  const { a, b, c, d } = pair;
  const shorter = gcd(a * c, b * d) > 1;
  const ask = pick([
    t(`खेत के ${c}/${d} में फ़सल है, और उसके ${a}/${b} में गेहूँ। पूरे खेत के कितने हिस्से में गेहूँ है?`, `Crops cover ${c}/${d} of a field, and ${a}/${b} of that is wheat. How much of the whole field is wheat?`),
    t(`पूरी चिक्की का ${c}/${d} बचा था। बच्चों ने उसका ${a}/${b} खाया। पूरी चिक्की का कितना हिस्सा खाया?`, `${c}/${d} of a bar of chikki was left. The children ate ${a}/${b} of that. How much of the whole bar was eaten?`),
  ]);
  const smaller = t("ऊपर का गुणा ठीक है। पर हरेक हिस्सा फिर से कटा, तो पूरी पट्टी में अब कितने हिस्से हैं?", "The top is right. But every part was cut again, so how many parts are in the whole bar now?");
  return {
    problem: problemOf(pair),
    ask: shorter ? t(`${ask.hi} सबसे छोटी संख्याओं में लिखो।`, `${ask.en} Use the smallest numbers.`) : ask,
    answer: { kind: "amount", value: multiply(fraction(a, b), fraction(c, d)), boxes: "fraction", simplest: shorter },
    slips: [
      { value: fraction(a * c, b), say: smaller },
      { value: fraction(a * c, d), say: smaller },
      added(pair),
      { value: fraction(a * c), say: t("हिस्सों को एक नाप का बनाना जोड़ने के लिए था। यहाँ हरेक हिस्से को फिर से काटो।", "Making the parts match was for adding. Here, just cut every part again.") },
    ],
    show: worked(pair),
  };
};

/** The same two amounts, once joined and once a part of the other. */
const whichSum = (seed: number): Question => {
  const { pick, int, shuffle } = random(seed);
  const [a, b, c, d] = pick([[1, 2, 1, 3], [1, 2, 1, 4], [1, 3, 1, 4], [1, 4, 1, 2], [1, 3, 1, 2], [1, 4, 2, 3], [1, 5, 1, 2], [1, 2, 2, 5], [2, 5, 1, 2], [1, 4, 1, 3]]);
  const [part, start] = [fraction(a, b), fraction(c, d)];
  const [more, less] = compare(part, start) > 0 ? [part, start] : [start, part];
  const name = (value: Fraction) => `${value.n}/${value.d}`;
  const [plus, of, minus] = [`${name(start)} + ${name(part)}`, `${name(part)} × ${name(start)}`, `${name(more)} − ${name(less)}`];
  const joins = int(0, 1) === 0;
  const right = joins ? plus : of;
  const say: Text = joins
    ? t(`${name(part)} टंकी पानी और आया, इसलिए दोनों को जोड़ना है।`, `Another ${name(part)} of a tank came in, so we add the two.`)
    : t(`"उस पानी का ${name(part)}" यानी ${name(start)} का एक हिस्सा, पूरी टंकी का नहीं।`, `"${name(part)} of that water" is a part of the ${name(start)}, not of a full tank.`);
  const problem = { kind: joins ? "add" : "multiply", a: joins ? start : part, b: joins ? part : start } as const;
  return {
    problem,
    ask: joins
      ? t(`टंकी ${name(start)} भरी थी। ${name(part)} टंकी पानी और डाला। अब कितनी भरी है, यह किससे पता चलेगा?`, `A tank was ${name(start)} full. Then ${name(part)} of a tank of water was added. Which one tells how full it is now?`)
      : t(`टंकी ${name(start)} भरी थी। उस पानी का ${name(part)} पौधों को दिया। पौधों को कितना मिला, यह किससे पता चलेगा?`, `A tank was ${name(start)} full. The plants got ${name(part)} of that water. Which one tells how much they got?`),
    answer: { kind: "choice", options: shuffle([plus, of, minus]).map(same), right },
    slips: [plus, of, minus].filter((option) => option !== right).map((value) => ({ value, say })),
    show: joins ? explain(problem) : worked({ a, b, c, d }),
  };
};

/* ------------------------------------------------------------------ idea */

export const partOfAPart: Idea = {
  id: "part-of-a-part",
  title: t("हिस्से का हिस्सा", "Part of a part"),
  gist: t("हरेक हिस्से को फिर से काटो, फिर गिनो कि पूरी पट्टी के कितने छोटे हिस्से लिए।", "Cut every part again, then count how many small parts of the whole bar you took."),
  cover: scene(tray("t0"), lifting(PARTS)),
  build: tasks([
    {
      say: t("1/2 × 2/5 का मतलब है 2/5 का 1/2। वह कितना है?", "1/2 × 2/5 means 1/2 of 2/5. How much is that?"),
      scene: ([card]) => (card
        ? scene(tray("t0", BACK), recut({ c: 2, d: 5, z: BACK }).slice(0, 2), tray("t1", FRONT), bar({ id: "guess", parts: 5, take: 4, y: ON_TRAY, z: FRONT, gap: SPACE, named: true }))
        : scene(tray("t0", BACK), recut({ c: 2, d: 5, z: BACK }).slice(0, 2), cards(["4/5", "1/5"], FRONT))),
      notice: ([card]) => (card === "1/5" ? null : t("आगे 4/5 है। वह 2/5 से ज़्यादा है, और आधा तो कम होता है।", "In front is 4/5. That is more than 2/5, and half must be less.")),
    },
    {
      say: t("अब 1/5 का भी 1/2 लो। वह छोटा टुकड़ा पूरी पट्टी का कितना है?", "Now take 1/2 of 1/5. How much of the whole bar is that small piece?"),
      scene: ([card]) => {
        const halves = recut({ c: 1, d: 5, b: 2, taken: 1, z: card ? 0 : BACK });
        return card ? scene(tray("t0"), halves) : scene(tray("t0", BACK), halves.slice(0, 2), recut({ c: 1, d: 5, z: BACK }).slice(1), cards(["1/6", "1/10", "1/2"], FRONT));
      },
      notice: ([card]) => (card === "1/10" ? null : t("अब हरेक 1/5 वैसे ही कटा है। पूरी पट्टी के सारे छोटे हिस्से गिनो।", "Now every 1/5 is cut the same way. Count all the small parts in the whole bar.")),
    },
    {
      say: t("अब 4/5 का 2/3 चाहिए। हरेक 1/5 को कितने हिस्सों में काटें?", "Now we want 2/3 of 4/5. Into how many parts should we cut every 1/5?"),
      scene: ([card]) => (card ? scene(tray("t0"), recut({ c: 4, d: 5, b: Number(card) })) : scene(tray("t0", BACK), recut({ c: 4, d: 5, z: BACK }), cards(["2", "3", "5"], FRONT))),
      notice: ([card]) => (card === "3" ? null : t(`हरेक के ${card} हिस्से हुए। 2/3 के लिए हरेक के 3 बराबर हिस्से चाहिए।`, `Each was cut into ${card}. For 2/3, each one needs 3 equal parts.`)),
    },
    {
      say: t("4/5 के हरेक 1/5 का 2/3 उठाओ।", "In the 4/5, lift 2/3 of each 1/5."),
      scene: (picked) => scene(tray("t0"), lifting(picked).map((block) => {
        const part = block.id.slice(0, 2);
        return PARTS.includes(part) && !picked.includes(part) ? { ...block, tap: part } : block;
      })),
      need: 4,
    },
    {
      say: t("कितने छोटे हिस्से उठे? यह पूरी पट्टी का कितना है?", "How many small parts are lifted? How much of the whole bar is that?"),
      scene: ([card]) => (card ? scene(tray("t0"), lifting(PARTS)) : scene(tray("t0", BACK), lifting(PARTS, BACK), cards(["8/5", "8/12", "8/15"], FRONT))),
      notice: ([card]) => (card === "8/15" ? null : t("नीचे पूरी पट्टी के सारे छोटे हिस्से आते हैं। आख़िरी 1/5 के भी गिनो।", "The bottom number counts all the small parts in the whole bar. Count the last 1/5 too.")),
    },
  ], {
    say: t("2/3 × 4/5 = 8/15। ऊपर 2 × 4 = 8, नीचे 3 × 5 = 15।", "2/3 × 4/5 = 8/15. On top 2 × 4 = 8, below 3 × 5 = 15."),
    scene: scene(tray("t0"), pushed()),
  }),
  why: [
    { say: t("2/5 को दो बार, एक बार, फिर आधी बार लो। जवाब छोटा होता जाता है।", "Take 2/5 twice, then once, then half a time. The answer keeps getting smaller."), scene: scene([4, 2, 1].map((take, row) => [tray(`t${row}`, rowZ(row, 3)), ...bar({ id: `r${row}`, parts: 5, take, y: ON_TRAY, z: rowZ(row, 3), named: true })]).flat()) },
    { say: t("5 हिस्सों में से हरेक को 3 में काटा, इसलिए पूरी पट्टी में 15 छोटे हिस्से हैं।", "Each of the 5 parts is cut into 3, so the whole bar has 15 small parts."), scene: scene(tray("t0"), recut({ c: 5, d: 5, b: 3 })) },
    { say: t("4 हिस्सों में से हरेक से 2 लिए: 8 छोटे हिस्से, यानी 8/15।", "We took 2 from each of 4 parts: 8 small parts, which is 8/15."), scene: scene(tray("t0"), lifting(PARTS)) },
    { say: t("पट्टी को दूसरी तरफ़ से 3 में काटो, तब भी 8/15 ही मिलता है।", "Cut the bar the other way into 3, and we still get 8/15."), scene: scene(tray("t0", 0, { deep: DEEP * 2 }), grid("g", 5, 3, (column, row) => (column < 4 && row < 2 ? { tone: "pick" } : { look: column < 4 ? undefined : "dim" }))) },
  ],
  question(seed) {
    return [noCut, small, guess, field, whichSum][seed % 5](seed);
  },
};
