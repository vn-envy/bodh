import { BAR, HIGH, ON_TRAY, bar, length, rowZ, tray, type Block, type Tone } from "../blocks.ts";
import { fraction } from "../fraction.ts";
import { tasks, type Idea, type Question, type Slip } from "../lesson.ts";
import { random } from "../random.ts";
import { t, type Text } from "../text.ts";
import { blade, raised, scene, tagged } from "./kit.ts";

/** One bar cut into pieces of these lengths; the bar is 12 long. */
function cut(id: string, sizes: readonly number[], tone: Tone, options: Readonly<{ z?: number; from?: string }> = {}): Block[] {
  const { z = 0, from } = options;
  const gap = 0.14;
  return sizes.map((size, index) => {
    const start = sizes.slice(0, index).reduce((sum, one) => sum + one, 0);
    return { ...length(`${id}-${start}`, (size - gap) / BAR, { left: -BAR / 2 + start + gap / 2, y: ON_TRAY, z, tone }), from };
  });
}

/** Pieces in one pile, longest at the bottom, left ends together, so any difference sticks out. */
const piled = (pieces: readonly Block[]) => pieces
  .toSorted((one, other) => other.size[0] - one.size[0])
  .map((piece, level): Block => ({ ...piece, at: [-BAR / 2 + piece.size[0] / 2, ON_TRAY + HIGH * (level + 0.5), 0] }));

const cutsOf = (picked: readonly string[]) => picked.map((action) => Number(action.split(":")[1])).toSorted((one, other) => one - other);
const between = (cuts: readonly number[]) => [...cuts, BAR].map((end, index) => end - (cuts[index - 1] ?? 0));

const LEFT = [1.5, 3, 4.5];
const RIGHT = [7.5, 9, 10.5];
const THIRDS = [2, 4, 6, 8, 10];
const quarters = tagged(cut("half", [3, 3, 3, 3], "d4", { from: "half-" }), "1/4");
const thirds = tagged(cut("new", [4, 4, 4], "d3"), "1/3");
const card = (name: string, x: number): Block => ({ id: `card-${name}`, at: [x, 0.2, 5], size: [3.2, 0.4, 3.6], tone: "pick", tag: name, tap: `name:${name}` });

/* ------------------------------------------------------------- questions */

const lift = (pieces: readonly Block[], up: number) => pieces.map((piece, index) => (index === up ? raised({ ...piece, tone: "pick" }) : piece));
const named = (parts: number) => [{
  say: t(`${parts} बराबर हिस्से हैं, इसलिए एक हिस्सा 1/${parts} है।`, `There are ${parts} equal parts, so one part is 1/${parts}.`),
  scene: scene(tray("tray"), bar({ id: "p", parts, y: ON_TRAY, named: true })),
}];
/** The name written upside down, such as 4/1 for 1/4. */
const upsideDown = (parts: number): Slip => ({
  value: fraction(parts),
  say: t(`${parts} सारे बराबर हिस्सों की गिनती है, इसे नीचे लिखो। एक हिस्से का 1 ऊपर लिखो।`, `${parts} counts all the equal parts, so write it below. Write 1, for one part, on top.`),
});

const OTHERS = {
  3: { uneven: [[6, 3, 3], [3, 3, 6], [6, 4, 2], [2, 5, 5]], count: [4, 2] },
  4: { uneven: [[4, 4, 2, 2], [2, 4, 4, 2], [6, 2, 2, 2], [1.5, 4.5, 4.5, 1.5]], count: [3, 2] },
};
const equalSizes = (parts: number) => Array.from({ length: parts }, () => BAR / parts);

