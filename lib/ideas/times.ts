import { HIGH, ON_TRAY, bar, rowZ, tray, type Block } from "../blocks.ts";
import { fraction, gcd } from "../fraction.ts";
import { tasks, type Frame, type Idea, type Question } from "../lesson.ts";
import { spelled } from "../problem.ts";
import { random } from "../random.ts";
import { t, type Text } from "../text.ts";
import { cards, ids, piece, scene, track } from "./kit.ts";

/** Every other copy is yellow, so a copy of several parts can still be seen as one. Sixths are nearly yellow already, so questions copy only single sixths. */
const turns = (blocks: readonly Block[], each: number) => {
  const pieces = blocks.filter(({ tone }) => tone !== "tray");
  return blocks.map((block) => (each > 1 && Math.floor(pieces.indexOf(block) / each) % 2 === 1 ? { ...block, tone: "pick" as const } : block));
};

/** a/b put down `times` times along one track, never in a bar of its own. */
const copies = (times: number, a: number, b: number, first?: number, rows?: number) => turns(track(ids("c", times * a), b, first, rows), a);

const THREE = ["c0", "c1", "c2"];
const pair = (copy: string) => [`${copy}-0`, `${copy}-1`];

/** Three loose quarters; each one tapped goes to the next free place. */
const quarters = (picked: readonly string[]) => scene(
  track(picked, 4, 0, 2),
  THREE.filter((id) => !picked.includes(id)).map((id) => ({ ...piece(id, 4, THREE.indexOf(id) * 1.3, rowZ(1, 2) + 1.2, 0), tap: id })),
);

/** Three loose copies of 2/5; a copy opens when it has to go on into the next bar. */
const fifths = (picked: readonly string[]) => {
  const rows = picked.length === 3 ? 3 : 2;
  return scene(
    turns(track(picked.flatMap(pair), 5, 0, rows), 2),
    THREE.filter((id) => !picked.includes(id)).flatMap((id) => pair(id).map((part, index) => ({ ...piece(part, 5, THREE.indexOf(id) * 2.4 + index - 0.9, rowZ(rows - 1, rows) + 1.2, 0), tap: id }))),
  );
};
const SIX = turns(track(THREE.flatMap(pair), 5, 0, 3), 2);

/** A wrong name laid on the first copy: just as long, so it is only one copy. */
const onOne = (blocks: readonly Block[], take: number, parts: number) =>
  scene(blocks, bar({ id: "guess", parts, take, y: ON_TRAY + HIGH, z: rowZ(0, blocks.filter(({ tone }) => tone === "tray").length) }));

/* ------------------------------------------------------------- questions */

type Copies = Readonly<{ n: number; a: number; b: number }>;

const COPIES: Copies[] = [2, 3, 4, 5].flatMap((n) => [3, 4, 5, 6, 8, 10].flatMap((b) =>
  Array.from({ length: b - 1 }, (_, index) => ({ n, a: index + 1, b }))));
/** Amounts people say out loud: 3/4 litre, never 2/4 litre. */
const plain = ({ a, b }: Copies) => gcd(a, b) === 1;

const worked = ({ n, a, b }: Copies): Frame[] => [
  { say: t(`एक बार में 1/${b} ${a === 1 ? "का 1 हिस्सा" : `के ${a} हिस्से`} रखो।`, `Each time, place ${a} part${a === 1 ? "" : "s"} of 1/${b}.`), scene: scene(copies(1, a, b)) },
  { say: t(`${n} बार में ${n} × ${a} = ${n * a} हिस्से, यानी ${spelled(fraction(n * a, b))}।`, `${n} times makes ${n} × ${a} = ${n * a} parts. That is ${spelled(fraction(n * a, b))}.`), scene: scene(copies(n, a, b)) },
];

const problemOf = ({ n, a, b }: Copies) => ({ kind: "multiply", a: fraction(n), b: fraction(a, b) }) as const;

