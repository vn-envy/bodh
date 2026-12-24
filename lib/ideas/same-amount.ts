import { BAR, HIGH, ON_TRAY, bar, rowZ, tray, type BarOptions, type Block, type Label, type Scene } from "../blocks.ts";
import { formatAsIs as show, fraction, withDenominator, type Fraction } from "../fraction.ts";
import { tasks, type Frame, type Idea, type Question, type Slip } from "../lesson.ts";
import { random } from "../random.ts";
import { t } from "../text.ts";
import { labelled, same, scene } from "./kit.ts";
import { numberLineOf, onLine } from "./number-line.ts";

/** An amount as equal parts of one bar; the parts that are not there are empty places. */
export const amount = ({ n, d }: Fraction, options: Partial<BarOptions> = {}) => bar({ id: `a${d}`, parts: d, y: ON_TRAY, named: d < 10, ...options })
  .map((block, index): Block => (index < n ? block : { ...block, look: "ghost", tag: undefined }));

/** Amounts laid on one another, longest first, left ends together. Names stand beside them, in turn near and far so they stay apart. */
export const pile = (layers: readonly Readonly<{ id: string; value: Fraction }>[]): Scene => labelled(
  scene(tray("t"), layers.flatMap(({ id, value: { n, d } }, layer) => bar({ id, parts: d, take: n, y: ON_TRAY + layer * HIGH, named: d < 10 && layer === layers.length - 1 }))),
  ...layers.map(({ value }, layer): Label => ({ id: `name${layer}`, at: [-BAR / 2 - (layer % 2 ? 2.7 : 1.2), ON_TRAY + (layer + 0.5) * HIGH, 1.8], text: show(value) })),
);
export const stack = (...values: readonly Fraction[]) => pile(values.map((value) => ({ id: `a${value.d}`, value })));

/* --------------------------------------------------------------- build */

const [twoThirds, fourSixths, sixNinths, eightTwelfths, threeQuarters] = [[2, 3], [4, 6], [6, 9], [8, 12], [3, 4]].map(([n, d]) => fraction(n, d));
const line = numberLineOf(1);

const THIRDS = [0, 1, 2];
const blade = (third: number): Block => ({ id: `blade${third}`, at: [-BAR / 2 + 4 * third + 2, HIGH + 0.45, -3], size: [0.34, 0.9, 3.5], tone: "mark", tap: `cut:${third}` });
const uncut = amount(twoThirds, { y: 0, z: -3 });
const cut = amount(fourSixths, { y: 0, z: -3 }).map((block, index): Block => ({ ...block, from: `a3-${Math.floor(index / 2)}`, tag: index === 3 ? undefined : block.tag }));

/** Three answers to choose from, in front of the bar; once one is chosen, only that one. */
const cards = (names: readonly string[], chosen: string | undefined) => names
  .map((name, index): Block => ({ id: name, at: [(index - 1) * 4, 0.2, 5.4], size: [2.4, 0.4, 2.9], tone: "pick", tag: name, tap: `name:${name}` }))
  .filter(({ tap }) => !chosen || tap === chosen);

const counted = (action: string) => Number(action.split(":")[1]);
const twoTrays = [tray("t", rowZ(0, 2)), tray("u", rowZ(1, 2))];

/** The parts of 8/12 joined in twos or threes: threes leave two small parts over. */
const joined = (by: number) => (by === 2 ? amount(fourSixths) : [...bar({ id: "a4", parts: 4, take: 2, y: ON_TRAY, named: true }), ...amount(eightTwelfths).slice(6)]);

/* ----------------------------------------------------------- questions */

