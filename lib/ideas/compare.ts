import { BAR, HIGH, ON_TRAY, bar, rowZ, tray, type Block, type Label, type Scene } from "../blocks.ts";
import { compare as order, formatAsIs as show, fraction, lcm, withDenominator, type Fraction } from "../fraction.ts";
import { tasks, type Frame, type Idea, type Question, type Slip } from "../lesson.ts";
import { random } from "../random.ts";
import { t, type Text } from "../text.ts";
import { labelled, same, scene, tagged } from "./kit.ts";
import { pile, stack } from "./same-amount.ts";

type Pair = readonly [Fraction, Fraction];

/** Parts keep the id of their row and size, so they move when they are piled up and split when they are cut. */
const idOf = (values: readonly Fraction[], row: number) => `${"abc"[row]}${values[row].d}`;
/** The amounts of some rows laid on one another, longest first. */
const piled = (values: readonly Fraction[], order: readonly number[]) => pile(order.map((row) => ({ id: idOf(values, row), value: values[row] })));

const named = (texts: readonly string[], z: readonly number[]) => texts.map((text, row): Label => ({ id: `row${row}`, at: [-BAR / 2 - 1.5, 0.6, z[row]], text }));

/** Amounts one behind the other, each in a tray that shows one whole. `cutFrom` are the amounts their parts were cut from. */
const rows = (values: readonly Fraction[], options: Readonly<{ z?: readonly number[]; tap?: (row: number) => string | undefined; names?: readonly string[]; cutFrom?: readonly Fraction[] }> = {}): Scene => {
  const { z = values.map((_, row) => rowZ(row, values.length)), tap, names = values.map(show), cutFrom } = options;
  return labelled(scene(
    values.map((_, row): Block => ({ ...tray(`tray${row}`, z[row]), tap: tap?.(row) })),
    values.flatMap((value, row) => bar({ id: idOf(values, row), parts: value.d, take: value.n, y: ON_TRAY, z: z[row], named: value.d < 10, tap: () => tap?.(row) })
      .map((block, index): Block => ({ ...block, from: cutFrom && `${idOf(cutFrom, row)}-${Math.floor((index * cutFrom[row].d) / value.d)}` }))),
  ), ...named(names, z));
};

const least = (values: readonly Fraction[]) => values.reduce((size, { d }) => lcm(size, d), 1);
const matched = (values: readonly Fraction[]) => values.map((value) => withDenominator(value, least(values)));

/* --------------------------------------------------------------- build */

const [threeQuarters, threeEighths, fiveEighths, twoThirds] = [[3, 4], [3, 8], [5, 8], [2, 3]].map(([n, d]) => fraction(n, d));
const LAST_PAIR = [threeQuarters, twoThirds];
const TWELFTHS = matched(LAST_PAIR);
const more = (row: number) => `more:${row}`;

const FAR = [-5.2, 2.2];
/** One loose piece of each size to try, in front of the bars, its name beside it. */
const SIZES = [6, 8, 12];
const loose = labelled(scene(SIZES.map((parts, index): Block => ({ ...bar({ id: `try${parts}`, parts, take: 1, left: -6 + index * 5, z: 7.8 })[0], tap: `fit:${parts}` }))),
  ...SIZES.map((parts, index): Label => ({ id: `size${parts}`, at: [-4.9 + index * 5 + BAR / parts, 0.8, 7.8], text: `1/${parts}` })));
/** As many of the small pieces as fit, laid on both bars. */
const tried = (parts: number): Scene => {
  const { blocks, labels = [] } = rows(LAST_PAIR, { z: FAR });
  return labelled(scene(tagged(blocks, undefined), LAST_PAIR.flatMap(({ n, d }, row) => bar({ id: `try${parts}-${row}`, parts, take: Math.floor((parts * n) / d), y: ON_TRAY + HIGH, z: FAR[row], named: true }))), ...labels);
};

/* ----------------------------------------------------------- questions */

