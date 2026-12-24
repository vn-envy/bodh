import { BAR, HIGH, ON_TRAY, bar, rowZ, tray, type Block } from "../blocks.ts";
import { explain } from "../explain.ts";
import { add, fraction, gcd, lcm, subtract, type Fraction } from "../fraction.ts";
import { tasks, type Frame, type Idea, type Question, type Slip } from "../lesson.ts";
import { spelled } from "../problem.ts";
import { random } from "../random.ts";
import { t } from "../text.ts";
import { cards, ids, inTurn, piece } from "./add-same.ts";
import { scene, tagged } from "./kit.ts";

const TOP = ON_TRAY + HIGH;
const BACK = rowZ(0, 2);
const FRONT = rowZ(1, 2);

/** Pieces `first`, `first + 1`... of a bar cut into 1/`parts`, cut out of another block. */
const cut = (name: string, parts: number, count: number, from: string, first = 0, z = 0): Block[] =>
  ids(name, count).map((id, index) => ({ ...piece(id, parts, first + index, z), from }));

const third = (z: number) => piece("a", 3, 0, z);
const sixth = (z: number) => piece("b", 6, 2, z);
const sixths = (z: number) => [...cut("a", 6, 2, "a", 0, z), sixth(z)];
const quarters = (z: number) => ids("q", 3).map((id, index) => piece(id, 4, index, z));
const eighths = [0, 1, 2].flatMap((quarter) => cut(`q${quarter}-`, 8, 2, `q${quarter}`, 2 * quarter));

/** Another piece rests on these from the left, so only the last one keeps its name. */
const under = (blocks: readonly Block[]) => [...tagged(blocks.slice(0, -1), undefined), ...blocks.slice(-1)];

/* ------------------------------------------------------------- questions */

/** a/b and c/many, where every 1/b can be cut into parts of 1/many. */
type Pair = Readonly<{ a: number; b: number; c: number; many: number }>;

const PAIRS: Pair[] = [[2, 4], [2, 6], [2, 8], [2, 10], [3, 6], [3, 12], [4, 8], [4, 12], [5, 10], [6, 12]].flatMap(([b, many]) =>
  Array.from({ length: (b - 1) * (many - 1) }, (_, index) => ({ a: 1 + Math.floor(index / (many - 1)), b, c: 1 + (index % (many - 1)), many })))
  .filter(({ a, b, c, many }) => gcd(a, b) === 1 && gcd(c, many) === 1);

const sizeOf = ({ many }: Pair) => many;
const big = ({ a, b }: Pair) => fraction(a, b);
const small = ({ c, many }: Pair) => fraction(c, many);
/** How many parts of 1/many are in a/b. */
const recut = ({ a, b, many }: Pair) => (a * many) / b;
const total = (pair: Pair) => recut(pair) + pair.c;

/** Of parts too narrow for a name each, only the first in a row keeps it. */
const readable = ({ say, scene: { blocks, ...rest } }: Frame): Frame => ({ say, scene: { ...rest, blocks: blocks.map((block) => (block.size[0] < 1.2 && block.at[0] > 1 - BAR / 2 ? { ...block, tag: undefined } : block)) } });

/** Only the bigger parts have to be cut here, so the cutting frame says just that. */
const worked = (kind: "add" | "subtract", pair: Pair): Frame[] => {
  const { b, c, many } = pair;
  const left = recut(pair) - c;
  const [apart, cutting, last] = explain({ kind, a: big(pair), b: small(pair) });
  return [
    apart,
    { ...cutting, say: t(`हरेक 1/${b} को ${many / b} में काटो। अब ${recut(pair)}/${many} और ${c}/${many} हैं।`, `Cut each 1/${b} into ${many / b}. Now we have ${recut(pair)}/${many} and ${c}/${many}.`) },
    kind === "add" ? last : { ...last, say: t(`${c} ${c === 1 ? "हिस्सा" : "हिस्से"} निकालो। ${left} ${left === 1 ? "बचा" : "बचे"}: ${spelled(fraction(left, many))}।`, `Take ${c} away. ${left} ${left === 1 ? "is" : "are"} left: ${spelled(fraction(left, many))}.`) },
  ].map(readable);
};

