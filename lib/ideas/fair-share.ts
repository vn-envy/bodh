import { BAR, HIGH, ON_TRAY, ROW, bar, rowZ, tray, trays, type Block, type Scene } from "../blocks.ts";
import { explain } from "../explain.ts";
import { formatMixed, fraction } from "../fraction.ts";
import { tasks, type Frame, type Idea, type Question, type Slip } from "../lesson.ts";
import { spelled } from "../problem.ts";
import { random } from "../random.ts";
import { t, type Text } from "../text.ts";
import { same, scene } from "./kit.ts";

/** Numbers to choose from, lying in front of the blocks. */
const tiles = (tags: readonly string[], z: number) => tags.map((tag, index): Block => ({
  id: `tile-${tag}`, at: [(index - (tags.length - 1) / 2) * 3.6, 0.3, z], size: [2.8, 0.6, 3.4], tone: "pick", tag, tap: tag,
}));

/** Three bars in a pile, cut straight down through all of them. */
const pile = (parts: number, z: number, gap?: number) => [0, 1, 2].flatMap((layer) => bar({
  id: `bar-${layer}`, parts, y: ON_TRAY + layer * HIGH, z, gap, from: parts > 1 ? `bar-${layer}` : undefined,
}));

/** A pile of three bars at the back and an empty tray for each of four children. The top bar goes to the next tray. */
const dealt = (given: number) => scene(
  [1, 2, 3, 4].map((child) => tray(`child-${child}`, rowZ(child, 5))),
  [2, 1, 0].flatMap((layer, turn) => bar(turn < given
    ? { id: `bar-${layer}`, y: ON_TRAY, z: rowZ(turn + 1, 5) }
    : { id: `bar-${layer}`, y: layer * HIGH, z: rowZ(0, 5), tap: () => (turn === given ? `give:${layer}` : undefined) })),
);

/** The first `laid` pieces of one child's column, taken from the top and set end to end. */
const oneShare = (laid: number, z: number) => pile(4, -4.4, 0.5).map((block): Block => {
  const [, layer, column] = block.id.split("-").map(Number);
  const slot = 2 - layer;
  if (column > 0) return { ...block, look: "dim" };
  return slot < laid
    ? { ...block, at: [-BAR / 2 + (BAR / 4) * (slot + 0.5), ON_TRAY + HIGH / 2, z], size: [BAR / 4 - 0.14, HIGH, block.size[2]], tag: "1/4" }
    : { ...block, tap: slot === laid ? `lay:${layer}` : undefined };
});
const share = scene(tray("t"), oneShare(3, 0).filter(({ look }) => look !== "dim"));

/** Every share laid one after another, neighbours in two colours, so they fill whole bars again. */
const together = (a: number, b: number): Scene => {
  let part = 0;
  return scene(trays("w", b, a * b, { named: true }).map((block) => (block.tone === "tray" || Math.floor(part++ / a) % 2 ? block : { ...block, tone: "pick" as const })));
};

/* ------------------------------------------------------------- questions */

const upsideDown = (a: number, b: number): Slip => ({
  value: fraction(b, a),
  say: a < b
    ? t(`यह ${b} ÷ ${a} है। यहाँ ${a} को ${b} में बाँटना है, तो हरेक को 1 से कम मिलेगा।`, `That is ${b} ÷ ${a}. Here ${a} is shared into ${b}, so each gets less than 1.`)
    : t(`यह ${b} ÷ ${a} है। यहाँ ${a} को ${b} में बाँटना है, तो हरेक को 1 से ज़्यादा मिलेगा।`, `That is ${b} ÷ ${a}. Here ${a} is shared into ${b}, so each gets more than 1.`),
});
const fromOne = (a: number, b: number): Slip => ({
  value: fraction(1, b), say: t(`1/${b} तो सिर्फ़ 1 पूरे से मिला। यहाँ ${a} पूरे बाँटने हैं।`, `1/${b} is the share from just 1 whole. Here there are ${a} to share.`),
});

