import { BAR, HIGH, ON_TRAY, balls, bar, length, tray, type Block, type Scene } from "../blocks.ts";
import { fraction } from "../fraction.ts";
import { tasks, type Idea, type Question } from "../lesson.ts";
import { random } from "../random.ts";
import { t } from "../text.ts";

const scene = (...blocks: readonly (Block | readonly Block[])[]): Scene => ({ blocks: blocks.flat() });

/** Two pieces of the bar, cut at a share of its length. */
const pieces = (share: number, gap = 0.5): [Block, Block] => [
  { ...length("left", share, { y: ON_TRAY, left: -BAR / 2 - gap / 2, tone: "d2" }), from: "bar" },
  { ...length("right", 1 - share, { y: ON_TRAY, left: -BAR / 2 + BAR * share + gap / 2, tone: "d2" }), from: "bar" },
];

/** The right piece laid on the left one, their left ends together. */
const stacked = (share: number): [Block, Block] => {
  const [left, right] = pieces(share);
  return [left, { ...right, at: [left.at[0] - left.size[0] / 2 + right.size[0] / 2, left.at[1] + HIGH, 0] }];
};

const CUTS = [1 / 3, 1 / 2, 3 / 4];
const mark = (share: number): Block => ({ id: `cut-${share}`, at: [-BAR / 2 + BAR * share, ON_TRAY + HIGH + 0.45, 0], size: [0.34, 0.9, 3.5], tone: "mark", tap: `${share}` });
const whole = bar({ id: "bar", y: ON_TRAY });
const halves = () => pieces(1 / 2).map((block) => ({ ...block, tag: "1/2" }));

const share = (total: number): Question => ({
  problem: { kind: "of", a: fraction(1, 2), n: total },
  ask: t(`दो दोस्त ${total} लड्डू बराबर बाँटते हैं। हर एक को कितने मिले?`, `Two friends share ${total} laddoos equally. How many does each get?`),
  scene: scene(balls("b", 1, total)),
  answer: { kind: "amount", value: fraction(total / 2), boxes: "whole" },
  slips: [
    { value: fraction(total), say: t("यह तो सारे लड्डू हैं। इन्हें दो बराबर ढेरों में बाँटो।", "That is all of them. Share them into two equal piles.") },
    { value: fraction(2), say: t("2 दोस्त हैं। हमें एक दोस्त के लड्डू गिनने हैं।", "There are 2 friends. Count the laddoos one friend gets.") },
  ],
  show: [
    { say: t("बारी-बारी से बाँटो, ताकि दो बराबर ढेर बनें।", "Deal them out one by one into two equal piles."), scene: scene(balls("b", 2, total / 2)) },
    { say: t(`एक ढेर आधा है: ${total / 2}।`, `One pile is half: ${total / 2}.`), scene: scene(balls("b", 2, total / 2, { taken: 1 })) },
  ],
});

const fair = (seed: number): Question => {
  const { shuffle, pick } = random(seed);
  const shares = shuffle([1 / 2, pick([1 / 3, 0.4]), pick([0.62, 3 / 4])]);
  const letters = ["A", "B", "C"];
  const right = letters[shares.indexOf(1 / 2)];
  const row = (index: number): Block[] => {
    const z = (index - 1) * 4.4;
    return [tray(`t${index}`, z), ...pieces(shares[index], 0.24).map((block) => ({ ...block, id: `${letters[index]}-${block.id}`, from: undefined, at: [block.at[0], block.at[1], z] as const }))];
  };
  const picture: Scene = { blocks: [0, 1, 2].flatMap(row), labels: letters.map((text, index) => ({ id: text, at: [-BAR / 2 - 1.4, 0.6, (index - 1) * 4.4] as const, text })) };
  return {
    ask: t("कौन-सी पट्टी आधी-आधी कटी है?", "Which bar is cut into halves?"),
    scene: picture,
    answer: { kind: "choice", options: letters.map((id) => ({ id, label: t(id, id) })), right },
    slips: letters.filter((id) => id !== right).map((value) => ({ value, say: t("इसमें दो टुकड़े हैं, पर एक लंबा है। आधे हमेशा बराबर होते हैं।", "It has two pieces, but one is longer. Halves are always equal.") })),
    show: [{ say: t(`${right} के टुकड़े एक के ऊपर एक रखो, तो ठीक बराबर बैठते हैं।`, `Put one piece of ${right} on the other and they match exactly.`), scene: scene(tray("t"), stacked(1 / 2)) }],
  };
};

export const half: Idea = {
  id: "half",
  title: t("आधा", "Half"),
  gist: t("दो बराबर हिस्से करो, तो हर हिस्सा आधा है।", "Cut something into two equal parts, and each part is a half."),
  cover: scene(tray("t"), halves()),
  build: tasks([
    {
      say: t("दो दोस्तों को यह पट्टी बराबर बाँटनी है। कहाँ काटना है?", "Two friends want to share this bar fairly. Where will you cut it?"),
      scene: ([cut]) => scene(tray("t"), cut ? stacked(Number(cut)) : [...whole, ...CUTS.map(mark)]),
      notice: ([cut]) => Number(cut) === 1 / 2 ? null : t("एक को दूसरे पर रखा, तो एक लंबा निकला। यह बराबर नहीं हुआ।", "Put one on the other, and one sticks out. That is not fair."),
    },
    {
      say: t("क्या ये सच में बराबर हैं? एक टुकड़ा उठाकर दूसरे पर रखो।", "Are they really equal? Lift one piece onto the other."),
      scene: () => scene(tray("t"), pieces(1 / 2).map((block, index) => index === 1 ? { ...block, tap: "lift" } : block)),
    },
  ], {
    say: t("ठीक बराबर! हर टुकड़ा आधा है। इसे 1/2 लिखते हैं।", "They match exactly! Each piece is a half. We write 1/2."),
    scene: scene(tray("t"), stacked(1 / 2).map((block) => ({ ...block, tag: "1/2" }))),
  }),
  why: [
    { say: t("आधे का मतलब सिर्फ़ दो टुकड़े नहीं है।", "Half does not just mean two pieces."), scene: scene(tray("t"), pieces(3 / 4)) },
    { say: t("दोनों टुकड़े बराबर होने चाहिए।", "The two pieces must be equal."), scene: scene(tray("t"), halves()) },
    { say: t("लड्डुओं का भी आधा होता है: दो बराबर ढेर।", "A group has a half too: two equal piles."), scene: scene(balls("b", 2, 4, { taken: 1 })) },
  ],
  question(seed) {
    return seed % 2 === 0 ? fair(seed) : share(random(seed).pick([4, 6, 8, 10, 12, 14, 16]));
  },
};