const shortWay = (seed: number): Question => {
  const { int, pick } = random(seed);
  const b = pick([3, 4, 5, 6, 8]);
  const n = int(2, 5);
  const long = Array.from({ length: n }, () => `1/${b}`).join(" + ");
  return {
    problem: { kind: "divide", a: fraction(n, b), b: fraction(1, b) },
    ask: t(`${long} = ? × 1/${b}। कौन-सी संख्या छूटी है?`, `${long} = ? × 1/${b}. Which number is missing?`),
    answer: { kind: "amount", value: fraction(n), boxes: "whole" },
    slips: n === b ? [] : [{ value: fraction(b), say: t(`${b} तो हिस्से की नाप बताता है। गिनो कि 1/${b} कितनी बार आया।`, `${b} tells the size of the part. Count how many times 1/${b} comes.`) }],
    show: [{ say: t(`1/${b} को ${n} बार जोड़ा, इसलिए ${n} × 1/${b}।`, `1/${b} is added ${n} times, so it is ${n} × 1/${b}.`), scene: scene(copies(n, 1, b)) }],
  };
};

const take = (seed: number): Question => {
  const these = random(seed).pick(COPIES.filter(({ n, a, b }) => n * a < b && n + a > 3 && b < 10 && (a === 1 || b !== 6)));
  const { n, a, b } = these;
  return {
    problem: problemOf(these),
    ask: t(`इस पट्टी से ${n} × ${a}/${b} जितने हिस्से उठाओ।`, `Take ${n} × ${a}/${b} of this bar.`),
    scene: scene(tray("t"), bar({ id: "p", parts: b, y: ON_TRAY, named: true, tap: (index) => `take:${index}` })),
    answer: { kind: "take", count: n * a },
    show: worked(these),
  };
};

const story = ({ n, a, b }: Copies): Text => {
  if (b === 3) return t(`एक बार हलवा बनाने में ${a}/3 कप घी लगता है। ${n} बार बनाने में कितना लगेगा?`, `Making halwa once takes ${a}/3 cup of ghee. How much does it take to make it ${n} times?`);
  if (b === 4) return t(`घर में रोज़ ${a}/4 लीटर दूध लगता है। ${n} दिन में कितना लगेगा?`, `A home uses ${a}/4 litre of milk a day. How much does it use in ${n} days?`);
  return t(`एक तोहफ़ा बाँधने में ${a}/${b} मीटर रिबन लगता है। ${n} तोहफ़े बाँधने में कितना लगेगा?`, `Tying one gift takes ${a}/${b} metre of ribbon. How much do ${n} gifts take?`);
};

const everyday = (seed: number): Question => {
  const these = random(seed).pick(COPIES.filter(plain).filter(({ n, a, b }) => a > 1 && b !== 6 && n * a > b && n * a <= 3 * b));
  const { n, a, b } = these;
  return {
    problem: problemOf(these),
    ask: story(these),
    answer: { kind: "amount", value: fraction(n * a, b), boxes: "mixed" },
    slips: [
      { value: fraction(a, b), say: t(`यह तो एक ही बार का है। यहाँ ऐसे ${n} चाहिए।`, `That is only one of them. Here we need ${n}.`) },
      { value: fraction(n * a, n * b), say: t(`${n * a}/${n * b} तो एक ही ${a}/${b} जितना है। हिस्से ${n} गुना हुए, पर हरेक अब भी 1/${b} है।`, `${n * a}/${n * b} is only as much as one ${a}/${b}. There are ${n} times as many parts, but each is still 1/${b}.`) },
      { value: fraction(n * b + a, b), say: t(`यह ${n} पूरे और ${a}/${b} है। यहाँ ${a}/${b} को ही ${n} बार रखना है।`, `That is ${n} wholes and ${a}/${b}. Here we place ${a}/${b} itself ${n} times.`) },
    ],
    show: worked(these),
  };
};

const BARS = ["right", "one", "few"] as const;