const onlyBottom = (pair: Pair, top: number): Slip => {
  const { a, b, many } = pair;
  const each = many / b;
  return {
    value: fraction(top, many),
    say: t(`1/${many} की नाप ठीक है। पर 1/${b} कटकर ${each} हिस्से बनता है, इसलिए ${a}/${b} में ${recut(pair)} हैं।`, `Parts of 1/${many} are right. But 1/${b} is cut into ${each} parts, so ${a}/${b} has ${recut(pair)}.`),
  };
};
const BOTH_ADDED = t("ऊपर और नीचे की संख्याएँ अलग-अलग जोड़ दीं। पहले हिस्से एक ही नाप के बनाओ।", "The tops and the bottoms were added. First make the parts the same size.");
const BOTH_TAKEN = t("नीचे की संख्या सिर्फ़ हिस्से की नाप है, उसे घटाते नहीं। पहले हिस्से एक ही नाप के बनाओ।", "The bottom number only tells the size, so it is not taken away. First make the parts the same size.");

/** The first half of an addition: the bigger parts take the size of the smaller ones. */
const rename = (seed: number): Question => {
  const pair = inTurn(seed, PAIRS.filter((each) => each.b > 2 && total(each) < each.many), sizeOf);
  const { a, b, c, many } = pair;
  return {
    problem: { kind: "rename", a: big(pair), d: many },
    ask: t(`${a}/${b} + ${c}/${many} करना है। पहले नाप एक करो: ${a}/${b} = ?/${many}। ऊपर कौन-सी संख्या आएगी?`, `We want ${a}/${b} + ${c}/${many}. First make the sizes match: ${a}/${b} = ?/${many}. Which number goes on top?`),
    scene: scene(
      tray("t-big", BACK), bar({ id: "big", parts: b, take: a, y: ON_TRAY, z: BACK, named: true }),
      tray("t-small", FRONT), bar({ id: "small", parts: many, take: c, y: ON_TRAY, z: FRONT, tag: (index) => (many < 10 || index === 0 ? `1/${many}` : undefined) }),
    ),
    answer: { kind: "amount", value: fraction(recut(pair)), boxes: "whole" },
    slips: [
      { value: fraction(a), say: t(`1/${b} कटकर ${many / b} हिस्से बन गया। इसलिए ऊपर की संख्या भी बदलती है।`, `Each 1/${b} was cut into ${many / b} parts. So the top number changes too.`) },
      { value: fraction(total(pair)), say: t(`यह तो पूरा जोड़ है। अभी सिर्फ़ ${a}/${b} के हिस्से गिनो।`, `That is the whole sum. For now, count only the parts of ${a}/${b}.`) },
    ],
    show: worked("add", pair).slice(0, 2),
  };
};

const cutWhich = (seed: number): Question => {
  const pair = inTurn(seed, PAIRS.filter((each) => total(each) < each.many), sizeOf);
  const { a, b, c, many } = pair;
  const [bigRow, smallRow] = random(seed).shuffle([BACK, FRONT]);
  const [first, second] = bigRow === BACK ? [`${a}/${b}`, `${c}/${many}`] : [`${c}/${many}`, `${a}/${b}`];
  return {
    ask: t(`${first} और ${second} जोड़ने हैं। किसके हिस्से काटें, ताकि नाप एक हो जाए?`, `We want to add ${first} and ${second}. Which bar's parts should we cut to make them all match?`),
    scene: scene(
      tray("t-big", bigRow), bar({ id: "big", parts: b, take: a, y: ON_TRAY, z: bigRow, named: true, tap: () => "big" }),
      tray("t-small", smallRow), bar({ id: "small", parts: many, take: c, y: ON_TRAY, z: smallRow, tap: () => "small", tag: (index) => (many < 10 || index === 0 ? `1/${many}` : undefined) }),
    ),
    answer: { kind: "spot", right: "big" },
    slips: [{ value: "small", say: t(`1/${many} के हिस्से पहले से छोटे हैं। काटने पर वे और छोटे हो जाएँगे।`, `Parts of 1/${many} are already smaller. Cutting makes them even smaller.`) }],
    show: worked("add", pair).slice(0, 2),
  };
};