/** The shared pictures, with words that also suit litres and pots. */
const worked = (a: number, b: number): Frame[] => {
  const says = [
    t(`एक पट्टी यानी 1 पूरा। ${a} पूरे ${b} में बराबर बाँटने हैं।`, `One bar is 1 whole. Share ${a} wholes equally into ${b}.`),
    t(`हरेक पूरे को ${b} बराबर हिस्सों में काटो।`, `Cut every whole into ${b} equal parts.`),
    t(`हरेक पूरे से 1 हिस्सा लो: 1/${b} के ${a} हिस्से, यानी ${spelled(fraction(a, b))}।`, `Take 1 part from every whole: ${a} parts of 1/${b}. That is ${spelled(fraction(a, b))}.`),
  ];
  return explain({ kind: "divide", a: fraction(a), b: fraction(b) }).map((frame, index) => ({ ...frame, say: says[index] }));
};

type Sharing = readonly [a: number, b: number, ask: Text];

const TAKE = [[2, 3], [3, 4], [2, 5], [3, 5], [3, 2], [2, 6], [3, 8]] as const;
const take = ([a, b]: readonly [number, number]): Question => ({
  problem: { kind: "divide", a: fraction(a), b: fraction(b) },
  ask: t(`चिक्की की ${a} पट्टियाँ ${b} बच्चों में बराबर बाँटनी हैं। एक बच्चे का हिस्सा उठाओ।`, `${a} bars of chikki are shared equally by ${b} children. Take one child's share.`),
  scene: scene(trays("w", b, a * b, { named: true, tap: (index) => `take:${index}` })),
  answer: { kind: "take", count: a },
  show: worked(a, b),
});

const LESS: readonly Sharing[] = [
  [3, 4, t("3 लीटर छाछ 4 मटकों में बराबर भरनी है। एक मटके में कितने लीटर आएगी?", "3 litres of buttermilk go equally into 4 pots. How many litres are in one pot?")],
  [2, 3, t("2 मीटर रिबन से 3 राखियाँ बनीं, सब बराबर। एक राखी में कितने मीटर रिबन लगा?", "2 metres of ribbon make 3 equal rakhis. How many metres of ribbon are in one rakhi?")],
  [3, 5, t("3 किलो चावल 5 घरों में बराबर बाँटने हैं। एक घर को कितने किलो मिलेंगे?", "3 kg of rice are shared equally by 5 homes. How many kg does one home get?")],
  [2, 4, t("2 लीटर दूध 4 गिलासों में बराबर डालना है। एक गिलास में कितने लीटर आएगा?", "2 litres of milk are poured equally into 4 glasses. How many litres are in one glass?")],
  [2, 5, t("2 किलोमीटर की रिले दौड़ में 5 दोस्त बराबर-बराबर दौड़ते हैं। एक दोस्त कितने किलोमीटर दौड़ता है?", "In a 2 km relay, 5 friends each run the same distance. How many km does one friend run?")],
  [4, 5, t("4 लीटर पानी 5 गमलों में बराबर डालना है। एक गमले को कितने लीटर मिलेगा?", "4 litres of water are shared equally by 5 flower pots. How many litres does one pot get?")],
  [3, 8, t("3 मीटर फीते से 8 बैज बने, सब बराबर। एक बैज में कितने मीटर फीता लगा?", "3 metres of lace make 8 equal badges. How many metres of lace are in one badge?")],
];
const less = ([a, b, ask]: Sharing): Question => ({
  problem: { kind: "divide", a: fraction(a), b: fraction(b) },
  ask,
  answer: { kind: "amount", value: fraction(a, b), boxes: "fraction" },
  slips: [upsideDown(a, b), fromOne(a, b)],
  show: worked(a, b),
});