const which = (seed: number): Question => {
  const { pick, shuffle } = random(seed);
  const parts = pick([3, 4] as const);
  const count = pick(OTHERS[parts].count);
  const bars = shuffle([
    { id: "equal", sizes: equalSizes(parts) },
    { id: "uneven", sizes: pick(OTHERS[parts].uneven) },
    { id: "count", sizes: equalSizes(count) },
  ]);
  return {
    ask: t(`किस पट्टी का हरेक टुकड़ा 1/${parts} है? उसे छुओ।`, `In which bar is every piece 1/${parts}? Tap it.`),
    scene: scene(bars.flatMap(({ id, sizes }, row) => [
      tray(`tray-${row}`, rowZ(row, 3)),
      ...cut(id, sizes, `d${parts}`, { z: rowZ(row, 3) }).map((piece) => ({ ...piece, tap: id })),
    ])),
    answer: { kind: "spot", right: "equal" },
    slips: [
      { value: "uneven", say: t(`${parts} टुकड़े हैं, पर बराबर नहीं। कोई बड़ा है, कोई छोटा।`, `There are ${parts} pieces, but they are not equal. Some are bigger and some are smaller.`) },
      { value: "count", say: t(`टुकड़े बराबर हैं, पर ${count} हैं। 1/${parts} के लिए ${parts} चाहिए।`, `The pieces are equal, but there are ${count}. For 1/${parts} we need ${parts}.`) },
    ],
    show: named(parts),
  };
};

const onePart = (parts: number, up: number): Question => ({
  problem: { kind: "name", a: fraction(1, parts) },
  ask: t("ये टुकड़े बराबर हैं। उठा हुआ टुकड़ा पट्टी का कितना हिस्सा है?", "These pieces are equal. What fraction of the bar is the lifted piece?"),
  scene: scene(tray("tray"), lift(bar({ id: "p", parts, y: ON_TRAY }), up)),
  answer: { kind: "amount", value: fraction(1, parts), boxes: "fraction" },
  slips: [
    upsideDown(parts),
    ...(parts === 2 ? [] : [{ value: fraction(1, 2), say: t("1/2 तब होता है जब 2 बराबर टुकड़े हों। यहाँ टुकड़े गिनो।", "It is 1/2 when there are 2 equal pieces. Count the pieces here.") }]),
  ],
  show: named(parts),
});

const SHARED = [t("चिक्की", "bar of chikki"), t("रिबन", "ribbon")];

const friends = (parts: number, thing: Text): Question => ({
  problem: { kind: "divide", a: fraction(1), b: fraction(parts) },
  ask: t(`${parts} दोस्त एक ${thing.hi} बराबर बाँटते हैं। हरेक को उसका कितना हिस्सा मिला?`, `${parts} friends share one ${thing.en} equally. What fraction of it does each one get?`),
  scene: scene(tray("tray"), bar({ id: "p", y: ON_TRAY })),
  answer: { kind: "amount", value: fraction(1, parts), boxes: "fraction" },
  slips: [
    { value: fraction(1, 2), say: t(`आधा तब मिलता है जब 2 दोस्त हों। यहाँ ${parts} हैं।`, `You get a half when there are 2 friends. Here there are ${parts}.`) },
    upsideDown(parts),
  ],
  show: named(parts),
});

const howLong = (total: number, parts: number): Question => {
  const each = total / parts;
  const halved = [total / 2, total / 4].filter((value) => Number.isInteger(value) && value !== each && value !== parts);
  return {
    problem: { kind: "of", a: fraction(1, parts), n: total },
    ask: t(`${total} सेंटीमीटर का रिबन ${parts} बराबर हिस्सों में कटा। एक हिस्सा कितना लंबा है?`, `A ribbon ${total} centimetres long is cut into ${parts} equal parts. How long is one part?`),
    scene: scene(tray("tray"), bar({ id: "p", parts, y: ON_TRAY })),
    answer: { kind: "amount", value: fraction(each), boxes: "whole" },
    slips: [
      { value: fraction(parts), say: t(`${parts} तो हिस्सों की गिनती है। सब मिलकर ${total} सेंटीमीटर हैं, तो एक कितना है?`, `${parts} is how many parts there are. Together they make ${total} centimetres, so how long is one?`) },
      ...halved.map((value) => ({ value: fraction(value), say: t(`${value} सेंटीमीटर के टुकड़े करो, तो ${total / value} हिस्से बनते हैं। हमें ${parts} बराबर हिस्से चाहिए।`, `Pieces of ${value} centimetres make ${total / value} parts. We need ${parts} equal parts.`) })),
    ],
    show: [{ say: t(`${parts} बराबर हिस्से, हरेक ${each} का: ${parts} × ${each} = ${total}।`, `${parts} equal parts of ${each} each: ${parts} × ${each} = ${total}.`), scene: scene(tray("tray"), tagged(bar({ id: "p", parts, y: ON_TRAY }), `${each}`)) }],
  };
};

