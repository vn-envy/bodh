import { BAR, DEEP, HIGH, bar, toneOf, tray, type Block, type Label, type Scene } from "../blocks.ts";
import { compare, equals, formatAsIs as show, fraction, type Fraction } from "../fraction.ts";
import { tasks, type Frame, type Idea, type Question, type Slip } from "../lesson.ts";
import { random } from "../random.ts";
import { t } from "../text.ts";
import { labelled, scene } from "./kit.ts";

/** How long the step from 0 to 1 is drawn, so a line of 1, 2, 3 or 4 steps fits a phone. */
const STEP = [0, BAR, 8, 6, 5];
const RAIL = 0.3;

/** A number line on the table, and the things that can stand on it. */
export function numberLineOf(wholes: number) {
  const step = STEP[wholes];
  const at = (value: number) => (value - wholes / 2) * step;
  const post = (id: string, value: number, wide: number, high: number, tone: Block["tone"]): Block => ({ id, at: [at(value), RAIL + high / 2, 0], size: [wide, high, 1.6], tone });
  return {
    at,
    base: [
      { id: "rail", at: [0, RAIL / 2, 0], size: [wholes * step + 1, RAIL, 1.8], tone: "tray" } as Block,
      ...Array.from({ length: wholes + 1 }, (_, n) => post(`n${n}`, n, 0.36, 1.2, "whole")),
    ],
    names: Array.from({ length: wholes + 1 }, (_, n): Label => ({ id: `name${n}`, at: [at(n), 0, 2.1], text: `${n}` })),
    /** The marks that cut a step into equal parts, on the first `steps` steps. */
    marks: (parts: number, steps = wholes) => Array.from({ length: steps * parts }, (_, index) => index)
      .filter((n) => n % parts !== 0).map((n) => post(`m${n}`, n / parts, 0.2, 0.8, "whole")),
    /** The equal parts of the first step, lying flat between the marks; the first `walked` of them coloured. */
    parts: (parts: number, walked = parts) => Array.from({ length: parts }, (_, index): Block => ({
      id: `s${parts}-${index}`, at: [at((index + 0.5) / parts), RAIL + 0.12, 0], size: [step / parts - 0.44, 0.24, 1.2], tone: toneOf(parts), look: index < walked ? undefined : "dim",
    })),
    /** Pieces lying end to end behind the line, starting at 0. Names only where they can be read; a flag at the end of piece `flagAt` hides a narrow one. */
    laid: (count: number, parts: number, flagAt = 0) => Array.from({ length: count }, (_, index): Block => ({
      id: `p${parts}-${index}`, at: [at((index + 0.5) / parts), HIGH / 2, -1.2 - DEEP / 2], size: [step / parts - (parts === 1 ? 0 : 0.14), HIGH, DEEP], tone: toneOf(parts),
      tag: parts === 1 ? "1" : step / parts < (index + 1 === flagAt ? 2.9 : 1.4) ? undefined : `1/${parts}`,
    })),
    flag: (value: Fraction, tag = show(value), id = "flag"): Block[] => [
      { id: `${id}-pole`, at: [at(value.n / value.d), RAIL + 2.7, 0], size: [0.26, 5.4, 0.26], tone: "mark" },
      { id, at: [at(value.n / value.d) + 0.85, RAIL + 5.55, 0], size: [2, 0.3, 2.9], tone: "pick", tag },
    ],
    /** A place to plant the flag. */
    pin: (value: Fraction): Block[] => {
      const tap = `plant:${show(value)}`;
      const x = at(value.n / value.d);
      return [
        { id: `${tap}-pole`, at: [x, RAIL + 0.4, 0], size: [0.26, 0.8, 0.26], tone: "mark", tap },
        { id: tap, shape: "ball", at: [x, RAIL + 1.5, 0], size: [1.7, 1.7, 1.7], tone: "mark", tap },
      ];
    },
  };
}
type Line = ReturnType<typeof numberLineOf>;

export const onLine = ({ base, names }: Line, ...blocks: readonly (readonly Block[])[]): Scene => labelled({ blocks: [...base, ...blocks.flat()] }, ...names);