const CUT_BOTH = t("दोनों को एक ही नाप के हिस्सों में काटो, फिर गिनो।", "Cut both into parts of the same size, then count.");
const CUT_ALL = t("सबको एक ही नाप के हिस्सों में काटो, फिर गिनो।", "Cut them all into parts of the same size, then count.");
const then = (first: Text, second: Text) => t(`${first.hi} ${second.hi}`, `${first.en} ${second.en}`);

const sameCount = (n: number) => (n === 1 ? t("दोनों में 1 हिस्सा है।", "Both have 1 part.") : t(`दोनों में ${n} हिस्से हैं।`, `Both have ${n} parts.`));

/** Why someone might take the smaller amount for the bigger one. */
const misread = (small: Fraction, big: Fraction, cut = CUT_BOTH): Text => {
  if (small.d === big.d) return t(`सारे हिस्से 1/${big.d} के हैं, इसलिए बस गिनो। ${big.n} ज़्यादा है।`, `All the parts are 1/${big.d}, so just count them. ${big.n} is more.`);
  if (small.n === big.n) return then(sameCount(big.n), t(`पर 1/${small.d} का हिस्सा 1/${big.d} से छोटा है।`, `But a part of 1/${small.d} is smaller than 1/${big.d}.`));
  if (small.d > big.d) return then(t(`${show(small)} की संख्याएँ बड़ी हैं, पर उसके हिस्से छोटे हैं।`, `The numbers in ${show(small)} are bigger, but its parts are smaller.`), cut);
  return then(t(`${show(small)} के हिस्से बड़े हैं, पर गिनती में कम हैं।`, `${show(small)} has bigger parts, but fewer of them.`), cut);
};
const NOT_EQUAL = then(t("दोनों बराबर नहीं हैं।", "They are not equal."), CUT_BOTH);
const EQUAL = t("संख्याएँ अलग हैं, पर मात्रा एक ही है। एक को दूसरे पर रखकर देखो।", "The numbers are different, but the amount is the same. Put one on the other.");

const verdict = (a: Fraction, b: Fraction) => `${show(a)} ${["<", "=", ">"][order(a, b) + 1]} ${show(b)}`;

/** The reason first, then the check by stacking. `goal` is what was asked, when a and b are only the rest of it. */
const settle = (a: Fraction, b: Fraction, goal: Pair = [a, b]): Frame[] => {
  const longestFirst = order(a, b) < 0 ? [1, 0] : [0, 1];
  const [big, small] = longestFirst.map((row) => show([a, b][row]));
  const found = verdict(...goal);
  if (a.d === b.d || a.n === b.n) return [
    {
      say: a.d === b.d
        ? t(`सारे हिस्से 1/${a.d} के हैं, इसलिए बस गिनो।`, `All the parts are 1/${a.d}, so just count them.`)
        : then(sameCount(a.n), t(`पर 1/${Math.min(a.d, b.d)} का हिस्सा बड़ा है।`, `But a part of 1/${Math.min(a.d, b.d)} is bigger.`)),
      scene: rows([a, b]),
    },
    { say: t(`${small} को ${big} पर रखो: ${big} लंबा है। इसलिए ${found}।`, `Put ${small} on ${big}: ${big} is longer. So ${found}.`), scene: piled([a, b], longestFirst) },
  ];
  const fine = matched([a, b]);
  const [fineA, fineB] = fine;
  return [
    { say: t("हिस्से अलग नाप के हैं, इसलिए अभी गिन नहीं सकते।", "The parts are different sizes, so we cannot count them yet."), scene: rows([a, b]) },
    { say: t(`दोनों को 1/${fineA.d} के हिस्सों से बनाओ: ${show(fineA)} और ${show(fineB)}।`, `Make both out of 1/${fineA.d}: ${show(fineA)} and ${show(fineB)}.`), scene: rows(fine, { cutFrom: [a, b] }) },
    { say: t(`अब बस गिनो: ${verdict(fineA, fineB)}। इसलिए ${found}।`, `Now just count: ${verdict(fineA, fineB)}. So ${found}.`), scene: piled(fine, longestFirst) },
  ];
};