const PAIRS = [[3, 5], [2, 3], [4, 5], [3, 4], [2, 5], [3, 8], [2, 7]] as const;
const written = ([a, b]: readonly [number, number], shuffle: <T>(items: readonly T[]) => T[]): Question => ({
  ask: t(`इनमें से किसका जवाब ${a}/${b} है?`, `Which of these gives ${a}/${b}?`),
  answer: { kind: "choice", options: shuffle([`${a} ÷ ${b}`, `${b} ÷ ${a}`, `${a} × ${b}`]).map(same), right: `${a} ÷ ${b}` },
  slips: [
    { value: `${b} ÷ ${a}`, say: t(`${b} पूरे ${a} में बाँटो, तो हरेक को 1 से ज़्यादा मिलता है। पर ${a}/${b} तो 1 से कम है।`, `Share ${b} wholes among ${a} and each gets more than 1. But ${a}/${b} is less than 1.`) },
    { value: `${a} × ${b}`, say: t(`${a} × ${b} में ${b} बार ${a} लेते हैं: ${a * b}। यहाँ बाँटना है।`, `${a} × ${b} takes ${a} again and again, ${b} times: ${a * b}. Here we need to share.`) },
  ],
  show: worked(a, b),
});

const BACK = [[3, 4], [2, 3], [3, 5], [4, 5], [2, 5], [3, 8]] as const;
const back = ([a, b]: readonly [number, number]): Question => ({
  problem: { kind: "multiply", a: fraction(b), b: fraction(a, b) },
  ask: t(`${b} बच्चों ने चिक्की बराबर बाँटी। हरेक को ${a}/${b} पट्टी मिली। कुल कितनी पट्टियाँ थीं?`, `${b} children shared some chikki equally. Each got ${a}/${b} of a bar. How many bars were there?`),
  answer: { kind: "amount", value: fraction(a), boxes: "whole" },
  slips: [
    { value: fraction(b), say: t(`${b} तो बच्चे हैं। सबके हिस्से जोड़कर देखो कि कितनी पट्टियाँ भरती हैं।`, `${b} is how many children there are. Join all the shares and see how many bars they fill.`) },
    { value: fraction(a * b), say: t(`${a * b} छोटे टुकड़े हैं। ${b} टुकड़ों से एक पट्टी बनती है।`, `${a * b} is how many small pieces there are. It takes ${b} pieces to make one bar.`) },
  ],
  show: [
    { say: t(`एक बच्चे के पास 1/${b} के ${a} टुकड़े हैं।`, `One child has ${a} pieces of 1/${b}.`), scene: scene(trays("w", b, a, { named: true, tone: "pick" })) },
    { say: t(`${b} बच्चों के टुकड़े साथ रखो: ${a * b} टुकड़े, जो ${a} पट्टियाँ भर देते हैं।`, `Put the pieces of all ${b} children together: ${a * b} pieces, which fill ${a} bars.`), scene: together(a, b) },
  ],
});

/** Whole bars first, one tray for each person; the rest lie in front, still to be cut. Piles of two stand further apart, so both bars show. */
const wholesFirst = (a: number, b: number): Frame[] => {
  const [each, rest] = [Math.floor(a / b), a % b];
  const z = (row: number) => (row - b / 2) * (ROW + 2.6 * (each - 1));
  const heap = (id: string, count: number, z: number, y: number) => Array.from({ length: count }, (_, layer) => bar({ id: `${id}-${layer}`, y: y + layer * HIGH, z })).flat();
  return [
    {
      say: t(`पहले पूरी पट्टियाँ बाँटो: हरेक को ${each} ${each === 1 ? "मिली" : "मिलीं"}, और ${rest} ${rest === 1 ? "बची" : "बचीं"}।`, `First share out whole bars: ${each} each, and ${rest} left over.`),
      scene: scene(Array.from({ length: b }, (_, person) => [tray(`t${person}`, z(person)), ...heap(`p${person}`, each, z(person), ON_TRAY)]).flat(), heap("rest", rest, z(b) + 1.4, 0)),
    },
    {
      say: t(`${rest === 1 ? "बची हुई पट्टी" : "बची हुई हरेक पट्टी"} को ${b} बराबर हिस्सों में काटकर बाँटो। हरेक को कुल ${formatMixed(fraction(a, b))} मिला।`, `Cut ${rest === 1 ? "the bar that is left" : "each bar that is left"} into ${b} equal parts and share them. Each gets ${formatMixed(fraction(a, b))} in all.`),
      scene: scene(
        Array.from({ length: each }, (_, row) => [tray(`t${row}`, rowZ(row, each + 1)), ...bar({ id: `p0-${row}`, y: ON_TRAY, z: rowZ(row, each + 1), named: true })]).flat(),
        tray("last", rowZ(each, each + 1)), bar({ id: "part", parts: b, take: rest, y: ON_TRAY, z: rowZ(each, each + 1), named: true, from: "rest-0" }),
      ),
    },
  ];
};