const pins = (line: Line, values: readonly Fraction[]) => values.flatMap(line.pin);
const chosen = (tap: string) => {
  const [n, d = 1] = tap.split(":")[1].split("/").map(Number);
  return fraction(n, d);
};

const short = numberLineOf(1);
const long = numberLineOf(2);
const [thirds, quarters] = [3, 4].map((d) => (n: number) => fraction(n, d));

/** Handfuls of marks to choose from, in front of the line. The chosen ones spread out evenly along it. */
const HANDFULS = [2, 3, 4];
const mark = (count: number, index: number): Block => ({ id: `mark${count}-${index}`, at: [short.at((index + 1) / (count + 1)), RAIL + 0.6, 0], size: [0.36, 1.2, 1.6], tone: "mark" });
const spread = (count: number) => Array.from({ length: count }, (_, index) => mark(count, index));
const groupAt = (group: number) => (group - 1) * 4.4;
const handfuls = HANDFULS.flatMap((count, group): Block[] => [
  { id: `hand${count}`, at: [groupAt(group), 0.1, 6.4], size: [3.6, 0.2, 2.6], tone: "tray", tap: `marks:${count}` },
  ...spread(count).map((block, index): Block => ({ ...block, at: [groupAt(group) + (index - (count - 1) / 2) * 0.8, 0.8, 6.4], tap: `marks:${count}` })),
]);
const counts = HANDFULS.map((count, group): Label => ({ id: `count${count}`, at: [groupAt(group), 0, 8.7], text: `${count}` }));

/* ------------------------------------------------------------- questions */

/** 7/4 is also 1 3/4; 6/8 is left alone, since a second name for it is the next idea. */
const named = ({ n, d }: Fraction) => (n < d ? `${n}/${d}` : `${n}/${d} = ${Math.floor(n / d)} ${n % d}/${d}`);

const walk = (line: Line, value: Fraction): Frame[] => [
  { say: t(`0 से 1 तक ${value.d} बराबर हिस्से हैं। हरेक 1/${value.d} है।`, `From 0 to 1 there are ${value.d} equal parts. Each one is 1/${value.d}.`), scene: onLine(line, line.marks(value.d), line.laid(value.d, value.d)) },
  { say: t(`0 से ${value.n} ${value.n === 1 ? "हिस्सा" : "हिस्से"} चलो। यह जगह ${named(value)} है।`, `Walk ${value.n} part${value.n === 1 ? "" : "s"} from 0. This place is ${named(value)}.`), scene: onLine(line, line.marks(value.d), line.laid(value.n, value.d, value.n), line.flag(value)) },
];

const COUNTED_ZERO = t("0 पर अभी चलना शुरू नहीं हुआ। वहाँ से एक-एक हिस्सा गिनो।", "At 0 you have not walked yet. Count each part after it.");
const FROM_THE_END = t("यह 1 की तरफ़ से गिना है। गिनती 0 से शुरू होती है।", "This is counted back from 1. Start counting at 0.");

const plant = (goal: Fraction): Question => {
  const slips: Slip[] = [
    { value: `plant:${goal.d}/${goal.d}`, say: t("यह तो पूरा 1 है। तुम्हें उससे पहले रुकना है।", "This is the whole 1. You need to stop before it.") },
    ...(goal.n > 1 ? [{ value: `plant:${goal.n - 1}/${goal.d}`, say: COUNTED_ZERO }] : []),
    ...(goal.d - goal.n !== goal.n && goal.d - goal.n !== goal.n - 1 ? [{ value: `plant:${goal.d - goal.n}/${goal.d}`, say: FROM_THE_END }] : []),
  ];
  return {
    problem: { kind: "name", a: goal },
    ask: t(`झंडा ${show(goal)} पर लगाओ।`, `Plant the flag at ${show(goal)}.`),
    scene: onLine(short, pins(short, Array.from({ length: goal.d }, (_, index) => fraction(index + 1, goal.d)))),
    answer: { kind: "spot", right: `plant:${show(goal)}` },
    slips,
    show: walk(short, goal),
  };
};

const read = (line: Line, value: Fraction, slips: readonly Slip[]): Question => ({
  problem: { kind: "name", a: value },
  ask: t("झंडा किस संख्या पर है?", "What number is the flag at?"),
  scene: onLine(line, line.marks(value.d), line.flag(value, "?")),
  answer: { kind: "amount", value, boxes: value.n > value.d ? "mixed" : "fraction" },
  slips: slips.filter((slip) => !equals(slip.value as Fraction, value)),
  show: walk(line, value),
});

