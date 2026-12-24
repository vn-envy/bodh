import { BAR, HIGH, ON_TRAY, bar, rowZ, tray, trays, type Block, type Label, type Scene } from "../blocks.ts";
import { fraction } from "../fraction.ts";
import { tasks, type Frame, type Idea, type Question } from "../lesson.ts";
import { random } from "../random.ts";
import { t, type Text } from "../text.ts";
import { labelled, scene } from "./kit.ts";

/** Numbers to choose from, lying in front of the blocks. */
const tiles = (tags: readonly string[], z: number) => tags.map((tag, index): Block => ({
  id: `tile-${tag}`, at: [(index - (tags.length - 1) / 2) * 3.6, 0.3, z], size: [2.8, 0.6, 3.4], tone: "pick", tag, tap: tag,
}));

const count = (text: string, z: number): Label => ({ id: `count-${z}`, at: [-BAR / 2 - 1.4, HIGH, z], text });

/** Whole bars, with pieces of 1/`size` lying end to end on the first `full` of them. */
const covered = (bars: number, size: number, full = bars, from?: string): Block[] => Array.from({ length: bars }, (_, row) => [
  tray(`t${row}`, rowZ(row, bars)),
  ...bar({ id: `w${row}`, y: ON_TRAY, z: rowZ(row, bars) }),
  ...(row < full ? bar({ id: `c${size}-${row}`, parts: size, y: ON_TRAY + HIGH, z: rowZ(row, bars), named: size <= 8, from }) : []),
]).flat();

/** The same bars with a running count beside them. */
const counted = (bars: number, size: number): Scene => labelled(scene(covered(bars, size)), ...Array.from({ length: bars }, (_, row) => count(`${(row + 1) * size}`, rowZ(row, bars))));

/** Two piles of quarters, more than enough; the ones taken lie on the bar in front. */
const laying = (picked: readonly string[]): Block[] => [0, 1, 2, 3, 4, 5].flatMap((piece) => {
  const slot = picked.indexOf(`lay:${piece}`);
  const above = piece < 2 || picked.includes(`lay:${piece - 2}`);
  return bar(slot < 0
    ? { id: `q${piece}`, parts: 4, take: 1, left: piece % 2 ? 0.6 : -3.6, y: (2 - Math.floor(piece / 2)) * HIGH, z: -5.4, named: true }
    : { id: `q${piece}`, parts: 4, take: 1, left: -BAR / 2 + (BAR / 4) * slot, y: ON_TRAY + HIGH, z: 1.6, named: true })
    .map((block) => ({ ...block, tap: slot < 0 && above ? `lay:${piece}` : undefined }));
});

/** Whole bars with a single piece laid at the start of the first one. */
const started = (bars: number, size: number): Block[] => [...covered(bars, size, 0), ...bar({ id: `c${size}-0`, parts: size, take: 1, y: ON_TRAY + HIGH, z: rowZ(0, bars), named: true })];

/* ------------------------------------------------------------- questions */

const worked = (n: number, d: number): Frame[] => [
  { say: t(`एक पूरे में 1/${d} के ${d} टुकड़े आते हैं।`, `${d} pieces of 1/${d} fit in one whole.`), scene: counted(1, d) },
  { say: t(`${n} पूरों में ${n} × ${d} = ${n * d} टुकड़े आते हैं। यानी ${n} ÷ 1/${d} = ${n * d}।`, `In ${n} wholes, ${n} × ${d} = ${n * d} pieces fit. So ${n} ÷ 1/${d} = ${n * d}.`), scene: counted(n, d) },
];
const onlyOne = (n: number, d: number) => ({ value: fraction(d), say: t(`${d} टुकड़े तो सिर्फ़ 1 पूरे में आए। यहाँ ${n} पूरे हैं।`, `${d} pieces fit in just 1 whole. There are ${n} wholes here.`) });
const added = (n: number, d: number) => ({ value: fraction(n + d), say: t(`${n} और ${d} जोड़ने नहीं हैं। हरेक पूरे में ${d} टुकड़े आते हैं, और पूरे ${n} हैं।`, `Do not add ${n} and ${d}. Each whole holds ${d} pieces, and there are ${n} wholes.`) });
const divided = (n: number, d: number) => ({ kind: "divide" as const, a: fraction(n), b: fraction(1, d) });