const MORE: readonly Sharing[] = [
  [3, 2, t("3 मीटर कपड़े से 2 तकिए बने, दोनों बराबर। एक तकिए में कितने मीटर कपड़ा लगा?", "3 metres of cloth make 2 equal cushions. How many metres of cloth are in one cushion?")],
  [4, 3, t("चिक्की की 4 पट्टियाँ 3 बच्चों में बराबर बाँटनी हैं। एक बच्चे को कितनी पट्टियाँ मिलेंगी?", "4 bars of chikki are shared equally by 3 children. How many bars does one child get?")],
  [5, 2, t("5 किलो आटा 2 डिब्बों में बराबर भरना है। एक डिब्बे में कितने किलो आएगा?", "5 kg of flour go equally into 2 tins. How many kg are in one tin?")],
  [5, 3, t("चिक्की की 5 पट्टियाँ 3 बच्चों में बराबर बाँटनी हैं। एक बच्चे को कितनी पट्टियाँ मिलेंगी?", "5 bars of chikki are shared equally by 3 children. How many bars does one child get?")],
  [7, 3, t("7 मीटर रस्सी के 3 बराबर टुकड़े करने हैं। एक टुकड़ा कितने मीटर का होगा?", "7 metres of rope are cut into 3 equal pieces. How many metres long is one piece?")],
];
const more = ([a, b, ask]: Sharing): Question => ({
  problem: { kind: "divide", a: fraction(a), b: fraction(b) },
  ask,
  answer: { kind: "amount", value: fraction(a, b), boxes: "mixed" },
  slips: [
    { value: fraction(Math.floor(a / b)), say: t(`हरेक को ${Math.floor(a / b)} दिया, पर ${a % b} बाँटना बाक़ी है। बचा हुआ भी काटकर बाँटो।`, `Each got ${Math.floor(a / b)}, with ${a % b} still left to share. Cut up what is left too.`) },
    upsideDown(a, b), fromOne(a, b),
  ],
  show: wholesFirst(a, b),
});

/* ------------------------------------------------------------------ idea */