/** Amounts between 1 and 2: the wholes match, so only the rest has to be compared. */
const pastOne = (a: Fraction, b: Fraction): Frame[] => {
  const rests = [a, b].map(({ n, d }) => fraction(n - d, d));
  const [z, x] = [[rowZ(0, 2), rowZ(1, 2)], 6.3];
  return [{
    say: t(`दोनों में एक पूरा है। आगे ${show(rests[0])} और ${show(rests[1])} बचते हैं।`, `Both have one whole. What is left is ${show(rests[0])} and ${show(rests[1])}.`),
    scene: labelled(scene(rests.flatMap(({ n, d }, row) => [
      tray(`tray${row}`, z[row], { x: -x }), tray(`tray${row}b`, z[row], { x }),
      ...bar({ id: `whole${row}`, left: -x - BAR / 2, y: ON_TRAY, z: z[row], named: true }),
      ...bar({ id: `rest${row}`, parts: d, take: n, left: x - BAR / 2, y: ON_TRAY, z: z[row], named: true }),
    ])), ...[a, b].map((value, row): Label => ({ id: `row${row}`, at: [-x - BAR / 2 - 1.5, 0.6, z[row]], text: show(value) }))),
  }, ...settle(rests[0], rests[1], [a, b])];
};

const pairs = (list: readonly (readonly [number, number, number, number])[]) => list.map(([an, ad, bn, bd]): Pair => [fraction(an, ad), fraction(bn, bd)]);

/** One thing is the same in both, the count or the size, in turn, so no single trick works. */
const EASY = pairs([[3, 5, 3, 10], [2, 6, 5, 6], [1, 4, 1, 3], [3, 8, 7, 8], [2, 3, 2, 5], [7, 10, 3, 10], [5, 8, 5, 6], [4, 5, 2, 5], [4, 9, 4, 5], [5, 12, 11, 12]]);
/** Bigger numbers win in half of these and lose in the other half. */
const CUT = pairs([[2, 3, 3, 5], [3, 4, 5, 6], [5, 8, 3, 4], [2, 3, 8, 12], [2, 5, 1, 2], [2, 3, 5, 8], [3, 8, 5, 12], [7, 12, 2, 3], [9, 12, 3, 4], [1, 2, 3, 8], [3, 5, 7, 10]]);
const PAST_ONE = pairs([[5, 4, 4, 3], [7, 5, 4, 3], [7, 4, 5, 3], [7, 6, 5, 4]]);
const SIGNS = [...CUT.slice(0, 5), ...PAST_ONE.slice(0, 2), ...CUT.slice(5), ...PAST_ONE.slice(2)];

const which = ([a, b]: Pair): Question => {
  const [big, small] = order(a, b) > 0 ? [a, b] : [b, a];
  return {
    problem: { kind: "compare", a, b },
    ask: t(`इन पट्टियों को देखो। ${show(a)} और ${show(b)} में कौन ज़्यादा है?`, `Look at these bars. Which is more, ${show(a)} or ${show(b)}?`),
    scene: rows([fraction(a.d, a.d), fraction(b.d, b.d)], { names: [] }),
    answer: { kind: "choice", options: [same(show(a)), same(show(b)), { id: "same", label: t("दोनों बराबर", "Both the same") }], right: show(big) },
    slips: [{ value: show(small), say: misread(small, big) }, { value: "same", say: misread(small, big) }],
    show: settle(a, b),
  };
};

const sign = ([a, b]: Pair): Question => {
  const found = order(a, b);
  const right = ["<", "=", ">"][found + 1];
  const slips: Slip[] = found === 0
    ? [{ value: ">", say: EQUAL }, { value: "<", say: EQUAL }]
    : [{ value: found > 0 ? "<" : ">", say: found > 0 ? misread(b, a) : misread(a, b) }, { value: "=", say: NOT_EQUAL }];
  return {
    problem: { kind: "compare", a, b },
    ask: t(`${show(a)} और ${show(b)} के बीच कौन-सा चिह्न आएगा?`, `Which sign goes between ${show(a)} and ${show(b)}?`),
    answer: { kind: "choice", options: [">", "=", "<"].map(same), right },
    slips,
    show: a.n > a.d ? pastOne(a, b) : settle(a, b),
  };
};

