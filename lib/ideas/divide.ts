import { HIGH, ON_TRAY, bar, rowZ, tray, type Block, type Scene } from "../blocks.ts";
import { explain } from "../explain.ts";
import { divide as quotient, equals, formatAsIs as show, formatMixed, fraction, lcm, withDenominator, type Fraction } from "../fraction.ts";
import { tasks, type Frame, type Idea, type Question, type Slip } from "../lesson.ts";
import { spelled } from "../problem.ts";
import { random } from "../random.ts";
import { t, type Text } from "../text.ts";
import { raised, same, scene } from "./kit.ts";

/** Numbers to choose from, lying in front of the blocks. */
const tiles = (tags: readonly string[], z: number) => tags.map((tag, index): Block => ({
  id: `tile-${tag}`, at: [(index - (tags.length - 1) / 2) * 3.6, 0.3, z], size: [2.8, 0.6, 3.4], tone: "pick", tag, tap: tag,
}));

const [BACK, FRONT] = [rowZ(0, 2), rowZ(1, 2)];
const amount = (id: string, { n, d }: Fraction, z: number, y = ON_TRAY) => bar({ id, parts: d, take: n, y, z, named: true });

/** What we have on the back tray, one group on the front tray. */
const two = (a: Fraction, b: Fraction): Scene => scene(tray("have", BACK), amount("a", a, BACK), tray("group", FRONT), amount("b", b, FRONT));

/** The shorter amount laid on the longer one, their left ends together. */
const stacked = (a: Fraction, b: Fraction): Scene => {
  const aLonger = a.n * b.d > b.n * a.d;
  return scene(tray("t"), amount(aLonger ? "a" : "b", aLonger ? a : b, 0), amount(aLonger ? "b" : "a", aLonger ? b : a, 0, ON_TRAY + HIGH));
};

/** Six eighths; every group of three that is taken comes forward. */
const groups = (taken: readonly string[]) => scene(tray("have"), bar({ id: "e", parts: 8, take: 6, y: ON_TRAY, named: true }).map((block, index): Block => {
  const group = Math.floor(index / 3);
  return taken.includes(`group:${group}`) ? { ...block, tone: "pick", at: [block.at[0] + group, block.at[1], 5.4] } : { ...block, tap: `group:${group}` };
}));

/** Three quarters in groups of two: one full, one with an empty place. */
const [Q0, Q1, Q2, EMPTY] = bar({ id: "q", parts: 4, y: ON_TRAY, named: true });
const oneAndAHalf = (z: number): Block[] => [tray("have", z), ...[Q0, Q1].map((block): Block => ({ ...block, tone: "pick" })), Q2, { ...EMPTY, look: "ghost" as const, tag: undefined }]
  .map((block) => ({ ...block, at: [block.at[0], block.at[1], z] }));
const halfAsQuarters = [tray("group", FRONT), ...bar({ id: "h", parts: 4, take: 2, y: ON_TRAY, z: FRONT, named: true, from: "half-0" })];

/* ------------------------------------------------------------- questions */

type Pair = readonly [n: number, d: number, m: number, e: number];
const both = ([n, d, m, e]: Pair) => [fraction(n, d), fraction(m, e)] as const;
const upside = ({ n, d }: Fraction) => fraction(d, n);

const slipsFor = (a: Fraction, b: Fraction): Slip[] => {
  const size = lcm(a.d, b.d);
  const [have, need] = [withDenominator(a, size).n, withDenominator(b, size).n];
  const [full, left] = [Math.floor(have / need), have % need];
  const slips = [
    { value: fraction(a.n * b.n, a.d * b.d), say: t(`यह ${show(a)} × ${show(b)} है। यहाँ गिनना है कि ${show(a)} में ${show(b)} कितनी बार आता है।`, `That is ${show(a)} × ${show(b)}. Here we count how many times ${show(b)} fits in ${show(a)}.`) },
    { value: fraction(a.d * b.n, a.n * b.d), say: t(`यह उल्टा सवाल है। ${show(a)} हमारे पास है, और ${show(b)} एक समूह है।`, `That is the question the other way round. ${show(a)} is what we have, and ${show(b)} is one group.`) },
    { value: fraction(a.d * b.d, a.n * b.n), say: t(`दोनों भिन्नें उलट गईं। ${show(a)} हमारे पास है, वह नहीं बदलता। सिर्फ़ ${show(b)} उलटता है।`, `Both fractions got turned over. ${show(a)} is what we have, so it stays. Only ${show(b)} turns.`) },
  ];
  if (full > 0 && left > 0) slips.push({
    value: fraction(full), say: t(`पूरे समूह: ${full}। पर कुछ बचा भी है। वह एक समूह का कितना हिस्सा है?`, `Full groups: ${full}. But some is left over. What part of a group is it?`),
  }, {
    value: fraction(full * size + left, size),
    say: t(`बचा हुआ हिस्सा पट्टी का ${left}/${size} है। पर एक समूह में ${need} टुकड़े हैं, तो वह समूह का कितना है?`, `What is left is ${left}/${size} of a bar. But a group has ${need} pieces, so what part of a group is it?`),
  });
  return slips.filter(({ value }) => !equals(value, quotient(a, b)));
};