const SIZES = [[2, 4, 8], [2, 3, 6], [3, 5, 8], [2, 4, 5], [3, 4, 6], [2, 6, 8]] as const;
const spot = (sizes: readonly number[], fewest: boolean, shuffle: <T>(items: readonly T[]) => T[]): Question => {
  const rows = shuffle(sizes);
  const right = fewest ? sizes[0] : sizes[2];
  return {
    ask: fewest
      ? t("एक पूरी ट्रे भरनी है। कौन-सा टुकड़ा सबसे कम बार आएगा?", "We want to fill one whole tray. Which piece fits the fewest times?")
      : t("एक पूरी ट्रे भरनी है। कौन-सा टुकड़ा सबसे ज़्यादा बार आएगा?", "We want to fill one whole tray. Which piece fits the most times?"),
    scene: scene(rows.flatMap((size, row) => [tray(`t${row}`, rowZ(row, 3)), ...bar({ id: `p${size}`, parts: size, take: 1, y: ON_TRAY, z: rowZ(row, 3), named: true, tap: () => `piece:${size}` })])),
    answer: { kind: "spot", right: `piece:${right}` },
    slips: sizes.filter((size) => size !== right).map((size) => ({
      value: `piece:${size}`,
      say: fewest
        ? t(`1/${size} से बड़ा टुकड़ा भी यहाँ है। बड़ा टुकड़ा कम बार आता है।`, `There is a piece here bigger than 1/${size}. A bigger piece fits fewer times.`)
        : t(`1/${size} से छोटा टुकड़ा भी यहाँ है। छोटा टुकड़ा ज़्यादा बार आता है।`, `There is a piece here smaller than 1/${size}. A smaller piece fits more times.`),
    })),
    show: [{
      say: fewest ? t(`तीनों ट्रे भरकर गिनो। सबसे कम 1/${right} के टुकड़े लगे।`, `Fill all three trays and count. 1/${right} fits the fewest times.`) : t(`तीनों ट्रे भरकर गिनो। सबसे ज़्यादा 1/${right} के टुकड़े लगे।`, `Fill all three trays and count. 1/${right} fits the most times.`),
      scene: labelled(scene(rows.flatMap((size, row) => [tray(`t${row}`, rowZ(row, 3)), ...bar({ id: `p${size}`, parts: size, y: ON_TRAY, z: rowZ(row, 3), named: size <= 8 })])), ...rows.map((size, row) => count(`${size}`, rowZ(row, 3)))),
    }],
  };
};

const FIT = [[2, 3], [2, 4], [3, 3], [2, 5], [3, 2], [3, 5], [2, 6]] as const;
const fit = ([n, d]: readonly [number, number]): Question => ({
  problem: divided(n, d),
  ask: t(`इन ${n} पट्टियों पर 1/${d} के कितने टुकड़े आएँगे?`, `How many pieces of 1/${d} fit on these ${n} bars?`),
  scene: scene(started(n, d)),
  answer: { kind: "amount", value: fraction(n * d), boxes: "whole" },
  slips: [onlyOne(n, d), added(n, d)],
  show: worked(n, d),
});

type Story = readonly [n: number, d: number, ask: Text];
const STORIES: readonly Story[] = [
  [3, 4, t("3 लीटर लस्सी है। हरेक गिलास में 1/4 लीटर आती है। कितने गिलास भरेंगे?", "There are 3 litres of lassi. Each glass holds 1/4 litre. How many glasses can be filled?")],
  [2, 5, t("2 मीटर रिबन है। रिबन के एक फूल में 1/5 मीटर लगता है। कितने फूल बनेंगे?", "There are 2 metres of ribbon. One ribbon flower takes 1/5 metre. How many flowers can be made?")],
  [4, 2, t("4 किलो आलू हैं। हरेक थैली में 1/2 किलो भरना है। कितनी थैलियाँ चाहिए?", "There are 4 kg of potatoes. Each bag holds 1/2 kg. How many bags are needed?")],
  [2, 8, t("2 किलो दाल है। हरेक पैकेट में 1/8 किलो भरनी है। कितने पैकेट बनेंगे?", "There are 2 kg of dal. Each packet holds 1/8 kg. How many packets can be made?")],
  [4, 3, t("चिक्की की 4 पट्टियाँ हैं। एक बच्चे को 1/3 पट्टी देनी है। कितने बच्चों को मिलेगी?", "There are 4 bars of chikki. One child gets 1/3 of a bar. How many children can get some?")],
  [3, 10, t("3 मीटर धागा है। एक राखी में 1/10 मीटर लगता है। कितनी राखियाँ बनेंगी?", "There are 3 metres of thread. One rakhi takes 1/10 metre. How many rakhis can be made?")],
  [2, 4, t("2 घंटे का समय है। एक खेल 1/4 घंटे चलता है। कितने खेल हो सकते हैं?", "There are 2 hours to play. One game takes 1/4 hour. How many games fit in?")],
];
const story = ([n, d, ask]: Story): Question => ({
  problem: divided(n, d), ask,
  answer: { kind: "amount", value: fraction(n * d), boxes: "whole" },
  slips: [onlyOne(n, d), added(n, d)],
  show: worked(n, d),
});