const readShort = ({ n, d }: Fraction) => read(short, fraction(n, d), [
  { value: fraction(n + 1, d), say: COUNTED_ZERO },
  { value: fraction(n + 1, d + 1), say: COUNTED_ZERO },
  { value: fraction(n, d - 1), say: t(`${d - 1} निशान हैं, पर हिस्से गिनो: 0 से 1 तक ${d} हिस्से।`, `There are ${d - 1} marks, but count the parts: ${d} parts from 0 to 1.`) },
  { value: fraction(d - n, d), say: FROM_THE_END },
]);

const readLong = (wholes: number, { n, d }: Fraction) => read(numberLineOf(wholes), fraction(n, d), [
  { value: fraction(n % d, d), say: t(`यह तो ${Math.floor(n / d)} के बाद का हिस्सा है। गिनती 0 से करो।`, `That is only the bit after ${Math.floor(n / d)}. Count from 0.`) },
  { value: fraction(n, wholes * d), say: t(`एक पूरा 1 पर ख़त्म होता है, रेखा के आख़िर में नहीं। एक पूरे में ${d} हिस्से हैं।`, `One whole ends at 1, not at the end of the line. One whole has ${d} parts.`) },
  { value: fraction(n + 1, d), say: COUNTED_ZERO },
]);

const ribbon = (parts: number): Question => ({
  problem: { kind: "subtract", a: fraction(parts), b: fraction(1) },
  ask: t(`रिबन के ${parts} बराबर हिस्से करने हैं। कैंची कितनी बार चलानी है?`, `A ribbon must become ${parts} equal parts. How many cuts does it need?`),
  scene: scene(bar({ id: "ribbon" })),
  answer: { kind: "amount", value: fraction(parts - 1), boxes: "whole" },
  slips: [{ value: fraction(parts), say: t(`${parts} बार काटने से ${parts + 1} हिस्से बनेंगे। पहले एक बार काटकर गिनो।`, `${parts} cuts would make ${parts + 1} parts. Try one cut first, and count.`) }],
  show: [
    { say: t("एक बार काटो, तो 2 हिस्से बनते हैं। आगे जितनी बार काटो, उतने हिस्से और बढ़ते हैं।", "One cut makes 2 parts. Every cut adds one more part."), scene: scene(tray("t"), bar({ id: "half", parts: 2, y: RAIL, gap: 0.5, tone: "whole" })) },
    { say: t(`${parts - 1} बार काटने से ${parts} हिस्से बने। दोनों सिरों पर नहीं काटना है।`, `${parts - 1} cuts make ${parts} parts. The two ends need no cut.`), scene: scene(tray("t"), bar({ id: "p", parts, y: RAIL, gap: 0.4, named: true })) },
  ],
});

const EASY = [[3, 4], [2, 5], [1, 3], [4, 5], [1, 4], [2, 3], [3, 5], [5, 6]].map(([n, d]) => fraction(n, d));

/** Each number with a line longer than 1, where "the whole line is one" and "between the two digits" land somewhere else. */
const LONGER = [[3, 4, 4], [2, 3, 3], [1, 2, 4], [1, 4, 4], [2, 5, 4], [1, 3, 3], [1, 2, 2], [3, 5, 4]] as const;
const longer = ([n, d, wholes]: (typeof LONGER)[number]): Question => {
  const line = numberLineOf(wholes);
  const [goal, stretched, between] = [fraction(n, d), fraction(n * wholes, d), fraction(n + d, 2)];
  return {
    problem: { kind: "name", a: goal },
    ask: t(`इस लंबी रेखा पर ${show(goal)} कहाँ है? वहाँ झंडा लगाओ।`, `Where is ${show(goal)} on this longer line? Plant the flag there.`),
    scene: onLine(line, pins(line, [goal, stretched, between].sort(compare))),
    answer: { kind: "spot", right: `plant:${show(goal)}` },
    slips: [
      { value: `plant:${show(stretched)}`, say: t(`एक पूरा 1 पर ख़त्म होता है, रेखा के आख़िर में नहीं। ${show(goal)} उससे कम है।`, `One whole ends at 1, not at the end of the line. ${show(goal)} is less than that.`) },
      { value: `plant:${show(between)}`, say: t(`${show(goal)} एक संख्या है, ${n} और ${d} के बीच की जगह नहीं। यह एक पूरे से कम है।`, `${show(goal)} is one number, not a place between ${n} and ${d}. It is less than one whole.`) },
    ],
    show: walk(line, goal),
  };
};