/** Pieces too narrow to write on stay blank; the sentence names them. */
const readable = ({ say, scene: { blocks } }: Frame): Frame => ({ say, scene: scene(blocks.map((block) => (block.size[0] < 1.2 ? { ...block, tag: undefined } : block))) });

/** The shared working, but the last picture lifts every second group, pales what is left over and outlines each piece the last group still needs. */
const worked = (a: Fraction, b: Fraction): Frame[] => {
  const steps = explain({ kind: "divide", a, b });
  const size = lcm(a.d, b.d);
  const [have, need] = [withDenominator(a, size).n, withDenominator(b, size).n];
  const [full, left] = [Math.floor(have / need), have % need];
  const places = Math.ceil(have / need) * need;
  const rows = Math.ceil(places / size);
  const cells = Array.from({ length: rows }, (_, row) => bar({ id: `row${row}`, parts: size, y: ON_TRAY, z: rowZ(row, rows), named: true })).flat().slice(0, places);
  const before = [
    t(`${show(a)} में ${show(b)} कितनी बार आता है?`, `How many times does ${show(b)} fit in ${show(a)}?`),
    t(`दोनों को 1/${size} के टुकड़ों में काटो: हमारे पास ${have}, और हरेक समूह में ${need}।`, `Cut both into pieces of 1/${size}: we have ${have}, and each group has ${need}.`),
  ];
  return [...steps.slice(0, -1).map((frame, index) => ({ ...frame, say: before[index] })), {
    say: left === 0
      ? t(`${have} टुकड़े, हरेक समूह में ${need}: ${full} समूह बने। जवाब: ${full}।`, `${have} pieces with ${need} in each group: that makes ${full} groups. The answer is ${full}.`)
      : full > 0
      ? t(`पूरे समूह: ${full}। बचे हुए टुकड़े: ${left}, जो एक समूह का ${left}/${need} है। जवाब: ${formatMixed(quotient(a, b))}।`, `Full groups: ${full}. Pieces left: ${left}, which is ${left}/${need} of a group. The answer is ${formatMixed(quotient(a, b))}.`)
      : steps.at(-1)!.say,
    scene: scene(Array.from({ length: rows }, (_, row) => tray(`t${row}`, rowZ(row, rows))), cells.map((block, index): Block => {
      const piece = { ...block, id: `a${index}` };
      if (index >= have) return { ...piece, look: "ghost", tag: undefined };
      if (index >= full * need) return { ...piece, look: full > 0 ? "dim" : undefined };
      return Math.floor(index / need) % 2 === 0 ? raised({ ...piece, tone: "pick" }, 0.7) : piece;
    })),
  }].map(readable);
};

const SAME: readonly Pair[] = [[6, 8, 2, 8], [4, 5, 2, 5], [4, 6, 2, 6], [3, 4, 1, 4], [4, 8, 2, 8], [5, 6, 1, 6]];
const count = (pair: Pair): Question => {
  const [a, b] = both(pair);
  return {
    problem: { kind: "divide", a, b },
    ask: t(`${show(a)} में ${show(b)} कितनी बार आता है?`, `How many times does ${show(b)} fit in ${show(a)}?`),
    scene: two(a, b),
    answer: { kind: "amount", value: quotient(a, b), boxes: "whole" },
    slips: [
      { value: fraction(a.n), say: t(`${a.n} तो सारे टुकड़े हैं। एक समूह में ${b.n} टुकड़े लगते हैं।`, `${a.n} is all the pieces. One group takes ${b.n} of them.`) },
      { value: fraction(a.n - b.n), say: t(`यह सिर्फ़ एक समूह निकालने के बाद बचा है। अगला समूह भी निकालो और सब समूह गिनो।`, "That is what is left after taking out just one group. Take out the next group too, and count them all.") },
    ].filter(({ value }) => !equals(value, quotient(a, b))),
    show: worked(a, b).slice(1),
  };
};