/** Pieces that are not equal. Neighbours are chosen so the eye can compare them with the lifted one. */
const ODD: readonly Readonly<{ sizes: readonly number[]; up: number }>[] = [
  { sizes: [6, 3, 3], up: 1 }, { sizes: [6, 3, 3], up: 0 }, { sizes: [3, 3, 6], up: 0 }, { sizes: [3, 3, 6], up: 2 },
  { sizes: [4, 2, 2, 4], up: 0 }, { sizes: [2, 2, 4, 4], up: 2 }, { sizes: [8, 4], up: 1 }, { sizes: [4, 8], up: 0 },
];

const oddOne = ({ sizes, up }: (typeof ODD)[number]): Question => {
  const parts = BAR / sizes[up];
  return {
    problem: { kind: "name", a: fraction(1, parts) },
    ask: t("ये टुकड़े बराबर नहीं हैं। उठा हुआ टुकड़ा पट्टी का कितना हिस्सा है?", "These pieces are not equal. What fraction of the bar is the lifted piece?"),
    scene: scene(tray("tray"), lift(cut("p", sizes, "whole"), up)),
    answer: { kind: "amount", value: fraction(1, parts), boxes: "fraction" },
    slips: [{ value: fraction(1, sizes.length), say: t(`टुकड़े ${sizes.length} हैं, पर बराबर नहीं। सोचो, उठे हुए टुकड़े जैसे कितने टुकड़े पट्टी भर देंगे?`, `There are ${sizes.length} pieces, but they are not equal. How many like the lifted one would fill the bar?`) }],
    show: [{
      say: t(`इसी नाप के ${parts} टुकड़े पूरी पट्टी भरते हैं, इसलिए यह 1/${parts} है।`, `${parts} pieces of this size fill the whole bar, so it is 1/${parts}.`),
      scene: scene(tray("back", rowZ(0, 2)), lift(cut("p", sizes, "whole", { z: rowZ(0, 2) }), up), tray("front", rowZ(1, 2)), bar({ id: "copy", parts, y: ON_TRAY, z: rowZ(1, 2), named: true })),
    }],
  };
};

/* ------------------------------------------------------------------ idea */