const word = ([a, b]: Pair, walking: boolean): Question => {
  const [found, meena, farhan] = [order(a, b), t("मीना ने", "Meena"), t("फ़रहान ने", "Farhan")];
  const right = found === 0 ? "same" : found > 0 ? "meena" : "farhan";
  return {
    problem: { kind: "compare", a, b },
    ask: walking
      ? t(`मीना और फ़रहान एक ही रास्ते से स्कूल जाते हैं। मीना ने ${show(a)} रास्ता तय किया, फ़रहान ने ${show(b)}। किसने ज़्यादा रास्ता तय किया?`, `Meena and Farhan walk the same road to school. Meena has done ${show(a)} of it, and Farhan ${show(b)}. Who has walked more?`)
      : t(`दो चिक्कियाँ एक नाप की हैं। मीना ने अपनी चिक्की का ${show(a)} खाया, फ़रहान ने अपनी का ${show(b)}। किसने ज़्यादा खाया?`, `Two bars of chikki are the same size. Meena ate ${show(a)} of hers and Farhan ate ${show(b)} of his. Who ate more?`),
    answer: { kind: "choice", options: [{ id: "meena", label: meena }, { id: "farhan", label: farhan }, { id: "same", label: t("दोनों ने बराबर", "Both the same") }], right },
    slips: found === 0
      ? [{ value: "meena", say: EQUAL }, { value: "farhan", say: EQUAL }]
      : [{ value: found > 0 ? "farhan" : "meena", say: found > 0 ? misread(b, a) : misread(a, b) }, { value: "same", say: NOT_EQUAL }],
    show: settle(a, b),
  };
};

const overHalf = (parts: number): Question => {
  const [below, above, half] = [fraction(Math.floor(parts / 2), parts), fraction(Math.floor(parts / 2) + 1, parts), fraction(1, 2)];
  return {
    problem: { kind: "compare", a: above, b: half },
    ask: t(`इस पट्टी में ${parts} बराबर हिस्से हैं। आधे से ज़्यादा लो, पर जितने कम हिस्सों में हो सके।`, `This bar has ${parts} equal parts. Take more than half, with as few parts as you can.`),
    scene: scene(tray("t"), bar({ id: "b", parts, y: ON_TRAY, tap: (index) => `take:${index}` })),
    answer: { kind: "take", count: above.n },
    show: [
      parts % 2 === 0
        ? { say: t(`${show(below)} ठीक आधा है। आधे से ज़्यादा के लिए एक हिस्सा और चाहिए।`, `${show(below)} is exactly half. To have more than half, take one part more.`), scene: stack(half, below) }
        : { say: t(`${show(below)} को आधे पर रखो। यह आधे से कम है।`, `Put ${show(below)} on a half. It is less than half.`), scene: stack(half, below) },
      { say: t(`${show(above)} आधे से ज़्यादा है, इसलिए ${above.n} हिस्से काफ़ी हैं।`, `${show(above)} is more than half, so ${above.n} parts are enough.`), scene: stack(above, half) },
    ],
  };
};