const SAME_NUMBERS = [[3, 4], [2, 5], [3, 2], [4, 5], [2, 8], [4, 3]] as const;
const which = ([n, d]: readonly [number, number], shuffle: <T>(items: readonly T[]) => T[]): Question => ({
  ask: t(`कौन-सा सवाल ${n} ÷ 1/${d} है?`, `Which question is ${n} ÷ 1/${d}?`),
  answer: {
    kind: "choice", right: "fit",
    options: shuffle([
      { id: "fit", label: t(`${n} मीटर रिबन से 1/${d} मीटर के कितने टुकड़े बनेंगे?`, `How many pieces of 1/${d} metre can you cut from ${n} metres of ribbon?`) },
      { id: "share", label: t(`${n} मीटर रिबन ${d} बच्चों में बराबर बाँटो। हरेक को कितना मिलेगा?`, `Share ${n} metres of ribbon equally among ${d} children. How much does each get?`) },
      { id: "part", label: t(`${n} मीटर रिबन का 1/${d} कितना है?`, `How much is 1/${d} of ${n} metres of ribbon?`) },
    ]),
  },
  slips: [
    { value: "share", say: t(`यह ${n} ÷ ${d} है: ${d} में बाँटना। ${n} ÷ 1/${d} पूछता है कि 1/${d} कितनी बार आता है।`, `That is ${n} ÷ ${d}: sharing into ${d}. ${n} ÷ 1/${d} asks how many times 1/${d} fits.`) },
    { value: "part", say: t(`यह 1/${d} × ${n} है: एक हिस्सा लेना। ${n} ÷ 1/${d} पूछता है कि 1/${d} कितनी बार आता है।`, `That is 1/${d} × ${n}: taking a part. ${n} ÷ 1/${d} asks how many times 1/${d} fits.`) },
  ],
  show: worked(n, d),
});

const BARE = [[2, 6], [3, 5], [4, 5], [3, 6], [4, 6], [3, 8], [2, 10]] as const;
const bare = ([n, d]: readonly [number, number]): Question => ({
  problem: divided(n, d),
  ask: t(`${n} ÷ 1/${d} = ?`, `${n} ÷ 1/${d} = ?`),
  answer: { kind: "amount", value: fraction(n * d), boxes: "mixed" },
  slips: [
    { value: fraction(n, d), say: t(`${n}/${d} तो 1 से भी कम है। गिनो कि ${n} में 1/${d} कितनी बार आता है।`, `${n}/${d} is less than 1. Count how many times 1/${d} fits in ${n}.`) },
    onlyOne(n, d), added(n, d),
    ...Array.from({ length: n }, (_, less) => ({ value: fraction(less + 1), say: t(`सिर्फ़ 1 पूरे में ही 1/${d} के ${d} टुकड़े आ जाते हैं। जवाब इससे ज़्यादा होगा।`, `Just 1 whole already holds ${d} pieces of 1/${d}. The answer must be more than that.`) })),
  ],
  show: worked(n, d),
});

/* ------------------------------------------------------------------ idea */

