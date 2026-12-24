import { BAR, HIGH, ON_TRAY, bar, rowZ, tray, trays, type Block, type Label, type Scene } from "../blocks.ts";
import { equals, fraction } from "../fraction.ts";
import { tasks, type Frame, type Idea, type Question, type Slip } from "../lesson.ts";
import { random } from "../random.ts";
import { t, type Text } from "../text.ts";
import { labelled, raised, scene } from "./kit.ts";

/** Numbers to choose from, lying in front of the blocks. */
const tiles = (tags: readonly string[], z: number) => tags.map((tag, index): Block => ({
  id: `tile-${tag}`, at: [(index - (tags.length - 1) / 2) * 3.6, 0.3, z], size: [2.8, 0.6, 3.4], tone: "pick", tag, tap: tag,
}));

/** One bar in `n` parts, where the parts listed in `cut` are cut again into `m`. */
const recut = (n: number, m: number, cut: readonly number[], z = 0): Block[] => bar({ id: "part", parts: n, y: ON_TRAY, z, named: true }).flatMap((part, index) => (cut.includes(index)
  ? bar({ id: `small-${index}`, parts: n * m, take: m, left: -BAR / 2 + (BAR / n) * index, y: ON_TRAY, z, from: part.id })
  : [part]));
const all = (n: number) => Array.from({ length: n }, (_, index) => index);

/** Small pieces are too narrow to write on, so their name stands to the left. */
const beside = ({ at, size }: Block, text: string, up = 0.4): Label => ({ id: `name-${text}`, at: [at[0] - size[0] / 2 - 1.1, at[1] + up, at[2]], text });

/** Every part cut the same way, with one small piece lifted out. */
const lifted = (n: number, m: number) => recut(n, m, all(n)).map((block, index) => (index === 0 ? raised({ ...block, tone: "pick" }) : block));
const oneSmall = (n: number, m: number) => labelled(scene(tray("t"), lifted(n, m)), beside(lifted(n, m)[0], `1/${n * m}`));

const dimmed = (blocks: readonly Block[], but: string) => blocks.map((block): Block => (block.id.startsWith(but) ? block : { ...block, look: "dim" }));

/** The four small pieces of the bar at the back, laid on an uncut third in front. */
const covered = (): Scene => {
  const [behind, front] = [-3.2, 3.2];
  const [third] = bar({ id: "third", parts: 3, take: 1, y: ON_TRAY, z: front });
  const small = dimmed(recut(3, 4, all(3), behind), "small-0").map((block, index): Block => (index < 4 ? { ...block, at: [block.at[0], block.at[1] + HIGH, front] } : block));
  return labelled(scene(tray("t", behind), tray("front", front), third, small), beside(small[0], "1/12", 1), beside(third, "1/3", -0.3));
};

/* ------------------------------------------------------------- questions */

const worked = (n: number, m: number): Frame[] => [
  { say: t(`1/${n} को ${m} बराबर टुकड़ों में काटो।`, `Cut the 1/${n} into ${m} equal pieces.`), scene: scene(tray("t"), dimmed(recut(n, m, [0]), "small-0")) },
  { say: t(`बाक़ी पट्टी भी ऐसे ही काटो: ${n} × ${m} = ${n * m} टुकड़े। एक टुकड़ा 1/${n * m} है।`, `Cut the rest of the bar the same way: ${n} × ${m} = ${n * m} pieces. One piece is 1/${n * m}.`), scene: oneSmall(n, m) },
];
const shared = (n: number, m: number) => ({ kind: "divide" as const, a: fraction(1, n), b: fraction(m) });

const slipsFor = (n: number, m: number): Slip[] => [
  { value: fraction(1, n), say: t(`1/${n} तो बाँटने से पहले था। ${m} में बाँटने पर हरेक को इससे छोटा टुकड़ा मिलेगा।`, `1/${n} is what we had before sharing. Shared into ${m}, each piece is smaller.`) },
  { value: fraction(1, m), say: t(`यह 1/${n} का 1/${m} है। पूरे में ऐसे कितने टुकड़े होंगे?`, `That is 1/${m} of the 1/${n}. How many of these pieces make the whole?`) },
  { value: fraction(1, n + m), say: t(`${n} और ${m} जोड़ने नहीं हैं। ${n} हिस्से हैं, और हरेक में ${m} टुकड़े।`, `Do not add ${n} and ${m}. There are ${n} parts, with ${m} pieces in each.`) },
  { value: fraction(m, n), say: t(`यह 1/${n} का ${m} गुना है। बाँटने पर तो हिस्सा छोटा होता है।`, `That is ${m} times 1/${n}. Sharing makes the part smaller.`) },
].filter(({ value }) => !equals(value, fraction(1, n * m)));