/** Two amounts, the piece that fits both, one that fits only the first and one that fits only the second. */
const FITS = [[1, 2, 1, 3, 4, 9], [2, 3, 3, 4, 6, 8], [1, 4, 1, 6, 8, 6], [1, 2, 2, 5, 8, 5], [3, 4, 5, 6, 8, 6], [2, 3, 3, 5, 9, 10], [3, 8, 5, 12, 16, 12]] as const;
const fits = (seed: number, [an, ad, bn, bd, onlyA, onlyB]: (typeof FITS)[number]): Question => {
  const both = [fraction(an, ad), fraction(bn, bd)];
  const [a, b] = both.map(show);
  const fine = matched(both);
  const size = fine[0].d;
  const only = (parts: number, yes: string, no: string): Slip => ({ value: `1/${parts}`, say: t(`1/${parts} के टुकड़े ${yes} में तो पूरे-पूरे आते हैं, पर ${no} में नहीं।`, `Pieces of 1/${parts} fit ${yes} exactly, but not ${no}.`) });
  return {
    ask: t(`कौन-सा टुकड़ा ${a} और ${b} दोनों में पूरा-पूरा आता है?`, `Which piece fits exactly into both ${a} and ${b}?`),
    scene: rows(both),
    answer: { kind: "choice", options: random(seed).shuffle([size, onlyA, onlyB]).map((parts) => same(`1/${parts}`)), right: `1/${size}` },
    slips: [only(onlyA, a, b), only(onlyB, b, a)],
    show: [{
      say: t(`1/${ad} को ${size / ad} में काटो और 1/${bd} को ${size / bd} में। दोनों में 1/${size} के टुकड़े बने।`, `Cut 1/${ad} into ${size / ad} and 1/${bd} into ${size / bd}. Both are now made of 1/${size}.`),
      scene: rows(fine, { cutFrom: both }),
    }],
  };
};

const THREES = [[1, 2, 2, 3, 5, 6], [3, 8, 1, 2, 3, 4], [3, 10, 2, 5, 1, 2], [7, 12, 3, 4, 5, 6], [5, 8, 2, 3, 3, 4], [1, 3, 5, 12, 1, 4]] as const;
const most = (seed: number, [an, ad, bn, bd, cn, cd]: (typeof THREES)[number]): Question => {
  const three = random(seed).shuffle([fraction(an, ad), fraction(bn, bd), fraction(cn, cd)]);
  const big = [...three].sort(order)[2];
  const fine = matched(three);
  const counts = fine.map(({ n }) => n);
  return {
    ask: t("इनमें सबसे ज़्यादा कौन है?", "Which of these is the most?"),
    answer: { kind: "choice", options: three.map((value) => same(show(value))), right: show(big) },
    slips: three.filter((value) => value !== big).map((value) => ({ value: show(value), say: misread(value, big, CUT_ALL) })),
    show: [
      { say: t("हिस्से अलग नाप के हैं, इसलिए अभी गिन नहीं सकते।", "The parts are different sizes, so we cannot count them yet."), scene: rows(three) },
      { say: t(`सबको 1/${fine[0].d} के हिस्सों से बनाओ: ${counts[0]}, ${counts[1]} और ${counts[2]}। ${show(big)} सबसे ज़्यादा है।`, `Make them all out of 1/${fine[0].d}: ${counts[0]}, ${counts[1]} and ${counts[2]}. ${show(big)} is the most.`), scene: rows(fine, { cutFrom: three }) },
    ],
  };
};

/* ---------------------------------------------------------------- idea */