/** Cutting every part of `a` into `k`, then checking by stacking. */
const recut = (a: Fraction, k: number): Frame[] => {
  const fine = withDenominator(a, a.d * k);
  return [
    { say: t(`यह ${show(a)} है। पूरी पट्टी में ${a.d} हिस्से हैं।`, `This is ${show(a)}. The whole bar has ${a.d} parts.`), scene: scene(tray("t"), amount(a)) },
    {
      say: t(`हरेक हिस्से को ${k} में काटो। ${a.n} से ${fine.n} हुए, और ${a.d} से ${fine.d}।`, `Cut every part into ${k}. So ${a.n} became ${fine.n}, and ${a.d} became ${fine.d}.`),
      scene: scene(tray("t"), amount(fine).map((block, index) => ({ ...block, from: `a${a.d}-${Math.floor(index / k)}` }))),
    },
    { say: t(`एक को दूसरे पर रखो: ${show(a)} = ${show(fine)}।`, `Put one on the other: ${show(a)} = ${show(fine)}.`), scene: stack(a, fine) },
  ];
};

/** Joining the parts of `fine` in groups of `k`. */
const join = (fine: Fraction, k: number): Frame[] => {
  const a = fraction(fine.n / k, fine.d / k);
  return [
    { say: t(`यह ${show(fine)} है। पूरी पट्टी में ${fine.d} हिस्से हैं।`, `This is ${show(fine)}. The whole bar has ${fine.d} parts.`), scene: scene(tray("t"), amount(fine)) },
    {
      say: t(`${k}-${k} हिस्से जोड़कर एक बनाओ। ${fine.n} से ${a.n} हुए, और ${fine.d} से ${a.d}।`, `Join them ${k} by ${k}. So ${fine.n} became ${a.n}, and ${fine.d} became ${a.d}.`),
      scene: scene(tray("t"), amount(a).map((block) => ({ ...block, from: `a${fine.d}` }))),
    },
  ];
};

const TAKES = [[1, 2, 3], [2, 3, 2], [3, 4, 2], [1, 2, 5], [2, 3, 3], [2, 5, 2], [3, 4, 3], [2, 3, 4], [3, 5, 2]] as const;
const take = ([n, d, k]: (typeof TAKES)[number]): Question => {
  const a = fraction(n, d);
  return {
    problem: { kind: "rename", a, d: d * k },
    ask: t(`इस पट्टी में ${d * k} बराबर हिस्से हैं। पट्टी का ${show(a)} उठाओ।`, `This bar has ${d * k} equal parts. Take ${show(a)} of the bar.`),
    scene: scene(tray("t"), bar({ id: "b", parts: d * k, y: ON_TRAY, tap: (index) => `take:${index}` })),
    answer: { kind: "take", count: n * k },
    show: recut(a, k),
  };
};

/** Never with as many parts taken as each is cut into: there one slip could mean two things. */
const UP = [[2, 3, 3], [3, 4, 2], [2, 5, 3], [3, 5, 2], [2, 3, 4], [5, 6, 2], [3, 4, 4], [3, 5, 4], [2, 3, 5], [5, 6, 3], [3, 8, 2], [5, 8, 3]] as const;
const up = ([n, d, k]: (typeof UP)[number]): Question => {
  const a = fraction(n, d);
  return {
    problem: { kind: "rename", a, d: d * k },
    ask: t(`${show(a)} = ?/${d * k}। ऊपर कौन-सी संख्या आएगी?`, `${show(a)} = ?/${d * k}. Which number goes on top?`),
    scene: scene(tray("t"), amount(a)),
    answer: { kind: "amount", value: fraction(n * k), boxes: "whole" },
    slips: [
      { value: fraction(n + d * k - d), say: t(`तुमने ऊपर भी ${d * k - d} जोड़ा। पर यहाँ जोड़ना नहीं है: हरेक हिस्सा ${k} में कटता है।`, `You added ${d * k - d} on top too. But there is nothing to add: every part is cut into ${k}.`) },
      { value: fraction(n), say: t(`जो ${n} हिस्से हैं, वे भी कटेंगे। हरेक के ${k} बनेंगे।`, `The ${n} parts we have are cut too. Each one becomes ${k}.`) },
      { value: fraction(k), say: t(`${k} तो एक हिस्से के टुकड़े हैं। हमारे पास ${n} हिस्से हैं।`, `One part becomes ${k}. But we have ${n} parts.`) },
    ],
    show: recut(a, k),
  };
};

