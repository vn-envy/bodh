import { BAR, DEEP, ON_TRAY, bar, rowZ, tray, type Block, type Label } from "../blocks.ts";
import { fraction } from "../fraction.ts";
import { tasks, type Frame, type Idea, type Question } from "../lesson.ts";
import { random } from "../random.ts";
import { t } from "../text.ts";
import { labelled, raised, scene } from "./kit.ts";

const first = (count: number) => Array.from({ length: count }, (_, index) => index);
const lift = (parts: readonly Block[], up: readonly number[]) => parts.map((part, index) => (up.includes(index) ? raised({ ...part, tone: "pick" }) : part));

/** A bar on its tray, some of its parts lifted. */
const cut = (id: string, parts: number, options: Readonly<{ up?: readonly number[]; named?: boolean; tap?: (index: number) => string | undefined; from?: string }> = {}) => {
  const { up = [], named, tap, from } = options;
  return [tray("tray"), ...lift(bar({ id, parts, y: ON_TRAY, named, tap, from }), up)];
};

/** Counts on the table under the lifted quarters, in the order they were lifted. The empty label keeps them inside the picture. */
const counted = (up: readonly number[]): Label[] => [
  ...up.map((part, index) => ({ id: `count-${part}`, at: [-BAR / 2 + (BAR / 4) * (part + 0.5), 0, DEEP / 2 + 1.8] as const, text: `${index + 1}/4` })),
  { id: "room", at: [BAR / 2, 0, DEEP / 2 + 2.4], text: "" },
];

const cards = (names: readonly string[], z = 5): Block[] => names.map((name, index) => ({ id: `card-${name}`, at: [(index - (names.length - 1) / 2) * 4, 0.2, z], size: [3.2, 0.4, 3.6], tone: "pick", tag: name, tap: `card:${name}` }));
const chosen = (picked: readonly string[]) => picked[0]?.split(":")[1];

/* ------------------------------------------------------------- questions */

const naming = (n: number, d: number, up = first(n)): Frame[] => [
  { say: t(`पूरी पट्टी में ${d} बराबर हिस्से हैं, इसलिए हरेक 1/${d} है।`, `The whole bar has ${d} equal parts, so each one is 1/${d}.`), scene: scene(cut("p", d, { named: true })) },
  { say: t(n === 1 ? `हमारे पास 1/${d} का ${n} हिस्सा है: ${n}/${d}।` : `हमारे पास 1/${d} के ${n} हिस्से हैं: ${n}/${d}।`, `We have ${n} part${n === 1 ? "" : "s"} of 1/${d}: ${n}/${d}.`), scene: scene(cut("p", d, { named: true, up })) },
];

const nameIt = (d: number, up: readonly number[]): Question => {
  const n = up.length;
  return {
    problem: { kind: "name", a: fraction(n, d) },
    ask: t("सारे हिस्से बराबर हैं। पट्टी का कितना हिस्सा उठा हुआ है?", "All the parts are equal. What fraction of the bar is lifted?"),
    scene: scene(cut("p", d, { up })),
    answer: { kind: "amount", value: fraction(n, d), boxes: "fraction" },
    slips: [
      { value: fraction(n, d - n), say: t(`नीचे की संख्या में सारे हिस्से गिने जाते हैं, सिर्फ़ बचे हुए ${d - n} नहीं।`, `The bottom number counts all the parts, not only the ${d - n} left behind.`) },
      { value: fraction(d, n), say: t(`${d} सारे हिस्सों की गिनती है, इसे नीचे लिखो। ${n} उठे हुए की गिनती है, इसे ऊपर लिखो।`, `${d} counts all the parts, so write it below. ${n} counts the lifted ones, so write it on top.`) },
      ...(n > 1 ? [{ value: fraction(1, d), say: t(`1/${d} एक हिस्से का नाम है। गिनो, कितने हिस्से उठे हैं।`, `1/${d} is the name of one part. Count how many parts are lifted.`) }] : []),
    ],
    show: naming(n, d, [...up]),
  };
};

const takeIt = (n: number, d: number): Question => ({
  ask: t(`इस पट्टी का ${n}/${d} उठाओ।`, `Take ${n}/${d} of this bar.`),
  scene: scene(cut("p", d, { tap: (index) => `take:${index}` })),
  answer: { kind: "take", count: n },
  show: naming(n, d),
});