const TYPED: readonly Pair[] = [[3, 5, 2, 5], [1, 2, 1, 3], [5, 6, 1, 3], [1, 3, 1, 2], [2, 3, 1, 2], [1, 2, 2, 3], [2, 3, 1, 4], [1, 4, 3, 8], [2, 3, 4, 5]];
const typed = (pair: Pair): Question => {
  const [a, b] = both(pair);
  return {
    problem: { kind: "divide", a, b },
    ask: t(`${show(a)} ÷ ${show(b)} = ?`, `${show(a)} ÷ ${show(b)} = ?`),
    answer: { kind: "amount", value: quotient(a, b), boxes: "mixed" },
    slips: slipsFor(a, b),
    show: worked(a, b),
  };
};

const STORIES: readonly (readonly [...Pair, ask: Text])[] = [
  [3, 4, 3, 8, t("3/4 लीटर जूस है। एक गिलास में 3/8 लीटर आता है। कितने गिलास भरेंगे?", "There is 3/4 litre of juice. One glass holds 3/8 litre. How many glasses does it fill?")],
  [3, 4, 1, 8, t("3/4 मीटर गोटा है। एक राखी में 1/8 मीटर लगता है। कितनी राखियाँ बनेंगी?", "There is 3/4 metre of trim. One rakhi takes 1/8 metre. How many rakhis can be made?")],
  [3, 4, 1, 2, t("एक घर में रोज़ 1/2 किलो आटा लगता है। 3/4 किलो आटा कितने दिन चलेगा?", "A home uses 1/2 kg of flour each day. How many days will 3/4 kg last?")],
  [2, 3, 1, 6, t("चिक्की की 2/3 पट्टी बची है। एक बच्चे को 1/6 पट्टी देनी है। कितने बच्चों को मिलेगी?", "2/3 of a bar of chikki is left. One child gets 1/6 of a bar. How many children can get some?")],
  [1, 2, 3, 4, t("1/2 लीटर दूध है। जग में 3/4 लीटर आता है। जग का कितना हिस्सा भरेगा?", "There is 1/2 litre of milk. A jug holds 3/4 litre. What part of the jug does it fill?")],
  [1, 2, 1, 3, t("एक पंप 1 घंटे में 1/3 टंकी भरता है। 1/2 टंकी भरने में कितने घंटे लगेंगे?", "A pump fills 1/3 of a tank in 1 hour. How many hours does it take to fill 1/2 of the tank?")],
  [3, 4, 1, 4, t("3/4 घंटे का समय है। एक खेल 1/4 घंटे का है। कितने खेल हो सकते हैं?", "There is 3/4 of an hour to play. One game takes 1/4 hour. How many games fit in?")],
];
const story = ([n, d, m, e, ask]: (typeof STORIES)[number]): Question => ({ ...typed([n, d, m, e]), ask });

const SIDES: readonly Pair[] = [[3, 4, 1, 2], [1, 3, 1, 2], [5, 6, 1, 3], [1, 4, 3, 8], [2, 3, 1, 4], [2, 3, 4, 5], [3, 5, 2, 5], [1, 2, 2, 3]];
const side = (pair: Pair): Question => {
  const [a, b] = both(pair);
  const more = a.n * b.d > b.n * a.d;
  return {
    ask: t(`${show(a)} ÷ ${show(b)} का जवाब 1 से ज़्यादा होगा या 1 से कम?`, `Will ${show(a)} ÷ ${show(b)} be more than 1 or less than 1?`),
    scene: two(a, b),
    answer: { kind: "choice", options: [{ id: "more", label: t("1 से ज़्यादा", "More than 1") }, { id: "less", label: t("1 से कम", "Less than 1") }], right: more ? "more" : "less" },
    slips: [more
      ? { value: "less", say: t(`${show(b)} को ${show(a)} पर रखकर सोचो: एक पूरा समूह आ जाता है, और जगह बचती है।`, `Think of putting ${show(b)} on ${show(a)}: one whole group fits, with room left over.`) }
      : { value: "more", say: t(`${show(b)} को ${show(a)} पर रखकर सोचो: वह लंबा है, तो एक पूरा समूह भी नहीं आता।`, `Think of putting ${show(b)} on ${show(a)}: it is longer, so not even one whole group fits.`) }],
    show: [{
      say: more
        ? t(`${show(a)} ज़्यादा लंबा है। ${show(b)} एक से ज़्यादा बार आता है, तो जवाब 1 से ज़्यादा है।`, `${show(a)} is longer. ${show(b)} fits more than once, so the answer is more than 1.`)
        : t(`${show(b)} ज़्यादा लंबा है। वह एक बार भी पूरा नहीं आता, तो जवाब 1 से कम है।`, `${show(b)} is longer. It does not fit even once, so the answer is less than 1.`),
      scene: stacked(a, b),
    }],
  };
};