const road = (value: Fraction): Question => {
  const { n, d } = value;
  const slips: Slip[] = [
    { value: fraction(1, d), say: t(`यह एक हिस्सा है। दुकान ${n} हिस्से दूर है।`, `That is one part. The stall is ${n} parts away.`) },
    { value: fraction(d - n, d), say: t("यह तो दुकान के बाद बची हुई सड़क है। शुरू से गिनो।", "That is the road left after the stall. Count from the start.") },
    { value: fraction(d, n), say: t("यह 1 किलोमीटर से ज़्यादा है, पर दुकान सड़क ख़त्म होने से पहले है।", "That is more than 1 km, but the stall comes before the end of the road.") },
  ];
  return {
    problem: { kind: "name", a: value },
    ask: t(`1 किलोमीटर की सड़क पर ${d} बराबर हिस्सों के निशान हैं। चाय की दुकान शुरू से ${n} हिस्से आगे है। वह शुरू से कितने किलोमीटर दूर है?`, `A 1 km road is marked into ${d} equal parts. A tea stall is ${n} parts from the start. How many km is that?`),
    scene: onLine(short, short.marks(d)),
    answer: { kind: "amount", value, boxes: "fraction" },
    slips: slips.filter((slip) => !equals(slip.value as Fraction, value)),
    show: walk(short, value),
  };
};

/* ------------------------------------------------------------------ idea */

