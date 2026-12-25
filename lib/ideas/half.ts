import { BAR, HIGH, ON_TRAY, balls, bar, length, rowZ, tray, type Block } from "../blocks.ts";
import { fraction } from "../fraction.ts";
import { tasks, type Idea, type Question } from "../lesson.ts";
import { random } from "../random.ts";
import { t, type Text } from "../text.ts";
import { blade, same, scene, tagged } from "./kit.ts";

/** Two pieces of the bar, cut at a share of its length. */
const pieces = (share: number, gap = 0.5): [Block, Block] => [
  { ...length("left", share, { y: ON_TRAY, left: -BAR / 2 - gap / 2, tone: "d2" }), from: "bar" },
  { ...length("right", 1 - share, { y: ON_TRAY, left: -BAR / 2 + BAR * share + gap / 2, tone: "d2" }), from: "bar" },
];

/** The shorter piece laid on the longer one, their left ends together, so any difference sticks out at one end. */
const stacked = (share: number): [Block, Block] => {
  const both = pieces(share);
  const [under, over] = both[1].size[0] > both[0].size[0] ? [both[1], both[0]] : both;
  const at = (block: Block, y: number): Block => ({ ...block, at: [-BAR / 2 + block.size[0] / 2, y + HIGH / 2, 0] });
  return [at(under, ON_TRAY), at(over, ON_TRAY + HIGH)];
};

const CUTS = [4, 6, 9];
const cutAt = (action: string) => Number(action.split(":")[1]) / BAR;
const whole = bar({ id: "bar", y: ON_TRAY });
const named = (blocks: readonly Block[]) => tagged(blocks, "1/2");

/* ------------------------------------------------------------- questions */

const dealt = (total: number) => [
  { say: t("बारी-बारी से बाँटो, ताकि दो बराबर ढेर बनें।", "Deal them out one by one into two equal piles."), scene: scene(balls("b", 2, total / 2)) },
  { say: t(`एक ढेर आधा है: ${total / 2}।`, `One pile is half: ${total / 2}.`), scene: scene(balls("b", 2, total / 2, { taken: 1 })) },
];

/** Never 4: there "half is 2" would be right for the wrong reason. */
const share = (total: number): Question => ({
  problem: { kind: "of", a: fraction(1, 2), n: total },
  ask: t(`दो दोस्त ${total} लड्डू बराबर बाँटते हैं। हरेक को कितने मिले?`, `Two friends share ${total} laddoos equally. How many does each get?`),
  scene: scene(balls("b", 1, total)),
  answer: { kind: "amount", value: fraction(total / 2), boxes: "whole" },
  slips: [
    { value: fraction(total), say: t("यह तो सारे लड्डू हैं। इन्हें दो बराबर ढेरों में बाँटो।", "That is all of them. Share them into two equal piles.") },
    { value: fraction(2), say: t("2 दोस्त हैं। गिनो कि एक दोस्त को कितने लड्डू मिले।", "There are 2 friends. Count the laddoos one friend gets.") },
  ],
  show: dealt(total),
});

const double = (each: number): Question => ({
  problem: { kind: "multiply", a: fraction(2), b: fraction(each) },
  ask: t(`एक रिबन का आधा ${each} सेंटीमीटर है। पूरा रिबन कितना लंबा है?`, `Half of a ribbon is ${each} centimetres. How long is the whole ribbon?`),
  answer: { kind: "amount", value: fraction(2 * each), boxes: "whole" },
  slips: [{ value: fraction(each), say: t(`${each} तो आधा है। दूसरा आधा भी जोड़ो।`, `${each} is only one half. Add the other half too.`) }],
  show: [{ say: t(`दोनों आधे बराबर हैं: ${each} और ${each} मिलकर ${2 * each}।`, `Both halves are equal: ${each} and ${each} make ${2 * each}.`), scene: scene(tray("t"), tagged(pieces(1 / 2, 0.14), `${each}`)) }],
});

const TAKEN = [
  t("एक पट्टी का आधा हिस्सा हट गया। कितनी पट्टी बची?", "Half of a bar is taken away. How much of the bar is left?"),
  t("आधी चिक्की खा ली गई। कितनी चिक्की बची?", "Half of a bar of chikki was eaten. How much of the bar is left?"),
  t("रिबन का आधा हिस्सा कट गया। कितना रिबन बचा?", "Half of a ribbon was cut off. How much of the ribbon is left?"),
];

const left = (ask: Text): Question => ({
  problem: { kind: "subtract", a: fraction(1), b: fraction(1, 2) },
  ask,
  scene: scene(tray("t"), pieces(1 / 2, 0.14).map((block, index) => (index === 0 ? { ...block, look: "ghost" as const } : block))),
  answer: { kind: "amount", value: fraction(1, 2), boxes: "fraction" },
  slips: [{ value: fraction(1), say: t("एक टुकड़ा बचा है, पर वह पूरी पट्टी नहीं है। दोनों टुकड़े बराबर थे।", "One piece is left, but it is not a whole bar. The two pieces were equal.") }],
  show: [{ say: t("दोनों हिस्से बराबर थे, इसलिए बचा हुआ भी 1/2 है।", "The two parts were equal, so what is left is 1/2 too."), scene: scene(tray("t"), named(stacked(1 / 2))) }],
});