export const fairShare: Idea = {
  id: "fair-share",
  title: t("बराबर बँटवारा", "Share it fairly"),
  gist: t("3 पट्टियाँ 4 लोगों में बराबर बाँटो, तो हरेक को 3/4 पट्टी मिलती है।", "Share 3 bars equally among 4 people, and each gets 3/4 of a bar."),
  cover: scene(tray("t"), pile(4, 0, 0.9).map((block) => (block.id.endsWith("-0") ? { ...block, tone: "pick" as const } : block))),
  build: tasks([
    {
      say: t("चिक्की की 3 पट्टियाँ, 4 बच्चे। ढेर से उठाकर हरेक ट्रे में एक पट्टी रखो।", "3 bars of chikki, 4 children. Take from the pile and put one bar on each tray."),
      scene: (given) => dealt(given.length),
      need: 3,
    },
    {
      say: t("एक ट्रे ख़ाली रह गई। पूरी-पूरी पट्टियाँ सबके लिए काफ़ी नहीं हैं।", "One tray is still empty. Whole bars are not enough for everyone."),
      scene: () => dealt(3),
      button: t("फिर से ढेर बनाओ", "Pile them up again"),
    },
    {
      say: t("4 बच्चों को बराबर देना है। ढेर को कितने बराबर हिस्सों में काटना है?", "All 4 children must get the same. Into how many equal parts should we cut the pile?"),
      scene: ([parts]) => scene(tray("t"), pile(Number(parts ?? 1), 0, 0.5), parts ? [] : tiles(["2", "3", "4"], 5)),
      notice: ([parts]) => (parts === "4" ? null : t(`${parts} बराबर ढेर बने, पर बच्चे 4 हैं।`, `That makes ${parts} equal piles, but there are 4 children.`)),
    },
    {
      say: t("हरेक बच्चे का एक ढेर। एक ढेर के टुकड़े ट्रे पर सटाकर रखो।", "One pile for each child. Lay the pieces of one pile end to end on the tray."),
      scene: (laid) => scene(tray("t", 2.4), oneShare(laid.length, 2.4)),
      need: 3,
    },
    {
      say: t("एक बच्चे को एक पूरी पट्टी का कितना हिस्सा मिला?", "How much of one whole bar did this child get?"),
      scene: ([name]) => ({ blocks: [...share.blocks, ...(name ? [] : tiles(["1/4", "3/4", "4/3"], 5))] }),
      notice: ([name]) => (name === "3/4" ? null : name === "1/4"
        ? t("1/4 तो एक टुकड़ा है। यहाँ ऐसे कितने टुकड़े हैं?", "1/4 is just one piece. How many of those are here?")
        : t("4/3 तो एक पूरी पट्टी से ज़्यादा है। यहाँ ट्रे पूरी भरी भी नहीं।", "4/3 is more than one whole bar. This tray is not even full.")),
    },
  ], {
    say: t("3 पट्टियाँ, 4 बच्चे, हरेक को 3/4 पट्टी: 3 ÷ 4 = 3/4।", "3 bars, 4 children, 3/4 of a bar each: 3 ÷ 4 = 3/4."),
    scene: share,
  }),
  why: [
    { say: t("3 पट्टियाँ 4 बच्चों को पूरी-पूरी नहीं मिल सकतीं, इसलिए हरेक पट्टी को 4 में काटो।", "3 bars cannot give 4 children a whole one each, so cut every bar into 4."), scene: scene(trays("w", 4, 12, { named: true })) },
    { say: t("एक बच्चे को हरेक पट्टी से 1 टुकड़ा मिला: 3 चौथाई, यानी एक पट्टी का 3/4।", "One child gets 1 piece from every bar: 3 quarters, which is 3/4 of one bar."), scene: scene(trays("w", 4, 12, { named: true }).map((block) => (block.tone === "tray" ? block : block.id.endsWith("-0") ? { ...block, tone: "pick" as const } : { ...block, look: "dim" as const }))) },
    { say: t("जाँचो: 4 बच्चों के हिस्से मिलाओ, तो फिर 3 पट्टियाँ बनती हैं।", "Check: put the shares of all 4 children together, and they make 3 bars again."), scene: together(3, 4) },
    { say: t("4 पट्टियाँ 3 बच्चों में बाँटो, तो एक को 1/3 के 4 टुकड़े मिलते हैं: 4 ÷ 3 = 4/3 = 1 1/3।", "Share 4 bars among 3 children, and one child gets 4 pieces of 1/3: 4 ÷ 3 = 4/3 = 1 1/3."), scene: scene(trays("s", 3, 4, { named: true })) },
  ],
  question(seed) {
    const turn = Math.floor(seed / 5);
    const next = <T>(list: readonly T[]) => list[turn % list.length];
    switch (seed % 5) {
      case 0: return take(next(TAKE));
      case 1: return less(next(LESS));
      case 2: return written(next(PAIRS), random(seed).shuffle);
      case 3: return back(next(BACK));
      default: return more(next(MORE));
    }
  },
};