const countUp = (n: number, d: number): Question => {
  const list = (and: string) => first(n).map(() => `1/${d}`).join(and);
  return {
    problem: { kind: "multiply", a: fraction(n), b: fraction(1, d) },
    ask: t(`${list(" और ")} मिलकर पट्टी का कितना हिस्सा बनाते हैं?`, `What fraction of the bar do ${list(" and ")} make together?`),
    answer: { kind: "amount", value: fraction(n, d), boxes: "fraction" },
    slips: [
      { value: fraction(n, n * d), say: t(`हिस्से अब भी 1/${d} के ही हैं। साथ रखने से वे और नहीं कटते, इसलिए नीचे ${d} ही रहता है।`, `Each part is still 1/${d}. Putting them together does not cut them, so ${d} stays below.`) },
      { value: fraction(1, d), say: t(`1/${d} तो एक हिस्सा है। गिनो, ऐसे कितने हैं।`, `1/${d} is just one part. Count how many there are.`) },
    ],
    show: [{ say: t(`1/${d} के ${n} हिस्से साथ रखो। यही ${n}/${d} है।`, `Put ${n} parts of 1/${d} together. That is ${n}/${d}.`), scene: scene(tray("tray"), bar({ id: "p", parts: d, take: n, y: ON_TRAY, named: true })) }],
  };
};

const chikki = (d: number, eaten: number, askLeft: boolean): Question => {
  const rest = d - eaten;
  const n = askLeft ? rest : eaten;
  const cutAndEaten = t(`चिक्की के ${d} बराबर टुकड़े हुए। मीना ने ${eaten === 1 ? `${eaten} टुकड़ा खाया` : `${eaten} टुकड़े खाए`}।`, `A bar of chikki is cut into ${d} equal pieces. Meena eats ${eaten}.`);
  return {
    problem: askLeft ? { kind: "subtract", a: fraction(d, d), b: fraction(eaten, d) } : { kind: "name", a: fraction(eaten, d) },
    ask: askLeft
      ? t(`${cutAndEaten.hi} चिक्की का कितना हिस्सा बचा?`, `${cutAndEaten.en} What fraction of it is left?`)
      : t(`${cutAndEaten.hi} उसने चिक्की का कितना हिस्सा खाया?`, `${cutAndEaten.en} What fraction of it did she eat?`),
    answer: { kind: "amount", value: fraction(n, d), boxes: "fraction" },
    slips: [
      { value: fraction(d - n, d), say: askLeft ? t("इतना तो खाया गया। अब बचे हुए टुकड़े गिनो।", "That is how much was eaten. Now count the pieces that are left.") : t("इतना तो बचा हुआ है। अब खाए हुए टुकड़े गिनो।", "That is how much is left. Now count the pieces that were eaten.") },
      { value: fraction(n, d - n), say: t(`नीचे की संख्या में पूरी चिक्की के सारे टुकड़े गिने जाते हैं: ${d}।`, `The bottom number counts all the pieces of the whole bar: ${d}.`) },
    ],
    show: [{
      say: askLeft
        ? t(`हरेक टुकड़ा 1/${d} है। बचे हुए टुकड़े ${rest}, यानी ${rest}/${d}।`, `Each piece is 1/${d}. Pieces left: ${rest}. That is ${rest}/${d}.`)
        : t(`हरेक टुकड़ा 1/${d} है। खाए हुए टुकड़े ${eaten}, यानी ${eaten}/${d}।`, `Each piece is 1/${d}. Pieces eaten: ${eaten}. That is ${eaten}/${d}.`),
      scene: askLeft
        ? scene(tray("tray"), bar({ id: "p", parts: d, y: ON_TRAY, tag: (index) => (index < rest ? `1/${d}` : undefined) }).map((piece, index) => (index < rest ? piece : { ...piece, look: "ghost" as const })))
        : scene(cut("p", d, { named: true, up: first(eaten) })),
    }],
  };
};

/* ------------------------------------------------------------------ idea */