/** The right bar, one cut finer until it is only one copy long, and one with a part from each copy. */
const spot = (seed: number): Question => {
  const { pick, shuffle } = random(seed);
  const these = pick([[2, 3, 7], [3, 2, 7], [2, 3, 8], [3, 2, 8], [2, 4, 9], [2, 3, 10], [2, 4, 10]].map(([n, a, b]) => ({ n, a, b })));
  const { n, a, b } = these;
  const kinds = { right: { parts: b, take: n * a }, one: { parts: n * b, take: n * a }, few: { parts: b, take: n } };
  return {
    problem: problemOf(these),
    ask: t(`कौन-सी पट्टी ${n} × ${a}/${b} दिखाती है?`, `Which bar shows ${n} × ${a}/${b}?`),
    scene: scene(shuffle(BARS).flatMap((name, row) => [
      tray(`t-${name}`, rowZ(row, 3)),
      ...bar({ id: name, ...kinds[name], y: ON_TRAY, z: rowZ(row, 3), tap: () => name, tag: (index) => (index === 0 ? `1/${kinds[name].parts}` : undefined) }),
    ])),
    answer: { kind: "spot", right: "right" },
    slips: [
      { value: "one", say: t(`इसमें हिस्से छोटे हैं, 1/${n * b} के। यह एक ही ${a}/${b} जितना लंबा है।`, `Its parts are smaller, 1/${n * b} each. It is only as long as one ${a}/${b}.`) },
      { value: "few", say: t(`यहाँ एक बार में एक ही हिस्सा आया। ${a}/${b} में ${a} हिस्से हैं।`, `Here only one part came each time. There are ${a} parts in ${a}/${b}.`) },
    ],
    show: worked(these),
  };
};

const mixed = (seed: number): Question => {
  const these = random(seed).pick(COPIES.filter(plain).filter(({ n, a, b }) => b < 6 && n <= 3 && n * a <= (4 - n) * b));
  const { n, a, b } = these;
  const wholes = ids("w", n).flatMap((id, index) => [tray(`w-t${index}`, rowZ(index, n)), bar({ id, y: ON_TRAY, z: rowZ(index, n), named: true })[0]]);
  const rows = n + Math.ceil((n * a) / b);
  const parts = fraction(n * a, b);
  return {
    problem: { kind: "multiply", a: fraction(n), b: fraction(b + a, b) },
    ask: b === 3
      ? t(`बस का एक चक्कर 1 ${a}/${b} घंटे का है। ${n} चक्कर में कितने घंटे लगेंगे?`, `One bus trip takes 1 ${a}/${b} hours. How many hours do ${n} trips take?`)
      : t(`एक कुर्ते में 1 ${a}/${b} मीटर कपड़ा लगता है। ${n} कुर्तों में कितना लगेगा?`, `One kurta takes 1 ${a}/${b} metres of cloth. How much do ${n} kurtas take?`),
    answer: { kind: "amount", value: fraction(n * (b + a), b), boxes: "mixed" },
    slips: [
      { value: fraction(n * b + a, b), say: t(`पूरे तो ${n} बार लिए, पर ${a}/${b} एक ही बार। उसे भी ${n} बार लो।`, `The whole was taken ${n} times, but ${a}/${b} only once. Take that ${n} times too.`) },
      { value: fraction((n + 1) * b + a, b), say: t(`यह ${n} जोड़ना हुआ। यहाँ 1 ${a}/${b} को ${n} बार रखना है।`, `That adds ${n}. Here we place 1 ${a}/${b} itself ${n} times.`) },
    ],
    show: [
      { say: t(`1 पूरे को ${n} बार लो: ${n} पूरे।`, `Take the 1 whole ${n} times: ${n} wholes.`), scene: scene(wholes) },
      { say: t(`${a}/${b} वाला हिस्सा भी ${n} बार लो: ${spelled(parts)}। कुल ${spelled(fraction(n * (b + a), b))}।`, `Take the ${a}/${b} part ${n} times too: ${spelled(parts)}. In all, ${spelled(fraction(n * (b + a), b))}.`),
        scene: scene(wholes.map((block) => ({ ...block, at: [block.at[0], block.at[1], block.at[2] + rowZ(0, rows) - rowZ(0, n)] as const })), copies(n, a, b, n, rows)) },
    ],
  };
};

/* ------------------------------------------------------------------ idea */