const COUNT = [[3, 2], [2, 3], [4, 3], [5, 2], [3, 5], [2, 6], [4, 4]] as const;
const count = ([n, m]: readonly [number, number]): Question => ({
  problem: { kind: "multiply", a: fraction(n), b: fraction(m) },
  ask: t(`पट्टी के ${n} बराबर हिस्से हैं। एक हिस्सा ${m} में कटा है। सारे ऐसे ही काटो, तो कितने टुकड़े होंगे?`, `This bar has ${n} equal parts, and one is cut into ${m}. Cut them all like that. How many pieces will there be?`),
  scene: scene(tray("t"), recut(n, m, [0])),
  answer: { kind: "amount", value: fraction(n * m), boxes: "whole" },
  slips: [
    { value: fraction(n + m - 1), say: t("अभी सारे टुकड़े एक नाप के नहीं हैं। बड़े हिस्से भी काटने हैं।", "The pieces are not all the same size yet. The big parts must be cut too.") },
    { value: fraction(n + m), say: t(`${n} और ${m} जोड़ने नहीं हैं। ${n} हिस्से हैं, और हरेक में ${m} टुकड़े।`, `Do not add ${n} and ${m}. There are ${n} parts, with ${m} pieces in each.`) },
    { value: fraction(m), say: t(`${m} टुकड़े तो सिर्फ़ एक हिस्से में हैं। पूरी पट्टी के टुकड़े गिनो।`, `${m} pieces are in just one part. Count the pieces in the whole bar.`) },
  ],
  show: [{ say: t(`${n} हिस्से, हरेक में ${m} टुकड़े: ${n} × ${m} = ${n * m}।`, `${n} parts with ${m} pieces in each: ${n} × ${m} = ${n * m}.`), scene: scene(tray("t"), recut(n, m, all(n))) }],
});

const SPOT = [[2, 3], [3, 2], [2, 4], [4, 2], [2, 5], [3, 3]] as const;
const spot = ([n, m]: readonly [number, number], shuffle: <T>(items: readonly T[]) => T[]): Question => ({
  ask: t(`1/${n} पट्टी ${m} बच्चों में बराबर बाँटी। एक बच्चे को कौन-सा पीला टुकड़ा मिला?`, `1/${n} of a bar is shared equally by ${m} children. Which yellow piece does one child get?`),
  scene: scene(shuffle([m, n + m, n * m]).flatMap((size, row) => [
    tray(`t${row}`, rowZ(row, 3)),
    ...bar({ id: `b${size}`, parts: size, y: ON_TRAY, z: rowZ(row, 3), tap: (index) => (index === 0 ? `piece:${size}` : undefined) }).map((block): Block => (block.tap ? { ...block, tone: "pick" } : { ...block, look: "dim" })),
  ])),
  answer: { kind: "spot", right: `piece:${n * m}` },
  slips: [
    { value: `piece:${m}`, say: t(`यह पूरी पट्टी को ${m} में बाँटने से बना है। यहाँ सिर्फ़ 1/${n} पट्टी बाँटनी थी।`, `This comes from sharing a whole bar into ${m}. Here only 1/${n} of a bar is shared.`) },
    { value: `piece:${n + m}`, say: t(`इस पट्टी में ${n + m} टुकड़े हैं। ${n} हिस्से हों और हरेक में ${m} टुकड़े, तो कितने होंगे?`, `This bar has ${n + m} pieces. With ${n} parts and ${m} pieces in each, how many is that?`) },
  ],
  show: worked(n, m),
});