const WHICH = [[2, 3, 2], [3, 4, 3], [2, 5, 2], [3, 5, 2], [3, 4, 2], [2, 3, 4], [5, 6, 2]] as const;
const which = (seed: number, [n, d, k]: (typeof WHICH)[number]): Question => {
  const [a, right] = [fraction(n, d), `${n * k}/${d * k}`];
  const [added, onlyTop, onlyBottom] = [`${n + 1}/${d + 1}`, `${n * k}/${d}`, `${n}/${d * k}`];
  return {
    problem: { kind: "rename", a, d: d * k },
    ask: t(`कौन-सी भिन्न ${show(a)} के बराबर है?`, `Which fraction is the same amount as ${show(a)}?`),
    scene: scene(tray("t"), amount(a)),
    answer: { kind: "choice", options: random(seed).shuffle([right, added, onlyTop, onlyBottom]).map(same), right },
    slips: [
      { value: added, say: t(`ऊपर-नीचे 1 जोड़ने से कोई हिस्सा कटता नहीं, इसलिए मात्रा बदल जाती है।`, `Adding 1 on top and below does not cut any part, so the amount changes.`) },
      { value: onlyTop, say: t(`सिर्फ़ ऊपर की संख्या बदली। पर काटने से पूरी पट्टी के हिस्से भी बढ़ते हैं।`, `Only the top number changed. But cutting gives the whole bar more parts too.`) },
      { value: onlyBottom, say: t(`सिर्फ़ नीचे की संख्या बदली। पर जो हिस्से हमारे पास हैं, वे भी कटते हैं।`, `Only the bottom number changed. But the parts we have are cut too.`) },
    ],
    show: recut(a, k),
  };
};

const CHIKKIS = [[2, 3, 4], [3, 4, 2], [3, 5, 2], [2, 3, 3], [3, 4, 4], [2, 5, 4], [5, 6, 2]] as const;
const chikki = ([n, d, k]: (typeof CHIKKIS)[number]): Question => ({
  problem: { kind: "of", a: fraction(n, d), n: d * k },
  ask: t(
    `आशा ने अपनी चिक्की का ${n}/${d} खाया। इमरान की चिक्की उतनी ही बड़ी है, पर ${d * k} बराबर टुकड़ों में कटी है। उतना ही खाने के लिए इमरान को कितने टुकड़े चाहिए?`,
    `Asha ate ${n}/${d} of a bar of chikki. Imran's bar is the same size, cut into ${d * k} equal pieces. How many of his pieces match that?`,
  ),
  answer: { kind: "amount", value: fraction(n * k), boxes: "whole" },
  slips: [
    { value: fraction(n), say: t(`इमरान का एक टुकड़ा चिक्की का 1/${d * k} है, 1/${d} नहीं। इसलिए उसे ज़्यादा टुकड़े चाहिए।`, `One of Imran's pieces is 1/${d * k} of the bar, not 1/${d}. So he needs more pieces.`) },
    { value: fraction(n + d * k - d), say: t(`जोड़ना नहीं है। देखो, चिक्की के 1/${d} में इमरान के ${k} टुकड़े आते हैं।`, `There is nothing to add. See: 1/${d} of the bar is ${k} of Imran's pieces.`) },
  ],
  show: recut(fraction(n, d), k),
});