const TURNED: readonly Pair[] = [[1, 2, 3, 4], [2, 3, 4, 5], [1, 2, 3, 8], [3, 4, 2, 3], [5, 6, 2, 3], [2, 5, 3, 4]];
const turned = (pair: Pair, shuffle: <T>(items: readonly T[]) => T[]): Question => {
  const [a, b] = both(pair);
  const [right, none, first, two] = [[a, upside(b)], [a, b], [upside(a), b], [upside(a), upside(b)]].map(([left, second]) => `${show(left)} × ${show(second)}`);
  const inOne = upside(b);
  return {
    ask: t(`${show(a)} ÷ ${show(b)} को गुणा में कैसे लिखते हैं?`, `How do we write ${show(a)} ÷ ${show(b)} as a multiplication?`),
    answer: { kind: "choice", options: shuffle([right, none, first, two]).map(same), right },
    slips: [
      { value: none, say: t(`अभी कुछ नहीं उलटा। एक पूरे में ${show(b)} कितनी बार आता है? ${show(inOne)} बार।`, `Nothing is turned yet. How many times does ${show(b)} fit in one whole? ${show(inOne)} times.`) },
      { value: first, say: t(`${show(a)} हमारे पास है, वह नहीं बदलता। दूसरी भिन्न उलटती है।`, `${show(a)} is what we have, so it stays. The second fraction turns.`) },
      { value: two, say: t(`${show(a)} हमारे पास है, वह नहीं बदलता। सिर्फ़ दूसरी भिन्न उलटती है।`, `${show(a)} is what we have, so it stays. Only the second fraction turns.`) },
    ],
    show: [
      { say: t(`एक पूरे में 1/${b.d} के ${b.d} टुकड़े हैं, और एक समूह में ${b.n}। यानी ${show(inOne)} समूह।`, `One whole has ${b.d} pieces of 1/${b.d}, and a group has ${b.n}. That is ${show(inOne)} groups.`), scene: wholeIn(b) },
      { say: t(`हमारे पास ${show(a)} है, इसलिए ${show(a)} × ${show(inOne)} = ${spelled(fraction(a.n * inOne.n, a.d * inOne.d))}।`, `We have ${show(a)}, so ${show(a)} × ${show(inOne)} = ${spelled(fraction(a.n * inOne.n, a.d * inOne.d))}.`), scene: scene(tray("t"), amount("a", a, 0)) },
    ],
  };
};

/** One whole bar with its first group marked. */
const wholeIn = ({ n, d }: Fraction) => scene(tray("t"), bar({ id: "b", parts: d, y: ON_TRAY, named: true }).map((block, index): Block => (index < n ? { ...block, tone: "pick" } : block)));

/* ------------------------------------------------------------------ idea */