export const equalParts: Idea = {
  id: "equal-parts",
  title: t("बराबर हिस्से", "Equal parts"),
  gist: t("नीचे की संख्या बताती है कि पूरे में कितने बराबर हिस्से हैं।", "The bottom number tells how many equal parts make the whole."),
  cover: scene(tray("tray"), thirds),
  build: tasks([
    {
      say: t("अब चार दोस्त हैं। दोनों आधे टुकड़े काटो, ताकि चारों को बराबर मिले।", "Now there are four friends. Cut both halves so that all four get the same."),
      scene: (picked) => {
        const cuts = cutsOf(picked);
        if (cuts.length === 2) return scene(tray("tray"), piled(cut("half", between([cuts[0], 6, cuts[1]]), "d4", { from: "half-" })));
        const open = [LEFT, RIGHT].filter((side) => !side.some((at) => cuts.includes(at))).flat();
        return scene(tray("tray"), cut("half", between([...cuts, 6].toSorted((one, other) => one - other)), "d2", { from: cuts.length ? "half-" : undefined }), open.map((at) => blade(at, `cut:${at}`)));
      },
      need: 2,
      notice: (picked) => (cutsOf(picked).join() === "3,9" ? null : t("एक के ऊपर एक रखा, तो सब बराबर नहीं निकले। किसी को ज़्यादा मिला।", "Put one on the other, and they do not all match. Someone got more.")),
    },
    {
      say: t("चारों बराबर! पूरी पट्टी के 4 बराबर हिस्से हैं, इसलिए हरेक 1/4 है।", "All four match! The whole bar has 4 equal parts, so each one is 1/4."),
      scene: () => scene(tray("tray"), piled(quarters)),
      button: t("नई पट्टी लो", "Take a new bar"),
    },
    {
      say: t("अब तीन दोस्त हैं। दो जगह काटो, ताकि तीनों को बराबर मिले।", "Now there are three friends. Cut in two places so that all three get the same."),
      scene: (picked) => {
        const cuts = cutsOf(picked);
        const pieces = cuts.length ? cut("new", between(cuts), "d3", { from: "new-" }) : cut("new", [BAR], "whole");
        return scene(tray("tray"), cuts.length === 2 ? piled(pieces) : [...pieces, ...THIRDS.filter((at) => !cuts.includes(at)).map((at) => blade(at, `cut:${at}`))]);
      },
      need: 2,
      notice: (picked) => {
        const cuts = cutsOf(picked);
        if (cuts.join() === "4,8") return null;
        return cuts.includes(6)
          ? t("बीच में काटने से एक को आधी पट्टी मिल गई। बाक़ी दो को कम मिला।", "The cut in the middle gave one friend half the bar. The other two got less.")
          : t("टुकड़े तीन हैं, पर बराबर नहीं। देखो, एक बाहर निकला हुआ है।", "There are three pieces, but they do not match. Look, one sticks out.");
      },
    },
    {
      say: t("तीनों बराबर! तो इनमें से एक हिस्से का नाम क्या होगा?", "All three match! So what is the name of one part?"),
      scene: () => scene(tray("tray"), piled(cut("new", [4, 4, 4], "d3", { from: "new-" })), card("1/2", -4), card("1/3", 0), card("1/4", 4)),
      notice: ([picked]) => (picked === "name:1/3" ? null : picked === "name:1/2"
        ? t("1/2 तब होता है जब 2 बराबर हिस्से हों। यहाँ हिस्से गिनो।", "It is 1/2 when there are 2 equal parts. Count the parts here.")
        : t("1/4 तब होता है जब 4 बराबर हिस्से हों। यहाँ हिस्से गिनो।", "It is 1/4 when there are 4 equal parts. Count the parts here.")),
    },
  ], {
    say: t("4 बराबर हिस्से हों तो हरेक 1/4 है, और 3 हों तो 1/3।", "With 4 equal parts, each one is 1/4. With 3, each one is 1/3."),
    scene: scene(tray("back", rowZ(0, 2)), bar({ id: "q", parts: 4, y: ON_TRAY, z: rowZ(0, 2), named: true }), tray("tray", rowZ(1, 2)), tagged(cut("new", [4, 4, 4], "d3", { z: rowZ(1, 2) }), "1/3")),
  }),
  why: [
    { say: t("यहाँ तीन टुकड़े हैं, पर एक बड़ा है। इनमें से कोई 1/3 नहीं है।", "Here are three pieces, but one is bigger. None of them is 1/3."), scene: scene(tray("tray"), cut("p", [6, 3, 3], "d3")) },
    { say: t("अब तीनों बराबर हैं, इसलिए हरेक 1/3 है।", "Now all three are equal, so each one is 1/3."), scene: scene(tray("tray"), tagged(cut("p", [4, 4, 4], "d3"), "1/3")) },
    {
      say: t("1/2, 1/3 और 1/4 भिन्न हैं। नीचे की संख्या बताती है कि पूरी पट्टी में कितने बराबर हिस्से हैं।", "1/2, 1/3 and 1/4 are fractions. The bottom number tells how many equal parts the whole bar has."),
      scene: scene([2, 3, 4].map((parts, row) => [tray(`tray-${row}`, rowZ(row, 3)), ...bar({ id: `p${parts}`, parts, y: ON_TRAY, z: rowZ(row, 3), named: true })]).flat()),
    },
  ],
  question(seed) {
    const { pick, int } = random(seed);
    // After the first round, parts the build never cut: the bottom number still works.
    const more = seed < 5 ? [] : [5, 6];
    switch (seed % 5) {
      case 0: return which(seed);
      case 1: { const parts = pick([2, 3, 4, ...more]); return onePart(parts, int(0, parts - 1)); }
      case 2: { const [total, parts] = pick([[18, 3], [24, 3], [30, 3], [36, 3], [12, 4], [20, 4], [24, 4], [36, 4]]); return howLong(total, parts); }
      case 3: return friends(pick([3, 4, ...more]), pick(SHARED));
      default: return oddOne(pick(ODD));
    }
  },
};