const DOWN = [[2, 3, 2], [3, 4, 2], [2, 3, 4], [5, 6, 2], [2, 3, 3], [3, 4, 3], [3, 5, 2], [5, 8, 3], [3, 4, 4]] as const;
const down = ([n, d, k]: (typeof DOWN)[number]): Question => {
  const fine = fraction(n * k, d * k);
  const taken = fine.n - (fine.d - d);
  const slips: Slip[] = [
    { value: fraction(fine.n), say: t(`${k}-${k} छोटे हिस्से जुड़कर एक बनेंगे, इसलिए गिनती घटेगी।`, `The small parts join ${k} by ${k} into one, so there will be fewer.`) },
    ...(taken > 0 && taken !== n ? [{ value: fraction(taken), say: t(`घटाना नहीं है। हिस्सों को ${k}-${k} करके जोड़ना है।`, `Do not take away. Join the parts ${k} by ${k}.`) }] : []),
  ];
  return {
    problem: { kind: "rename", a: fine, d },
    ask: t(`छोटे हिस्से जोड़कर बड़े बनाओ: ${show(fine)} = ?/${d}। ऊपर कौन-सी संख्या आएगी?`, `Join small parts into bigger ones: ${show(fine)} = ?/${d}. Which number goes on top?`),
    scene: scene(tray("t"), amount(fine)),
    answer: { kind: "amount", value: fraction(n), boxes: "whole" },
    slips,
    show: join(fine, k),
  };
};

const smallest = ([n, d, k]: (typeof DOWN)[number]): Question => {
  const fine = fraction(n * k, d * k);
  return {
    problem: { kind: "rename", a: fine },
    ask: t(`हिस्से जोड़कर ${show(fine)} को सबसे छोटी संख्याओं में लिखो।`, `Join parts to write ${show(fine)} with the smallest numbers you can.`),
    scene: scene(tray("t"), amount(fine)),
    answer: { kind: "amount", value: fraction(n, d), boxes: "fraction", simplest: true },
    slips: [
      { value: fraction(n, fine.d), say: t("सिर्फ़ ऊपर की संख्या घटी। हिस्से जुड़ते हैं, तो पूरी पट्टी के हिस्से भी घटते हैं।", "Only the top number went down. When parts join, the whole bar has fewer parts too.") },
      { value: fraction(fine.n, d), say: t("सिर्फ़ नीचे की संख्या घटी। जो हिस्से हमारे पास हैं, वे भी जुड़ते हैं।", "Only the bottom number went down. The parts we have join up too.") },
    ],
    show: join(fine, k),
  };
};

/* ---------------------------------------------------------------- idea */