export const compare: Idea = {
  id: "compare",
  title: t("कौन ज़्यादा है?", "Which is more?"),
  gist: t("दोनों को एक ही नाप के हिस्सों में काटो, फिर गिनो।", "Cut both into parts of the same size, then count."),
  cover: stack(threeQuarters, twoThirds),
  build: tasks([
    {
      say: t("एक पट्टी से 3 हिस्से लेने हैं। किससे ज़्यादा मिलेगा: 3/4 या 3/8?", "Take 3 parts from one bar. Which bar gives you more: 3/4 or 3/8?"),
      scene: ([row]) => (row ? piled([threeQuarters, threeEighths], [0, 1]) : rows([fraction(4, 4), fraction(8, 8)], { names: [], tap: more })),
      notice: ([row]) => (row === more(0) ? null : t("8 बड़ी संख्या है, पर 1/8 का हिस्सा छोटा है। 3 छोटे हिस्से कम होते हैं।", "8 is a bigger number, but a part of 1/8 is small. 3 small parts make less.")),
    },
    {
      say: t("3/4 ज़्यादा है, उसके हिस्से बड़े हैं। अब 3/8 और 5/8 में कौन ज़्यादा है?", "3/4 is more, because its parts are bigger. Now which is more, 3/8 or 5/8?"),
      scene: ([row]) => (row ? piled([threeQuarters, threeEighths, fiveEighths], [2, 1]) : rows([threeQuarters, threeEighths, fiveEighths], { tap: (index) => (index === 0 ? undefined : more(index)) })),
      notice: ([row]) => (row === more(2) ? null : t("यहाँ सारे हिस्से 1/8 के हैं। नाप एक है, इसलिए बस गिनो।", "Here all the parts are 1/8. They are the same size, so just count.")),
    },
    {
      say: t("3/4 और 2/3 के हिस्से अलग नाप के हैं। कौन-सा टुकड़ा दोनों में पूरा-पूरा आएगा?", "3/4 and 2/3 have parts of different sizes. Which piece fits exactly into both?"),
      scene: ([fit]) => {
        if (fit) return tried(Number(fit.split(":")[1]));
        const both = rows(LAST_PAIR, { z: FAR });
        return { blocks: [...both.blocks, ...loose.blocks], labels: [...both.labels!, ...loose.labels!] };
      },
      notice: ([fit]) => (fit === "fit:12" ? null : fit === "fit:6"
        ? t("1/6 के टुकड़े 2/3 में पूरे आ गए, पर 3/4 में थोड़ी जगह बची।", "Pieces of 1/6 fit 2/3, but on 3/4 a bit is left uncovered.")
        : t("1/8 के टुकड़े 3/4 में पूरे आ गए, पर 2/3 में थोड़ी जगह बची।", "Pieces of 1/8 fit 3/4, but on 2/3 a bit is left uncovered.")),
    },
    {
      say: t("दोनों में 1/12 के टुकड़े हैं: 9/12 और 8/12। अब कौन ज़्यादा है?", "Both are made of 1/12 now: 9/12 and 8/12. Which is more?"),
      scene: ([row]) => (row ? piled(TWELFTHS, [0, 1]) : rows(TWELFTHS, { cutFrom: LAST_PAIR, tap: more })),
      notice: ([row]) => (row === more(0) ? null : t("सारे टुकड़े एक नाप के हैं। गिनो: 9 ज़्यादा है या 8?", "All the pieces are the same size. Count: is 9 more, or 8?")),
    },
  ], {
    say: t("9 टुकड़े 8 से ज़्यादा हैं, इसलिए 3/4 > 2/3।", "9 pieces are more than 8, so 3/4 > 2/3."),
    scene: piled(TWELFTHS, [0, 1]),
  }),
  why: [
    { say: t("हिस्से एक नाप के हैं, इसलिए बस गिनो: 5/8 > 3/8।", "The parts are the same size, so just count: 5/8 > 3/8."), scene: rows([fiveEighths, threeEighths]) },
    { say: t("गिनती एक है, इसलिए हिस्से की नाप देखो: 3/4 > 3/8।", "The count is the same, so look at the size of a part: 3/4 > 3/8."), scene: rows([threeQuarters, threeEighths]) },
    { say: t("गिनती और नाप दोनों अलग हों, तो एक ही नाप में काटो और गिनो: 9/12 > 8/12।", "If count and size are both different, cut to one size and count: 9/12 > 8/12."), scene: rows(TWELFTHS) },
    { say: t("5/8 आधे से ज़्यादा है और 3/7 आधे से कम। इसलिए 5/8 > 3/7, काटना नहीं पड़ा।", "5/8 is more than half and 3/7 is less. So 5/8 > 3/7, and nothing had to be cut."), scene: stack(fiveEighths, fraction(1, 2), fraction(3, 7)) },
  ],
  question(seed) {
    const turn = Math.floor(seed / 5);
    const of = <T>(list: readonly T[], nth = turn) => list[nth % list.length];
    switch (seed % 5) {
      case 0: return which(of(EASY));
      case 1: return overHalf(of([8, 6, 7, 10, 5, 12, 9]));
      case 2: return sign(of(SIGNS));
      case 3: return word(of(CUT, turn + 4), turn % 2 === 1);
      default: return turn % 2 === 0 ? fits(seed, of(FITS, turn / 2)) : most(seed, of(THREES, (turn - 1) / 2));
    }
  },
};