type Story = readonly [n: number, m: number, ask: Text];
const STORIES: readonly Story[] = [
  [2, 4, t("1/2 मीटर रिबन से 4 राखियाँ बनीं, सब बराबर। एक राखी में कितने मीटर रिबन लगा?", "1/2 metre of ribbon makes 4 equal rakhis. How many metres of ribbon are in one rakhi?")],
  [3, 4, t("चावल की बोरी का 1/3 हिस्सा 4 डिब्बों में बराबर भरा। एक डिब्बे में बोरी का कितना हिस्सा है?", "1/3 of a sack of rice goes equally into 4 tins. What part of the sack is in one tin?")],
  [2, 3, t("1/2 लीटर दूध 3 कपों में बराबर डालना है। एक कप में कितने लीटर आएगा?", "1/2 litre of milk is poured equally into 3 cups. How many litres are in one cup?")],
  [6, 3, t("बर्फी की ट्रे का 1/6 बचा है। 3 दोस्तों ने उसे बराबर बाँटा। एक को ट्रे का कितना हिस्सा मिला?", "1/6 of a tray of barfi is left, and 3 friends share it equally. What part of the tray does one get?")],
  [4, 2, t("खेत के 1/4 में 2 बराबर क्यारियाँ बनीं। एक क्यारी खेत का कितना हिस्सा है?", "1/4 of a field is made into 2 equal beds. What part of the field is one bed?")],
  [4, 5, t("1/4 लीटर तेल 5 शीशियों में बराबर भरना है। एक शीशी में कितने लीटर आएगा?", "1/4 litre of oil goes equally into 5 bottles. How many litres are in one bottle?")],
];
const story = ([n, m, ask]: Story): Question => ({
  problem: shared(n, m), ask,
  answer: { kind: "amount", value: fraction(1, n * m), boxes: "fraction" },
  slips: slipsFor(n, m),
  show: worked(n, m),
});

const PAIRS = [[4, 3], [2, 3], [4, 2], [2, 5], [4, 5], [2, 4]] as const;
const which = ([n, m]: readonly [number, number], shuffle: <T>(items: readonly T[]) => T[]): Question => ({
  ask: t(`कौन-सा सवाल 1/${n} ÷ ${m} है?`, `Which question is 1/${n} ÷ ${m}?`),
  answer: {
    kind: "choice", right: "share",
    options: shuffle([
      { id: "share", label: t(`1/${n} किलो घी ${m} डिब्बों में बराबर भरो। एक डिब्बे में कितना?`, `Put 1/${n} kg of ghee equally into ${m} jars. How much in one jar?`) },
      { id: "fit", label: t(`${m} किलो घी है। 1/${n} किलो के कितने डिब्बे भरेंगे?`, `There are ${m} kg of ghee. How many jars of 1/${n} kg can be filled?`) },
      { id: "times", label: t(`${m} डिब्बे हैं, हरेक में 1/${n} किलो घी। कुल कितना घी है?`, `There are ${m} jars with 1/${n} kg of ghee in each. How much ghee in all?`) },
    ]),
  },
  slips: [
    { value: "fit", say: t(`यह ${m} ÷ 1/${n} है: ${m} में 1/${n} कितनी बार आता है। हमें 1/${n} को बाँटना है।`, `That is ${m} ÷ 1/${n}: how many times 1/${n} fits in ${m}. We want to share the 1/${n}.`) },
    { value: "times", say: t(`यह ${m} × 1/${n} है: वही हिस्सा ${m} बार। हमें 1/${n} को बाँटना है।`, `That is ${m} × 1/${n}: the same part ${m} times. We want to share the 1/${n}.`) },
  ],
  show: worked(n, m),
});

const BARE = [[3, 2], [5, 3], [6, 2], [4, 5], [3, 6], [8, 3], [6, 4], [3, 8]] as const;
const bare = ([n, m]: readonly [number, number]): Question => ({
  problem: shared(n, m),
  ask: t(`1/${n} ÷ ${m} = ?`, `1/${n} ÷ ${m} = ?`),
  answer: { kind: "amount", value: fraction(1, n * m), boxes: "fraction" },
  slips: slipsFor(n, m),
  show: worked(n, m),
});

/* ------------------------------------------------------------------ idea */

const [SMALL] = bar({ id: "small", parts: 12, take: 1, y: ON_TRAY + HIGH });