const tank = (seed: number): Question => {
  const pair = inTurn(seed, PAIRS.filter((each) => total(each) < each.many), sizeOf);
  const { a, b, c, many } = pair;
  const problem = { kind: "add", a: big(pair), b: small(pair) } as const;
  const shorter = gcd(total(pair), many) > 1;
  return {
    problem,
    ask: shorter
      ? t(`टंकी ${a}/${b} भरी थी। ${c}/${many} टंकी पानी और डाला। अब कितनी भरी है? सबसे छोटी संख्याओं में लिखो।`, `A tank was ${a}/${b} full. Then ${c}/${many} of a tank of water was added. How full is it now? Use the smallest numbers.`)
      : t(`टंकी ${a}/${b} भरी थी। ${c}/${many} टंकी पानी और डाला। अब कितनी भरी है?`, `A tank was ${a}/${b} full. Then ${c}/${many} of a tank of water was added. How full is it now?`),
    answer: { kind: "amount", value: add(problem.a, problem.b), boxes: "fraction", simplest: shorter },
    slips: [{ value: fraction(a + c, b + many), say: BOTH_ADDED }, onlyBottom(pair, a + c)],
    show: worked("add", pair),
  };
};

const takeAway = (seed: number): Question => {
  const pair = inTurn(seed, PAIRS.filter((each) => recut(each) > each.c && each.a !== each.c), sizeOf);
  const { a, b, c, many } = pair;
  const problem = { kind: "subtract", a: big(pair), b: small(pair) } as const;
  return {
    problem,
    ask: many === 4 || many === 8
      ? t(`डिब्बे में ${a}/${b} किलो चीनी थी। ${c}/${many} किलो चाय में लग गई। कितनी बची?`, `A tin had ${a}/${b} kg of sugar. Tea used up ${c}/${many} kg. How much is left?`)
      : t(`चिक्की का ${a}/${b} रखा था। फिर पूरी चिक्की का ${c}/${many} खा लिया। कितना बचा?`, `There was ${a}/${b} of a bar of chikki. Then ${c}/${many} of a whole bar was eaten. How much is left?`),
    answer: { kind: "amount", value: subtract(problem.a, problem.b), boxes: "fraction" },
    slips: [
      ...(a > c ? [{ value: fraction(a - c, many - b), say: BOTH_TAKEN }, { value: fraction(a - c, b + many), say: BOTH_TAKEN }, onlyBottom(pair, a - c)] : []),
      { value: add(problem.a, problem.b), say: t("यह तो जोड़ हो गया। यहाँ हिस्सा हटाना है।", "That is adding. Here a part is taken away.") },
    ],
    show: worked("subtract", pair),
  };
};