export const nameAPart: Idea = {
  id: "name-a-part",
  title: t("हिस्से का नाम", "Name the part"),
  gist: t("नीचे की संख्या बताती है कि पूरे में कितने बराबर हिस्से हैं, और ऊपर की संख्या कि हमारे पास कितने हैं।", "The bottom number tells how many equal parts make the whole. The top number tells how many we have."),
  cover: scene(cut("p", 4, { named: true, up: [0, 1, 2] })),
  build: tasks([
    {
      say: t("अब पट्टी का 3/4 बनाना है। इसे कितने बराबर हिस्सों में काटें?", "Now let's make 3/4 of a bar. How many equal parts should we cut it into?"),
      scene: (picked) => (picked.length ? scene(cut("four", Number(chosen(picked)), { from: "four" })) : scene(tray("tray"), bar({ id: "four", y: ON_TRAY }), cards(["3", "4", "6"]))),
      notice: (picked) => (chosen(picked) === "4" ? null : chosen(picked) === "3"
        ? t("3 ऊपर की संख्या है। काटने के लिए नीचे की संख्या देखो।", "3 is the top number. To know how to cut, look at the bottom number.")
        : t("6 हिस्से हो गए। 3/4 में नीचे की संख्या देखो।", "That made 6 parts. Look at the bottom number in 3/4.")),
    },
    {
      say: t("हरेक हिस्सा 1/4 है। एक-एक करके उठाओ और 3/4 बनाओ।", "Each part is 1/4. Lift them one by one to make 3/4."),
      scene: (picked) => {
        const up = picked.map((action) => Number(action.split(":")[1]));
        return labelled(scene(cut("four", 4, { named: true, up, from: "four", tap: (index) => (up.includes(index) ? undefined : `lift:${index}`) })), ...counted(up));
      },
      need: 3,
    },
    {
      say: t("1/4, 2/4, 3/4। यानी 3/4 में 1/4 के 3 हिस्से हैं।", "1/4, 2/4, 3/4. So 3/4 is 3 parts of 1/4."),
      scene: () => labelled(scene(cut("four", 4, { named: true, up: [0, 1, 2] })), ...counted([0, 1, 2])),
      button: t("नई पट्टी लो", "Take a new bar"),
    },
    {
      say: t("यह नई पट्टी है। इसका कितना हिस्सा उठा हुआ है?", "Here is a new bar. How much of it is lifted?"),
      scene: () => scene(cut("six", 6, { up: [0, 1] }), cards(["1/6", "2/4", "2/6"])),
      notice: (picked) => (chosen(picked) === "2/6" ? null : chosen(picked) === "1/6"
        ? t("1/6 एक हिस्से का नाम है। यहाँ कितने हिस्से उठे हैं?", "1/6 is the name of one part. How many parts are lifted here?")
        : t("4 तो बचे हुए हिस्से हैं। नीचे की संख्या में सारे हिस्से गिने जाते हैं।", "4 parts are left behind. But the bottom number counts all the parts.")),
    },
  ], {
    say: t("पट्टी में 6 बराबर हिस्से हैं, और उठे हैं 2। यही 2/6 है।", "The bar has 6 equal parts, and 2 are lifted. That is 2/6."),
    scene: scene(cut("six", 6, { named: true, up: [0, 1] })),
  }),
  why: [
    { say: t("नीचे 4 है: पूरी पट्टी 4 बराबर हिस्सों में कटी है।", "The bottom number is 4: the whole bar is cut into 4 equal parts."), scene: scene(cut("p", 4, { named: true })) },
    { say: t("ऊपर 3 है: हमारे पास 1/4 के 3 हिस्से हैं। यही 3/4 है।", "The top number is 3: we have 3 parts of 1/4. That is 3/4."), scene: scene(cut("p", 4, { named: true, up: [0, 1, 2] })) },
    {
      say: t("उसी पट्टी के ज़्यादा हिस्से करो, तो हरेक हिस्सा छोटा हो जाता है।", "Cut the same bar into more parts, and each part gets smaller."),
      scene: scene([4, 6].flatMap((parts, row) => [tray(`tray-${row}`, rowZ(row, 2)), ...bar({ id: `p${parts}`, parts, y: ON_TRAY, z: rowZ(row, 2), named: true })])),
    },
  ],
  question(seed) {
    const { pick, int, shuffle } = random(seed);
    switch (seed % 4) {
      case 0: { const d = pick(seed < 10 ? [3, 4, 5] : [4, 5, 6, 8]); return nameIt(d, shuffle(first(d)).slice(0, int(seed === 0 ? 2 : 1, d - 1))); }
      case 1: { const [n, d] = pick([[2, 3], [3, 4], [2, 5], [3, 5], [4, 5], [2, 6], [5, 6], [3, 8], [5, 8], [7, 8]]); return takeIt(n, d); }
      case 2: { const d = pick([3, 4, 5, 6, 8]); return countUp(int(2, Math.min(d, 4)), d); }
      default: { const [d, eaten] = pick([[4, 1], [4, 3], [5, 2], [5, 3], [6, 1], [6, 2], [6, 5], [8, 3], [8, 5], [8, 7]]); return chikki(d, eaten, seed % 8 === 7); }
    }
  },
};