export const shareAPart: Idea = {
  id: "share-a-part",
  title: t("हिस्से को बाँटो", "Share a part"),
  gist: t("1/3 को 4 में बाँटो, तो हरेक को 1/12 मिलता है: 1/3 ÷ 4 = 1/12।", "Share 1/3 among 4, and each gets 1/12: 1/3 ÷ 4 = 1/12."),
  cover: scene(tray("t"), dimmed(recut(3, 4, [0]), "small-0").map((block, index) => (index === 0 ? raised({ ...block, tone: "pick" }) : block))),
  build: tasks([
    {
      say: t("यह 1/3 पट्टी 4 बच्चों में बराबर बाँटनी है। कितने टुकड़े करने हैं?", "Share this 1/3 of a bar equally among 4 children. How many pieces should we cut it into?"),
      scene: ([pieces]) => scene(tray("t"), dimmed(recut(3, Number(pieces ?? 1), pieces ? [0] : []), pieces ? "small" : "part-0"), pieces ? [] : tiles(["2", "3", "4"], 5)),
      notice: ([pieces]) => (pieces === "4" ? null : t(`${pieces} टुकड़े बने, पर बच्चे 4 हैं।`, `That makes ${pieces} pieces, but there are 4 children.`)),
    },
    {
      say: t("छोटे टुकड़े का नाम क्या है? जानने के लिए बाक़ी हिस्से भी ऐसे ही काटो।", "What is a small piece called? To find out, cut the other parts the same way."),
      scene: (cut) => scene(tray("t"), recut(3, 4, [0, ...cut.map((tap) => Number(tap.split(":")[1]))]).map((block) => (block.id.startsWith("part") ? { ...block, tap: `cut:${block.id.at(-1)}` } : block))),
      need: 2,
    },
    {
      say: t("एक बच्चे का टुकड़ा पूरी पट्टी का कितना हिस्सा है?", "What part of the whole bar is one child's piece?"),
      scene: ([name]) => (name
        ? labelled(scene(tray("t"), lifted(3, 4)), ...[4, 8, 12].map((sum): Label => ({ id: `sum-${sum}`, at: [-BAR / 2 + sum - 2, ON_TRAY + HIGH + 2, 0], text: `${sum}` })))
        : scene(tray("t"), lifted(3, 4), tiles(["1/4", "1/7", "1/12"], 5))),
      notice: ([name]) => (name === "1/12" ? null : name === "1/4"
        ? t("यह 1/3 का 1/4 है। पूरी पट्टी के सारे टुकड़े गिनो।", "It is 1/4 of the 1/3. Count all the pieces in the whole bar.")
        : t("3 और 4 जोड़ने नहीं हैं। तीनों हिस्से कटे हैं, सारे टुकड़े गिनो।", "Do not add 3 and 4. All three parts are cut, so count every piece.")),
    },
  ], {
    say: t("ऐसे 4 टुकड़े 1/3 को ठीक ढक देते हैं, इसलिए 1/3 ÷ 4 = 1/12।", "4 pieces like this cover the 1/3 exactly, so 1/3 ÷ 4 = 1/12."),
    scene: covered(),
  }),
  why: [
    { say: t("1/3 को 4 बराबर टुकड़ों में काटा। पर पूरी पट्टी अभी एक नाप के टुकड़ों में नहीं है।", "The 1/3 is cut into 4 equal pieces. But the whole bar is not in same-size pieces yet."), scene: scene(tray("t"), recut(3, 4, [0])) },
    { say: t("तीनों हिस्से ऐसे ही काटो: 3 × 4 = 12 बराबर टुकड़े। इसलिए एक टुकड़ा 1/12 है।", "Cut all three parts the same way: 3 × 4 = 12 equal pieces. So one piece is 1/12."), scene: oneSmall(3, 4) },
    { say: t("4 में बाँटना यानी 1/4 लेना। 1/3 का 1/4 है 1/12।", "Sharing into 4 means taking 1/4, and 1/4 of 1/3 is 1/12."), scene: labelled(scene(tray("t"), bar({ id: "third", parts: 3, take: 1, y: ON_TRAY, named: true }), SMALL), beside(SMALL, "1/12")) },
    { say: t("ध्यान दो: 4 ÷ 1/3 अलग सवाल है। वह गिनता है कि 4 पूरों में 1/3 कितनी बार आता है: 12।", "Careful: 4 ÷ 1/3 is a different question. It counts how many times 1/3 fits in 4 wholes: 12."), scene: scene(trays("w", 3, 12, { named: true })) },
  ],
  question(seed) {
    const { shuffle } = random(seed);
    const turn = Math.floor(seed / 5);
    const next = <T>(list: readonly T[]) => list[turn % list.length];
    switch (seed % 5) {
      case 0: return count(next(COUNT));
      case 1: return spot(next(SPOT), shuffle);
      case 2: return story(next(STORIES));
      case 3: return which(next(PAIRS), shuffle);
      default: return bare(next(BARE));
    }
  },
};