const pastOne = (seed: number): Question => {
  const pair = random(seed).pick(PAIRS.filter((each) => total(each) > each.many && (each.many === 4 || each.many === 8 || each.many === 10)));
  const { a, b, c, many } = pair;
  const problem = { kind: "add", a: big(pair), b: small(pair) } as const;
  return {
    problem,
    ask: many === 10
      ? t(`घर से बाज़ार ${a}/${b} किलोमीटर है और बाज़ार से स्कूल ${c}/${many} किलोमीटर। कुल रास्ता कितना है?`, `Home to the market is ${a}/${b} km, and the market to school is ${c}/${many} km. How long is the whole way?`)
      : t(`थैले में ${a}/${b} किलो आलू और ${c}/${many} किलो प्याज़ हैं। कुल कितने किलो हुए?`, `A bag holds ${a}/${b} kg of potatoes and ${c}/${many} kg of onions. How many kg in all?`),
    answer: { kind: "amount", value: add(problem.a, problem.b), boxes: "mixed" },
    slips: [{ value: fraction(a + c, b + many), say: BOTH_ADDED }, onlyBottom(pair, a + c)],
    show: worked("add", pair),
  };
};

const CUT_BOTH: readonly (readonly [Fraction, Fraction])[] = [
  [fraction(1, 2), fraction(1, 3)], [fraction(1, 3), fraction(1, 4)], [fraction(2, 3), fraction(1, 4)],
  [fraction(1, 2), fraction(1, 5)], [fraction(1, 2), fraction(2, 5)], [fraction(1, 4), fraction(1, 6)],
];

const cutBoth = (seed: number): Question => {
  const { pick, shuffle } = random(seed);
  const [a, b] = shuffle(pick(CUT_BOTH));
  const problem = { kind: "add", a, b } as const;
  const size = lcm(a.d, b.d);
  return {
    problem,
    ask: t(`खेत के ${a.n}/${a.d} में गेहूँ है और ${b.n}/${b.d} में चना। खेत के कुल कितने हिस्से में फ़सल है?`, `Wheat grows on ${a.n}/${a.d} of a field and gram on ${b.n}/${b.d}. How much of the field has a crop?`),
    answer: { kind: "amount", value: add(a, b), boxes: "fraction" },
    slips: [
      { value: fraction(a.n + b.n, a.d + b.d), say: BOTH_ADDED },
      { value: fraction(a.n + b.n, size), say: t(`1/${size} की नाप ठीक है। पर काटने पर गिनती बढ़ती है, इसलिए ऊपर की संख्याएँ भी बदलेंगी।`, `Parts of 1/${size} are right. But cutting makes more parts, so the top numbers change too.`) },
    ],
    show: explain(problem).map(readable),
  };
};

/* ------------------------------------------------------------------ idea */

const sticksOut = (small: string) => t(`${small} को एक हिस्से पर रखा, तो वह बाहर निकला। हिस्से ज़्यादा छोटे हो गए।`, `We put ${small} on one part, and it sticks out. The parts are too small.`);