export const times: Idea = {
  id: "times",
  title: t("बार-बार वही हिस्सा", "Same part, many times"),
  gist: t("3 × 2/5 का मतलब है: 2/5 को तीन बार रखो, फिर गिनो कि कितने हिस्से हुए।", "3 × 2/5 means: place 2/5 three times, then count the parts."),
  cover: scene(copies(3, 2, 5)),
  build: tasks([
    {
      say: t("1/4 + 1/4 + 1/4 को छोटे में 3 × 1/4 लिखते हैं। तीनों को रखो।", "1/4 + 1/4 + 1/4 is written 3 × 1/4 for short. Place all three."),
      scene: quarters,
      need: 3,
    },
    {
      say: t("3 × 1/4 कितना हुआ?", "How much is 3 × 1/4?"),
      scene: ([card]) => (card ? onOne(track(THREE, 4), 3, 12) : scene(track(THREE, 4, 0, 2), cards(["3/12", "3/4"], rowZ(1, 2)))),
      notice: ([card]) => (card === "3/4" ? null : t("3/12 ऊपर रखा। वह एक ही 1/4 जितना लंबा है, और हमने तीन रखे हैं।", "We put 3/12 on top. It is only as long as one 1/4, and we placed three.")),
    },
    {
      say: t("अब 3 × 2/5 बनाओ: 2/5 को तीन बार रखो।", "Now make 3 × 2/5: place 2/5 three times."),
      scene: fifths,
      need: 3,
    },
    {
      say: t("3 × 2/5 कितना हुआ? 1/5 के हिस्से गिनो।", "How much is 3 × 2/5? Count the parts of 1/5."),
      scene: ([card]) => {
        if (!card) return scene(SIX, cards(["4/5", "6/5", "6/15"], rowZ(2, 3)));
        return card === "6/15" ? onOne(turns(track(THREE.flatMap(pair), 5), 2), 6, 15) : scene(turns(track(THREE.flatMap(pair), 5), 2));
      },
      notice: ([card]) => (card === "6/5" ? null : card === "4/5"
        ? t("4/5 तो दो ही बार में हो गया था। तीसरी बार के हिस्से भी गिनो।", "We had 4/5 after placing it twice. Count the parts of the third time too.")
        : t("6/15 ऊपर रखा। वह एक ही 2/5 जितना लंबा है, और हमने तीन रखे हैं।", "We put 6/15 on top. It is only as long as one 2/5, and we placed three.")),
    },
  ], {
    say: t("3 × 2/5 = 6/5। हिस्सों की गिनती बढ़ी, नाप वही रही।", "3 × 2/5 = 6/5. There are more parts, but they are the same size."),
    scene: scene(copies(3, 2, 5)),
  }),
  why: [
    { say: t("एक ही हिस्सा बार-बार जोड़ना हो, तो × लिखते हैं: 1/4 + 1/4 + 1/4 = 3 × 1/4।", "To add the same part again and again, we write ×: 1/4 + 1/4 + 1/4 = 3 × 1/4."), scene: scene(copies(3, 1, 4)) },
    { say: t("बार-बार 2 हिस्से और आए: 2, 4, 6। इसलिए 3 × 2/5 = 6/5।", "Each time, 2 more parts came: 2, 4, 6. So 3 × 2/5 = 6/5."), scene: scene(copies(3, 2, 5)) },
    { say: t("नीचे की संख्या को भी 3 गुना करो, तो 6/15 बनेगा। वह एक ही 2/5 जितना है।", "Make the bottom number 3 times as big too, and you get 6/15. That is only as much as one 2/5."), scene: onOne(copies(3, 2, 5), 6, 15) },
    { say: t("2 × 1 1/3 में पूरा भी 2 बार आता है और 1/3 भी 2 बार: 2 2/3।", "In 2 × 1 1/3 the whole comes 2 times and 1/3 comes 2 times: 2 2/3."), scene: scene([0, 1].flatMap((row) => [tray(`w-t${row}`, rowZ(row, 3)), bar({ id: `w${row}`, y: ON_TRAY, z: rowZ(row, 3), named: true })[0]]), copies(2, 1, 3, 2, 3)) },
  ],
  question(seed) {
    return [shortWay, take, everyday, spot, mixed][seed % 5](seed);
  },
};