export const howManyFit: Idea = {
  id: "how-many-fit",
  title: t("कितने टुकड़े आएँगे?", "How many fit?"),
  gist: t("3 ÷ 1/4 पूछता है: 3 में 1/4 कितनी बार आता है? 12 बार।", "3 ÷ 1/4 asks how many times 1/4 fits in 3. It fits 12 times."),
  cover: scene(covered(1, 4).map((block) => (block.id === "c4-0-3" ? { ...block, at: [block.at[0], block.at[1] + 1.6, block.at[2]] as const } : block))),
  build: tasks([
    {
      say: t("एक पूरी पट्टी पर 1/4 के कितने टुकड़े आएँगे? ढेर से उठाकर रखो।", "How many pieces of 1/4 fit on one whole bar? Lay them on it."),
      scene: (picked) => scene(tray("t0", 1.6), bar({ id: "w0", y: ON_TRAY, z: 1.6 }), laying(picked)),
      need: 4,
    },
    {
      say: t("1 पट्टी पर 4 आए। 3 पट्टियों पर कितने आएँगे?", "4 fit on 1 bar. How many fit on 3 bars?"),
      scene: ([number]) => (number ? counted(3, 4) : scene(covered(3, 4, 1, "q"), tiles(["4", "7", "12"], 10))),
      notice: ([number]) => (number === "12" ? null : number === "4"
        ? t("4 तो सिर्फ़ 1 पट्टी पर आए। तीनों पट्टियों पर गिनो।", "4 fit on just 1 bar. Count on all three bars.")
        : t("हरेक पट्टी पर 4 आते हैं। गिनो: 4, 8, फिर?", "Every bar holds 4. Count on: 4, 8, then?")),
    },
    {
      say: t("3 पट्टियों पर 1/4 के 12 टुकड़े आए। इसे लिखते हैं 3 ÷ 1/4 = 12।", "12 pieces of 1/4 fit on 3 bars. We write 3 ÷ 1/4 = 12."),
      scene: () => counted(3, 4),
      button: t("अब बड़ा टुकड़ा लो", "Now try a bigger piece"),
    },
    {
      say: t("अब टुकड़ा 1/2 का है। 3 पट्टियों पर ऐसे कितने आएँगे?", "Now the piece is 1/2. How many of these fit on 3 bars?"),
      scene: ([number]) => (number ? counted(3, 2) : scene(started(3, 2), tiles(["6", "12", "24"], 10))),
      notice: ([number]) => (number === "6" ? null : number === "12"
        ? t("12 तो 1/4 के टुकड़े थे। 1/2 का टुकड़ा उससे बड़ा है।", "12 was for pieces of 1/4. A piece of 1/2 is bigger.")
        : t("टुकड़ा बड़ा हो, तो कम टुकड़े आते हैं, ज़्यादा नहीं।", "When the piece is bigger, fewer fit, not more.")),
    },
  ], {
    say: t("बड़ा टुकड़ा कम बार आता है: 3 ÷ 1/2 = 6।", "A bigger piece fits fewer times: 3 ÷ 1/2 = 6."),
    scene: counted(3, 2),
  }),
  why: [
    { say: t("1 पट्टी में 1/4 के 4 टुकड़े आते हैं: 1 ÷ 1/4 = 4।", "4 pieces of 1/4 fit in 1 bar: 1 ÷ 1/4 = 4."), scene: counted(1, 4) },
    { say: t("3 पट्टियों में 3 × 4 = 12 आते हैं, इसलिए 3 ÷ 1/4 = 12।", "3 bars hold 3 × 4 = 12 of them, so 3 ÷ 1/4 = 12."), scene: counted(3, 4) },
    {
      say: t("टुकड़ा जितना छोटा, उतने ज़्यादा आते हैं। गिनो: 2, 3, 6।", "The smaller the piece, the more fit. Count them: 2, 3, 6."),
      scene: labelled(scene([2, 3, 6].flatMap((size, row) => [tray(`t${row}`, rowZ(row, 3)), ...bar({ id: `p${size}`, parts: size, y: ON_TRAY, z: rowZ(row, 3), named: true })])), ...[2, 3, 6].map((size, row) => count(`${size}`, rowZ(row, 3)))),
    },
    { say: t("जाँचो: 1/4 के 12 टुकड़े मिलाओ, तो फिर 3 पूरे बनते हैं।", "Check: put 12 pieces of 1/4 together, and they make 3 wholes again."), scene: scene(trays("w", 4, 12, { named: true })) },
  ],
  question(seed) {
    const { shuffle } = random(seed);
    const turn = Math.floor(seed / 5);
    const next = <T>(list: readonly T[]) => list[turn % list.length];
    switch (seed % 5) {
      case 0: return spot(next(SIZES), turn % 2 === 1, shuffle);
      case 1: return fit(next(FIT));
      case 2: return story(next(STORIES));
      case 3: return which(next(SAME_NUMBERS), shuffle);
      default: return bare(next(BARE));
    }
  },
};