export const sameAmount: Idea = {
  id: "same-amount",
  title: t("मात्रा वही, नाम नया", "Same amount, new name"),
  gist: t("हरेक हिस्से को बराबर काटो: हिस्से बढ़ते हैं, मात्रा वही रहती है।", "Cut every part equally: there are more parts, but the same amount."),
  cover: stack(twoThirds, fourSixths),
  build: tasks([
    {
      say: t("यहाँ 2/3 है। हरेक तिहाई को 2 में काटो, ख़ाली वाली को भी।", "Here is 2/3. Cut every third into 2, the empty one too."),
      scene: (cuts) => onLine(line, line.flag(twoThirds), THIRDS.flatMap((third) => (cuts.includes(`cut:${third}`) ? cut.slice(third * 2, third * 2 + 2) : [uncut[third], blade(third)]))),
      need: 3,
    },
    {
      say: t("कुछ जोड़ा या हटाया नहीं। अब इसी जगह का दूसरा नाम क्या है?", "Nothing was added or taken away. What is another name for this place?"),
      scene: ([name]) => onLine(line, line.flag(twoThirds), cut, cards(["2/6", "4/3", "4/6"], name)),
      notice: ([name]) => (name === "name:4/6" ? null : name === "name:2/6"
        ? t("जो 2 टुकड़े थे, वे भी कट गए। उन्हें फिर से गिनो।", "The 2 pieces we had were cut as well. Count them again.")
        : t("पूरी पट्टी भी कट गई है। अब उसमें 6 हिस्से हैं।", "The whole bar was cut as well. Now it has 6 parts.")),
    },
    {
      say: t("2/3 = 4/6। अब 1/9 के टुकड़ों से इतनी ही लंबाई बनाओ। कहाँ रुकना है?", "2/3 = 4/6. Now make the same length with pieces of 1/9. Where do you stop?"),
      scene: ([stop]) => {
        const [back, front] = [rowZ(0, 2), rowZ(1, 2)];
        const pieces = (options: Partial<BarOptions>) => bar({ id: "a9", parts: 9, y: ON_TRAY, z: front, named: true, ...options });
        if (!stop) return scene(twoTrays, amount(twoThirds, { z: back }), pieces({ tap: (index) => `stop:${index + 1}` }));
        const count = counted(stop);
        return count < 6
          ? scene(twoTrays, amount(twoThirds, { z: back }), pieces({ take: count, y: ON_TRAY + HIGH, z: back }))
          : scene(twoTrays, pieces({ take: count }), bar({ id: "a3", parts: 3, take: 2, y: ON_TRAY + HIGH, z: front, named: true }));
      },
      notice: ([stop]) => (counted(stop) === 6 ? null : counted(stop) < 6
        ? t("2/3 पर रखा, तो छोटा पड़ गया। हरेक तिहाई पूरी ढकनी चाहिए।", "Laid on 2/3, it is too short. Every third must be covered.")
        : t("2/3 इन पर रखा, तो एक सिरा बाहर निकल गया। यह ज़्यादा है।", "With 2/3 laid on top, one end sticks out. That is too much.")),
    },
    {
      say: t("2/3 = 6/9 भी है। अब यहाँ 8/12 है। एक तिहाई बनाने के लिए कितने हिस्से जोड़ने हैं?", "2/3 = 6/9 as well. Now here is 8/12. How many parts join to make one third?"),
      scene: ([by]) => scene(tray("t"), by ? joined(counted(by)) : amount(eightTwelfths), cards(["2", "3", "4"], by)),
      notice: ([by]) => (by === "name:4" ? null : by === "name:2"
        ? t("2 जोड़ने से 1/6 बना। एक तिहाई इससे बड़ी है।", "Joining 2 makes 1/6. One third is bigger than that.")
        : t("3 जोड़ने से 1/4 बना, और 2 टुकड़े बच गए।", "Joining 3 makes 1/4, and 2 small parts are left over.")),
    },
  ], {
    say: t("2/3, 4/6, 6/9, 8/12: लंबाई एक, नाम कई।", "2/3, 4/6, 6/9, 8/12: one length, many names."),
    scene: stack(twoThirds, fourSixths, sixNinths, eightTwelfths),
  }),
  why: [
    { say: t("हरेक तिहाई 2 में कटी: 2 से 4 हुए, और 3 से 6।", "Every third was cut into 2: 2 became 4, and 3 became 6."), scene: scene(tray("t"), amount(fourSixths)) },
    { say: t("हिस्से दोगुने हैं, पर हरेक की लंबाई आधी है। इसलिए मात्रा वही है।", "There are twice as many parts, but each is half as long. The amount is the same."), scene: stack(twoThirds, fourSixths) },
    { say: t("अब 2-2 हिस्से जोड़ो। 4/6 फिर 2/3 बन गया, सबसे छोटी संख्याओं में।", "Now join the parts 2 by 2. 4/6 is 2/3 again, with the smallest numbers."), scene: scene(tray("t"), amount(twoThirds).map((block) => ({ ...block, from: "a6" }))) },
    { say: t("ऊपर-नीचे 1 जोड़ो, तो कुछ कटता नहीं। 3/4 ज़्यादा लंबा है।", "Add 1 on top and below, and nothing is cut. 3/4 is longer."), scene: stack(threeQuarters, twoThirds) },
  ],
  question(seed) {
    const turn = Math.floor(seed / 5);
    const of = <T>(list: readonly T[]) => list[turn % list.length];
    switch (seed % 5) {
      case 0: return take(of(TAKES));
      case 1: return up(of(UP));
      case 2: return which(seed, of(WHICH));
      case 3: return chikki(of(CHIKKIS));
      default: return turn % 2 === 0 ? down(of(DOWN)) : smallest(of(DOWN));
    }
  },
};