export const divide: Idea = {
  id: "divide",
  title: t("भिन्न से भाग", "Divide by a fraction"),
  gist: t("दोनों को एक नाप के टुकड़ों में काटो, फिर गिनो कि कितने समूह बनते हैं।", "Cut both into same-size pieces, then count how many groups fit."),
  cover: scene(oneAndAHalf(0)),
  build: tasks([
    {
      say: t("6/8 में 3/8 कितनी बार आएगा? 3 टुकड़ों का एक समूह उठाओ, फिर अगला।", "How many times does 3/8 fit in 6/8? Take out a group of 3 pieces, then the next."),
      scene: groups,
      need: 2,
    },
    {
      say: t("टुकड़े एक नाप के हैं, तो बस गिनना था: 6 ÷ 3 = 2 समूह।", "The pieces are the same size, so we just count: 6 ÷ 3 = 2 groups."),
      scene: () => groups(["group:0", "group:1"]),
      button: t("अब 3/4 ÷ 1/2", "Now 3/4 ÷ 1/2"),
    },
    {
      say: t("3/4 और 1/2 के टुकड़े अलग नाप के हैं। किसे 2 में काटें कि नाप एक हो जाए?", "The pieces of 3/4 and 1/2 are different sizes. Which do we cut into 2 to make them match?"),
      scene: ([cut]) => (cut
        ? scene(tray("have", BACK), bar({ id: "f", parts: 8, take: 6, y: ON_TRAY, z: BACK, named: true, from: "q" }), tray("group", FRONT), bar({ id: "half", parts: 2, take: 1, y: ON_TRAY, z: FRONT, named: true }))
        : scene(tray("have", BACK), bar({ id: "q", parts: 4, take: 3, y: ON_TRAY, z: BACK, named: true, tap: () => "cut:quarters" }), tray("group", FRONT), bar({ id: "half", parts: 2, take: 1, y: ON_TRAY, z: FRONT, named: true, tap: () => "cut:half" }))),
      notice: ([cut]) => (cut === "cut:half" ? null : t("अब 1/8 और 1/2 के टुकड़े हैं। नाप अब भी अलग है।", "Now we have pieces of 1/8 and 1/2. They are still different sizes.")),
    },
    {
      say: t("एक समूह में 2 टुकड़े हैं। 1 समूह पूरा हुआ, 1 टुकड़ा बचा। वह एक समूह का कितना है?", "A group is 2 pieces. 1 group is full and 1 piece is left. What part of a group is it?"),
      scene: ([part]) => scene(oneAndAHalf(BACK), halfAsQuarters, part ? [] : tiles(["1/4", "1/3", "1/2"], 7.6)),
      notice: ([part]) => (part === "1/2" ? null : part === "1/4"
        ? t("वह पट्टी का 1/4 है। पर समूह में 2 टुकड़े चाहिए, और हमारे पास 1 है।", "It is 1/4 of a bar. But a group needs 2 pieces, and we have 1.")
        : t("1/3 तो तब होता जब समूह में 3 टुकड़े होते। समूह में 2 ही हैं।", "It would be 1/3 if a group had 3 pieces. A group has only 2.")),
    },
  ], {
    say: t("1 पूरा समूह और 1/2 समूह: 3/4 ÷ 1/2 = 1 1/2।", "1 full group and 1/2 of a group: 3/4 ÷ 1/2 = 1 1/2."),
    scene: scene(oneAndAHalf(BACK), halfAsQuarters),
  }),
  why: [
    { say: t("1/2 ÷ 3/4 के लिए दोनों को 1/4 के टुकड़ों में काटो: 2 टुकड़े और 3 टुकड़े।", "For 1/2 ÷ 3/4, cut both into pieces of 1/4: 2 pieces and 3 pieces."), scene: two(fraction(2, 4), fraction(3, 4)) },
    { say: t("एक समूह को 3 टुकड़े चाहिए, हमारे पास 2 हैं। इसलिए 1/2 ÷ 3/4 = 2/3।", "One group needs 3 pieces and we have 2. So 1/2 ÷ 3/4 = 2/3."), scene: scene(tray("t"), amount("b", fraction(3, 4), 0), amount("a", fraction(2, 4), 0, ON_TRAY + HIGH).map((block): Block => ({ ...block, tone: "pick" }))) },
    { say: t("छोटा रास्ता: एक पूरी पट्टी में 4 टुकड़े हैं। 3 का समूह हो, तो 4/3 समूह बने।", "A shorter way: one whole bar has 4 pieces. In groups of 3, that makes 4/3 groups."), scene: wholeIn(fraction(3, 4)) },
    { say: t("हमारे पास 1/2 पट्टी है: 1/2 × 4/3 = 2/3। इसीलिए दूसरी भिन्न को उलटकर गुणा करते हैं।", "We have 1/2 a bar: 1/2 × 4/3 = 2/3. That is why we turn the second fraction over and multiply."), scene: scene(tray("t"), bar({ id: "b", parts: 4, y: ON_TRAY, named: true }).map((block, index): Block => (index < 2 ? { ...block, tone: "pick" } : { ...block, look: "dim" }))) },
  ],
  question(seed) {
    const { shuffle } = random(seed);
    const turn = Math.floor(seed / 5);
    const next = <T>(list: readonly T[]) => list[turn % list.length];
    switch (seed % 5) {
      case 0: return count(next(SAME));
      case 1: return side(next(SIDES));
      case 2: return story(next(STORIES));
      case 3: return typed(next(TYPED));
      default: return turned(next(TURNED), shuffle);
    }
  },
};