type Cut = Readonly<{ at: readonly number[]; no: ReturnType<typeof t> | null }>;
const TWO_UNEQUAL = t("इसमें दो टुकड़े हैं, पर एक लंबा है। आधे हमेशा बराबर होते हैं।", "It has two pieces, but one is longer. Halves are always equal.");
const THREE_EQUAL = t("ये टुकड़े बराबर हैं, पर गिनो: आधे के लिए ठीक दो चाहिए।", "These pieces are equal, but count them: halves need exactly two.");

const which = (seed: number): Question => {
  const { shuffle, pick } = random(seed);
  const cuts = shuffle<Cut>([{ at: [6], no: null }, { at: [pick([4, 4.8, 7.4, 9])], no: TWO_UNEQUAL }, { at: [4, 8], no: THREE_EQUAL }]);
  const letters = ["A", "B", "C"];
  const right = letters[cuts.findIndex(({ no }) => no === null)];
  const row = ({ at }: Cut, index: number): Block[] => {
    const ends = [0, ...at, BAR];
    const z = rowZ(index, 3);
    return [tray(`t${index}`, z), ...ends.slice(1).map((end, piece) => ({ ...length(`${letters[index]}${piece}`, (end - ends[piece] - 0.2) / BAR, { left: -BAR / 2 + ends[piece] + 0.1, y: ON_TRAY, z, tone: "d2" as const }) }))];
  };
  return {
    ask: t("कौन-सी पट्टी आधी-आधी कटी है?", "Which bar is cut into halves?"),
    scene: { blocks: cuts.flatMap(row), labels: letters.map((text, index) => ({ id: text, at: [-BAR / 2 - 1.4, 0.6, rowZ(index, 3)] as const, text })) },
    answer: { kind: "choice", options: letters.map(same), right },
    slips: cuts.flatMap(({ no }, index) => (no ? [{ value: letters[index], say: no }] : [])),
    show: [{ say: t(`${right} के दोनों टुकड़े एक के ऊपर एक रखो। वे ठीक बराबर हैं।`, `Put the two pieces of ${right} one on the other. They match exactly.`), scene: scene(tray("t"), stacked(1 / 2)) }],
  };
};

/* ------------------------------------------------------------------ idea */

export const half: Idea = {
  id: "half",
  title: t("आधा", "Half"),
  gist: t("दो बराबर हिस्से करो, तो हरेक हिस्सा आधा है।", "Cut something into two equal parts, and each part is a half."),
  cover: scene(tray("t"), named(pieces(1 / 2))),
  build: tasks([
    {
      say: t("दो दोस्तों को यह पट्टी बराबर बाँटनी है। कहाँ काटना है?", "Two friends want to share this bar fairly. Where should we cut it?"),
      scene: ([cut]) => scene(tray("t"), cut ? stacked(cutAt(cut)) : [...whole, ...CUTS.map((at) => blade(at, `cut:${at}`))]),
      notice: ([cut]) => (cutAt(cut) === 1 / 2 ? null : t("एक को दूसरे पर रखा, तो एक लंबा निकला। यह बराबर नहीं हुआ।", "Put one on the other, and one sticks out. That is not fair.")),
    },
    {
      say: t("क्या ये सच में बराबर हैं? एक टुकड़ा उठाकर दूसरे पर रखो।", "Are they really equal? Lift one piece onto the other."),
      scene: () => scene(tray("t"), pieces(1 / 2).map((block) => ({ ...block, tap: "lift" }))),
    },
    {
      say: t("ठीक बराबर! हरेक टुकड़ा आधा है। इसे 1/2 लिखते हैं।", "They match exactly! Each piece is a half. We write 1/2."),
      scene: () => scene(tray("t"), named(stacked(1 / 2))),
      button: t("वापस जोड़ो", "Put them back together"),
    },
  ], {
    say: t("दो आधे मिलकर फिर एक पूरी पट्टी बन गए।", "Two halves make one whole bar again."),
    scene: scene(tray("t"), named(pieces(1 / 2, 0.14))),
  }),
  why: [
    { say: t("आधे का मतलब सिर्फ़ दो टुकड़े नहीं है। यहाँ एक बड़ा है।", "Half does not just mean two pieces. Here one is bigger."), scene: scene(tray("t"), pieces(3 / 4)) },
    { say: t("दोनों टुकड़े बराबर हों, तभी हरेक टुकड़ा आधा है।", "Only when the two pieces are equal is each one a half."), scene: scene(tray("t"), named(pieces(1 / 2))) },
    { say: t("लड्डुओं का भी आधा होता है: दो बराबर ढेर।", "A group has a half too: two equal piles."), scene: scene(balls("b", 2, 4, { taken: 1 })) },
  ],
  question(seed) {
    const { pick, int } = random(seed);
    switch (seed % 5) {
      case 0: case 3: return which(seed);
      case 1: return share(pick([6, 8, 10, 12, 14, 16, 18, 20]));
      case 2: return left(TAKEN[Math.floor(seed / 5) % TAKEN.length]);
      default: return double(int(3, 12));
    }
  },
};