export const numberLine: Idea = {
  id: "number-line",
  title: t("संख्या रेखा पर", "On the number line"),
  gist: t("रेखा पर हरेक भिन्न की एक जगह होती है: 0 से बराबर हिस्से गिनो।", "A fraction is a place on the line: count equal parts from 0."),
  cover: onLine(short, short.marks(4), short.parts(4, 3), short.flag(quarters(3))),
  build: tasks([
    {
      say: t("1/4 के 7 टुकड़े रेखा पर 0 से बिछे हैं। ये कहाँ ख़त्म होते हैं?", "7 pieces of 1/4 lie along a line from 0. Where do they end?"),
      scene: ([pin]) => onLine(long, long.marks(4), long.laid(7, 4, pin ? chosen(pin).n : 0), pin ? long.flag(chosen(pin), "?") : pins(long, [6, 7, 8].map(quarters))),
      notice: ([pin]) => (chosen(pin).n === 7 ? null : chosen(pin).n < 7
        ? t("आख़िरी टुकड़ा यहाँ से आगे जाता है। देखो, वह कहाँ रुकता है।", "The last piece goes on past here. See where it stops.")
        : t("टुकड़े यहाँ तक नहीं पहुँचे। देखो, आख़िरी टुकड़ा कहाँ रुकता है।", "The pieces do not reach this far. See where the last one stops.")),
    },
    {
      say: t("यह जगह 7/4 है। अब टुकड़े हटाकर देखो।", "This place is 7/4. Now take the pieces away."),
      scene: () => onLine(long, long.marks(4), long.laid(7, 4, 7), long.flag(quarters(7))),
      button: t("टुकड़े हटाओ", "Take the pieces away"),
    },
    {
      say: t("टुकड़े हट गए, पर 7/4 वहीं है। अब 3/4 कहाँ होगा?", "The pieces are gone, but 7/4 stays put. Where will 3/4 be?"),
      scene: ([pin]) => onLine(long, long.marks(4), long.flag(quarters(7)), pin
        ? [...long.flag(chosen(pin), "?", "guess"), ...(chosen(pin).n > 4 ? long.laid(1, 1) : long.laid(chosen(pin).n, 4, chosen(pin).n))]
        : pins(long, [2, 3, 6].map(quarters))),
      notice: ([pin]) => (chosen(pin).n === 3 ? null : chosen(pin).n < 3
        ? t("यहाँ तक सिर्फ़ 2 टुकड़े आते हैं। निशान नहीं, 0 से टुकड़े गिनो।", "Only 2 pieces fit up to here. Count pieces from 0, not marks.")
        : t("यह 1 से आगे है। पर 3/4 तो एक पूरे से कम है।", "This is past 1. But 3/4 is less than one whole.")),
    },
    {
      say: t("नई रेखा पर 3 बराबर हिस्से चाहिए। 0 और 1 के बीच कितने निशान लगाने हैं?", "On a new line we want 3 equal parts. How many marks go between 0 and 1?"),
      scene: ([marks]) => (marks
        ? onLine(short, spread(chosen(marks).n), short.parts(chosen(marks).n + 1))
        : labelled(onLine(short, handfuls), ...short.names, ...counts)),
      notice: ([marks]) => {
        const count = chosen(marks).n;
        return count === 2 ? null : t(`${count} निशानों से ${count + 1} हिस्से बन गए। निशान नहीं, हिस्से गिनो।`, `${count} marks made ${count + 1} parts. Count the parts, not the marks.`);
      },
    },
    {
      say: t("2 निशान, 3 बराबर हिस्से। अब 2/3 पर झंडा लगाओ।", "2 marks, 3 equal parts. Now plant the flag at 2/3."),
      scene: ([pin]) => onLine(short, spread(2), short.parts(3, pin ? chosen(pin).n : 3), pin ? short.flag(chosen(pin), "?") : pins(short, [1, 2, 3].map(thirds))),
      notice: ([pin]) => (chosen(pin).n === 2 ? null : chosen(pin).n < 2
        ? t("यहाँ तक सिर्फ़ 1 हिस्सा हुआ। 0 से 2 हिस्से चलो।", "Up to here is only 1 part. Walk 2 parts from 0.")
        : t("यहाँ तक पूरे 3 हिस्से हो गए। 0 से 2 हिस्से चलो।", "Up to here is all 3 parts. Walk 2 parts from 0.")),
    },
  ], {
    say: t("2/3 रेखा पर एक जगह है: 0 से 2 हिस्से आगे।", "2/3 is a place on the line: 2 parts on from 0."),
    scene: onLine(short, spread(2), short.parts(3, 2), short.flag(thirds(2))),
  }),
  why: [
    { say: t("टुकड़े यहाँ ख़त्म होते हैं, इसलिए इस जगह का नाम 3/4 है।", "The pieces end here, so this place is called 3/4."), scene: onLine(short, short.marks(4), short.laid(3, 4, 3), short.flag(quarters(3))) },
    { say: t("टुकड़े हटा दो, तब भी जगह वही है। 3/4 एक संख्या है।", "Take the pieces away, and the place stays. 3/4 is a number."), scene: onLine(short, short.marks(4), short.flag(quarters(3))) },
    { say: t("0 और 1 के बीच 3 निशान 4 हिस्से बनाते हैं। इसलिए हिस्से गिनो।", "3 marks between 0 and 1 make 4 parts. So count the parts."), scene: onLine(short, short.marks(4), short.parts(4)) },
    { say: t("3/4 एक पूरे से कम है, इसलिए वह 1 से पहले है, 3 के पास नहीं।", "3/4 is less than one whole, so it sits before 1, not near 3."), scene: onLine(numberLineOf(4), numberLineOf(4).marks(4, 1), numberLineOf(4).flag(quarters(3))) },
  ],
  question(seed) {
    const { pick, int } = random(seed);
    const turn = Math.floor(seed / 6);
    switch (seed % 6) {
      case 0: return plant(EASY[turn % EASY.length]);
      case 1: {
        const d = int(3, 8);
        return readShort(fraction(int(1, d - 1), d));
      }
      case 2: return ribbon(int(3, 9));
      case 3: return longer(LONGER[turn % LONGER.length]);
      case 4: {
        const d = pick([4, 5, 8, 10]);
        return road(fraction(int(2, d - 1), d));
      }
      default: {
        const wholes = pick([2, 3]);
        const d = int(2, wholes === 2 ? 5 : 4);
        return readLong(wholes, fraction(d * int(1, wholes - 1) + int(1, d - 1), d));
      }
    }
  },
};