export const addDifferent: Idea = {
  id: "add-different",
  title: t("अलग-अलग हिस्से जोड़ो", "Add different-size parts"),
  gist: t("बड़े हिस्सों को काटकर सब एक नाप के बनाओ, फिर गिनो।", "Cut the bigger parts until all the parts match, then count."),
  cover: scene(tray("t0"), third(0), sixth(0)),
  build: tasks([
    {
      say: t("1/3 और 1/6 की नाप अलग है। किसे काटें, ताकि नाप एक हो जाए?", "1/3 and 1/6 are not the same size. Which one should we cut to make them match?"),
      scene: ([picked]) => (picked
        ? scene(tray("t0"), third(0), cut("b", 12, 2, "b", 4))
        : scene(tray("t0"), { ...third(0), tap: "a" }, { ...sixth(0), tap: "b" })),
      notice: ([picked]) => (picked === "a" ? null : t("छोटा टुकड़ा और छोटा हो गया। बड़े टुकड़े को काटो।", "The small piece got even smaller. Cut the bigger piece.")),
    },
    {
      say: t("1/3 को कितने बराबर हिस्सों में काटें, ताकि हरेक 1/6 जितना हो?", "Into how many equal parts should we cut 1/3, so that each matches 1/6?"),
      scene: ([card]) => (card
        ? scene(tray("t0"), under(cut("a", 3 * Number(card), Number(card), "a")), piece("b", 6, 0, 0, TOP))
        : scene(tray("t0", BACK), third(BACK), sixth(BACK), cards(["2", "3", "4"], FRONT))),
      notice: ([card]) => (card === "2" ? null : sticksOut("1/6")),
    },
    {
      say: t("1/3 अब 2/6 बन गया, लंबाई वही रही। कुल कितना है?", "1/3 has become 2/6, just as long as before. How much is there in all?"),
      scene: ([card]) => scene(tray("t0", card ? 0 : BACK), sixths(card ? 0 : BACK), card ? [] : cards(["2/6", "3/6", "2/9"], FRONT)),
      notice: ([card]) => (card === "3/6" ? null : t("1/3 कटकर दो हिस्से बना, और एक हिस्सा पहले से था। गिनो।", "1/3 was cut into two parts, and one part was there already. Count them.")),
    },
    {
      say: t("3/6 और 1/2 बराबर हैं। तो 1/3 + 1/6 = 1/2।", "3/6 and 1/2 are the same. So 1/3 + 1/6 = 1/2."),
      scene: () => scene(tray("t0"), sixths(0), piece("one-2", 2, 0, 0, TOP)),
      button: t("अब घटाकर देखो", "Now try taking away"),
    },
    {
      say: t("3/4 में से 1/8 हटाना है। हरेक चौथाई को कितने हिस्सों में काटें?", "We want to take 1/8 from 3/4. Into how many parts should we cut every quarter?"),
      scene: ([card]) => (card
        ? scene(tray("t0"), [0, 1, 2].flatMap((quarter) => cut(`q${quarter}-`, 4 * Number(card), Number(card), `q${quarter}`, Number(card) * quarter)), piece("e", 8, 0, 0, TOP))
        : scene(tray("t0", BACK), under(quarters(BACK)), piece("e", 8, 0, BACK, TOP), cards(["2", "3", "4"], FRONT))),
      notice: ([card]) => (card === "2" ? null : sticksOut("1/8")),
    },
  ], {
    say: t("3/4 अब 6/8 है। 1/8 हटाया, तो 5/8 बचा।", "3/4 is now 6/8. Take 1/8 away, and 5/8 is left."),
    scene: scene(tray("t0"), eighths.map((block, index) => (index === 5 ? { ...block, look: "ghost" } : block))),
  }),
  why: [
    { say: t("टुकड़े जुड़ तो गए, पर अभी इन्हें गिन नहीं सकते: एक बड़ा है, एक छोटा।", "The pieces are joined, but we cannot count them yet: one is big, one is small."), scene: scene(tray("t0"), third(0), sixth(0)) },
    { say: t("1/3 के दो बराबर हिस्से करो, तो 2/6 बनते हैं। मात्रा नहीं बदली।", "Cut 1/3 into two equal parts and it becomes 2/6. The amount did not change."), scene: scene(tray("t0"), sixths(0)) },
    { say: t("अब सब 1/6 के हैं, इसलिए गिन लो: 2/6 + 1/6 = 3/6, यानी 1/2।", "Now every part is 1/6, so just count: 2/6 + 1/6 = 3/6, which is 1/2."), scene: scene(tray("t0"), sixths(0), piece("one-2", 2, 0, 0, TOP)) },
    { say: t("ऊपर-नीचे सब जोड़ दो, तो 2/9 बनेगा। वह तो अकेले 1/3 से भी कम है।", "Add the tops and the bottoms and you get 2/9. That is less than 1/3 alone."), scene: scene(tray("t0", BACK), third(BACK), sixth(BACK), tray("t1", FRONT), ids("n", 2).map((id, index) => piece(id, 9, index, FRONT))) },
  ],
  question(seed) {
    return [cutWhich, rename, tank, takeAway, Math.floor(seed / 5) % 2 === 0 ? pastOne : cutBoth][seed % 5](seed);
  },
};
