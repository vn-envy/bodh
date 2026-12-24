import { BAR, DEEP, ON_TRAY, bar, rowZ, tray, type Block, type Label } from "../blocks.ts";
import { fraction } from "../fraction.ts";
import { tasks, type Idea, type Question } from "../lesson.ts";
import { random, type Random } from "../random.ts";
import { t, type Text } from "../text.ts";
import { labelled, same, scene } from "./kit.ts";

/**
 * `count` parts of 1/`parts`, filling one bar after another, one in front of the other.
 * `joined` closes every full bar up into one whole; `cut` opens it again.
 */
function rows(count: number, parts: number, options: Readonly<{ joined?: boolean; cut?: boolean; named?: boolean; tap?: (index: number) => string | undefined }> = {}): Block[] {
  const { joined = false, cut = false, named = true, tap } = options;
  const bars = Math.ceil(count / parts);
  return Array.from({ length: bars }, (_, whole) => {
    const z = rowZ(whole, bars);
    const here = Math.min(parts, count - whole * parts);
    const spot = { y: ON_TRAY, z, named };
    return [
      tray(`tray-${whole}`, z),
      ...(joined && here === parts
        ? bar({ ...spot, id: `one-${whole}`, from: "part-" })
        : bar({ ...spot, id: "part", parts, take: here }).map((part, index) => ({ ...part, id: `part-${whole * parts + index}`, tap: tap?.(whole * parts + index), from: cut ? `one-${whole}` : undefined }))),
    ];
  }).flat();
}

/** Quarters counted on past the first bar. The empty label keeps the names inside the picture. */
const counted = (count: number): Label[] => [
  { id: "count-4", at: [BAR / 2 + 1.4, 1, rowZ(0, 2)], text: "4/4" },
  ...Array.from({ length: count - 4 }, (_, index) => ({ id: `count-${index + 5}`, at: [-BAR / 2 + (BAR / 4) * (index + 0.5), 0, rowZ(1, 2) + DEEP / 2 + 1.8] as const, text: `${index + 5}/4` })),
  { id: "room", at: [BAR / 2, 0, rowZ(1, 2) + DEEP / 2 + 2.4], text: "" },
];

const cards = (names: readonly string[], z = 5): Block[] => names.map((name, index) => ({ id: `card-${name}`, at: [(index - (names.length - 1) / 2) * 4.4, 0.2, z], size: [3.4, 0.4, 3.6], tone: "pick", tag: name, tap: `card:${name}` }));
const chosen = (picked: readonly string[]) => picked[0]?.split(":")[1];

/** Quarters laid along one tray; any that run past its end stand out in yellow. */
const along = (count: number) => [tray("tray-0"), ...bar({ id: "part", parts: 4, take: count, y: ON_TRAY, named: true }).map((part, index): Block => (index < 4 ? part : { ...part, tone: "pick" }))];

/* ------------------------------------------------------------- questions */

const mixed = (count: number, parts: number) => `${Math.floor(count / parts)} ${count % parts}/${parts}`;

const lookAt = (count: number, parts: number): Question => ({
  problem: { kind: "name", a: fraction(count, parts) },
  ask: t("एक ट्रे में एक पूरी पट्टी आती है। यहाँ कुल कितनी पट्टी है? एक भिन्न में लिखो।", "One tray holds one whole bar. How much is here in all? Write it as one fraction."),
  scene: scene(rows(count, parts, { named: false })),
  answer: { kind: "amount", value: fraction(count, parts), boxes: "fraction" },
  slips: [
    { value: fraction(count, 2 * parts), say: t(`${2 * parts} तो दोनों ट्रे के हिस्से हैं। एक पूरी पट्टी में ${parts} ही हिस्से हैं।`, `${2 * parts} counts the parts of both trays. One whole bar has only ${parts} parts.`) },
    { value: fraction(parts, count), say: t(`ऊपर की संख्या नीचे वाली से बड़ी हो सकती है। ${count} हिस्से हैं, इसलिए ${count} ऊपर।`, `The top number can be bigger than the bottom one. There are ${count} parts, so ${count} goes on top.`) },
    { value: fraction(count - parts, parts), say: t("यह तो सिर्फ़ दूसरी ट्रे है। पहली ट्रे के हिस्से भी गिनो।", "That is only the second tray. Count the parts in the first tray too.") },
  ],
  show: [
    { say: t(`एक पूरी पट्टी में ${parts} हिस्से हैं, इसलिए हरेक 1/${parts} है।`, `One whole bar has ${parts} parts, so each one is 1/${parts}.`), scene: scene(rows(count, parts)) },
    { say: t(`पहली ट्रे में ${parts}, दूसरी में ${count - parts}। कुल ${count} हिस्से, यानी ${count}/${parts}।`, `${parts} in the first tray and ${count - parts} in the second. That is ${count} parts, or ${count}/${parts}.`), scene: scene(rows(count, parts)) },
  ],
});

const takeIt = (count: number, parts: number): Question => ({
  ask: t(`इनमें हरेक एक पूरी पट्टी है। ${count}/${parts} उठाओ।`, `Each of these is one whole bar. Take ${count}/${parts}.`),
  scene: scene(rows(2 * parts, parts, { named: false, tap: (index) => `take:${index}` })),
  answer: { kind: "take", count },
  show: [
    { say: t(`हरेक हिस्सा 1/${parts} है। हमें ऐसे ${count} चाहिए।`, `Each part is 1/${parts}. We need ${count} of them.`), scene: scene(rows(2 * parts, parts)) },
    { say: t(`${parts}/${parts} पर एक पट्टी पूरी हुई। आगे गिनो, ${count}/${parts} तक।`, `At ${parts}/${parts} one bar is full. Keep counting, up to ${count}/${parts}.`), scene: scene(rows(count, parts)) },
  ],
});

const joining = (count: number, parts: number) => {
  const wholes = Math.floor(count / parts);
  return [
    { say: t(`1/${parts} के ${count} हिस्से हैं। ऐसे ${parts} हिस्सों से एक पूरा बनता है।`, `There are ${count} parts of 1/${parts}. It takes ${parts} of them to make one whole.`), scene: scene(rows(count, parts)) },
    { say: t(`पूरे बने: ${wholes}। हिस्से बचे: ${count % parts}। यानी ${mixed(count, parts)}।`, `Wholes made: ${wholes}. Parts left: ${count % parts}. That is ${mixed(count, parts)}.`), scene: scene(rows(count, parts, { joined: true })) },
  ];
};

const STORIES: readonly Readonly<{ parts: readonly number[]; ask: (count: number, part: string) => Text; slip: (count: number, part: string) => Text }>[] = [
  {
    parts: [4],
    ask: (count, part) => t(`एक गिलास में ${part} लीटर दूध आता है। ऐसे ${count} गिलास भरे। कुल कितने लीटर दूध है?`, `One glass holds ${part} litre of milk. ${count} glasses are filled. How many litres is that?`),
    slip: (count, part) => t(`${count} गिलास हैं, पर हरेक में सिर्फ़ ${part} लीटर है।`, `There are ${count} glasses, but each one holds only ${part} litre.`),
  },
  {
    parts: [2, 4],
    ask: (count, part) => t(`एक बैज में ${part} मीटर रिबन लगता है। ${count} बैज में कितने मीटर रिबन लगेगा?`, `One badge needs ${part} metre of ribbon. How many metres do ${count} badges need?`),
    slip: (count, part) => t(`${count} बैज हैं, पर हरेक में सिर्फ़ ${part} मीटर लगता है।`, `There are ${count} badges, but each one needs only ${part} metre.`),
  },
  {
    parts: [2, 3, 4],
    ask: (count, part) => t(`${count} बच्चों में हरेक को ${part} चिक्की मिली। कुल कितनी चिक्की लगी?`, `${count} children get ${part} of a bar of chikki each. How many bars is that in all?`),
    slip: (count, part) => t(`${count} बच्चे हैं, पर हरेक को सिर्फ़ ${part} चिक्की मिली।`, `There are ${count} children, but each one gets only ${part} of a bar.`),
  },
];

const story = (count: number, parts: number, { ask, slip }: (typeof STORIES)[number]): Question => ({
  problem: { kind: "multiply", a: fraction(count), b: fraction(1, parts) },
  ask: ask(count, `1/${parts}`),
  answer: { kind: "amount", value: fraction(count, parts), boxes: "mixed" },
  slips: [
    { value: fraction(count), say: slip(count, `1/${parts}`) },
    { value: fraction(count, count * parts), say: t(`हरेक हिस्सा 1/${parts} ही रहता है। सिर्फ़ गिनती बढ़ती है, नीचे ${parts} ही रहता है।`, `Each part stays 1/${parts}. Only the count grows, and ${parts} stays below.`) },
    { value: fraction(parts, count), say: t(`हिस्से ${count} हैं, इसलिए ${count} ऊपर आता है। ऊपर की संख्या नीचे वाली से बड़ी हो सकती है।`, `There are ${count} parts, so ${count} goes on top. The top number can be bigger than the bottom one.`) },
  ],
  show: joining(count, parts),
});

/** Chosen, not typed: typing the same fraction back would count as right. */
const toWholes = (count: number, parts: number, shuffle: Random["shuffle"]): Question => {
  const right = mixed(count, parts);
  const over = Math.ceil(count / parts);
  const [oneMore, allWhole] = [`${over} ${count % parts}/${parts}`, `${count} 1/${parts}`];
  return {
    problem: { kind: "name", a: fraction(count, parts) },
    ask: t(`इनमें से कौन ${count}/${parts} के बराबर है?`, `Which of these is the same amount as ${count}/${parts}?`),
    answer: { kind: "choice", options: shuffle([right, oneMore, allWhole]).map(same), right },
    slips: [
      { value: oneMore, say: t(`${over} पूरों के लिए ${over * parts} हिस्से चाहिए। यहाँ ${count} ही हैं।`, `${over} wholes need ${over * parts} parts. Here there are only ${count}.`) },
      { value: allWhole, say: t(`यहाँ ${count} हिस्से हैं, ${count} पूरे नहीं। एक पूरे में ${parts} हिस्से लगते हैं।`, `Here there are ${count} parts, not ${count} wholes. One whole takes ${parts} parts.`) },
    ],
    show: joining(count, parts),
  };
};

const toParts = (wholes: number, rest: number, parts: number): Question => {
  const count = wholes * parts + rest;
  const name = `${wholes} ${rest}/${parts}`;
  return {
    problem: { kind: "name", a: fraction(count, parts) },
    ask: t(`${name} को एक भिन्न में लिखो।`, `Write ${name} as one fraction.`),
    answer: { kind: "amount", value: fraction(count, parts), boxes: "fraction" },
    slips: [
      { value: fraction(wholes + rest, parts), say: t(`एक पूरे से 1 नहीं, ${parts} हिस्से बनते हैं। तो ${wholes} पूरों से कितने?`, `One whole gives ${parts} parts, not 1. So how many do ${wholes} wholes give?`) },
      { value: fraction(wholes * parts, parts), say: t(`${wholes} पूरों में ${wholes * parts} हिस्से, यह ठीक है। अब बचा हुआ ${rest}/${parts} भी जोड़ो।`, `${wholes * parts} parts in the ${wholes} wholes, that is right. Now add the other ${rest}/${parts} too.`) },
      { value: fraction(10 * wholes + rest, parts), say: t(`यहाँ ${wholes} का मतलब ${wholes} पूरी पट्टियाँ है। उन्हें काटकर हिस्से गिनो।`, `Here ${wholes} means ${wholes} whole bars. Cut them and count the parts.`) },
    ],
    show: [
      { say: t(`${name} यानी ${wholes} पूरे और ${rest}/${parts}।`, `${name} means ${wholes} wholes and ${rest}/${parts}.`), scene: scene(rows(count, parts, { joined: true })) },
      { say: t(`हरेक पूरे को ${parts} में काटो: ${wholes} × ${parts} + ${rest} = ${count}। यानी ${count}/${parts}।`, `Cut each whole into ${parts}: ${wholes} × ${parts} + ${rest} = ${count}. That is ${count}/${parts}.`), scene: scene(rows(count, parts, { cut: true })) },
    ],
  };
};

/* ------------------------------------------------------------------ idea */

export const moreThanOne: Idea = {
  id: "more-than-one",
  title: t("एक से ज़्यादा", "More than one"),
  gist: t("पट्टी भर जाए, तब भी गिनती चलती रहती है: 7/4 यानी 1 पूरा और 3/4।", "When a bar is full, keep counting: 7/4 is 1 whole and 3/4 more."),
  cover: scene(rows(7, 4, { joined: true })),
  build: tasks([
    {
      say: t("यहाँ 3/4 है। एक पूरी पट्टी बनाने के लिए ऐसे कितने हिस्से और चाहिए?", "Here is 3/4. How many more of these parts do we need to make one whole bar?"),
      scene: (picked) => scene(along(3 + Number(chosen(picked) ?? 0)), picked.length ? [] : cards(["1", "2", "4"])),
      notice: (picked) => (chosen(picked) === "1" ? null : chosen(picked) === "2"
        ? t("एक हिस्सा ट्रे से बाहर निकल गया। यह ज़्यादा हो गया।", "One part sticks out past the tray. That is too many.")
        : t("4 हिस्सों से तो पूरी पट्टी बन जाती है, और यहाँ 3 पहले से रखे हैं।", "4 parts make a whole bar by themselves, and we already have 3 here.")),
    },
    {
      say: t("4/4 यानी एक पूरी पट्टी। अब एक हिस्सा और रखा। कुल कितना हुआ?", "4/4 is one whole bar. Now there is one more part. How much is that in all?"),
      scene: () => scene(rows(5, 4), cards(["1/4", "5/4", "5/8"], 7.6)),
      notice: (picked) => (chosen(picked) === "5/4" ? null : chosen(picked) === "5/8"
        ? t("एक पूरी पट्टी में 4 हिस्से हैं, 8 नहीं। हरेक हिस्सा अब भी 1/4 है।", "One whole bar has 4 parts, not 8. Each part is still 1/4.")
        : t("1/4 तो सिर्फ़ नया हिस्सा है। पहले वाले 4 भी गिनो।", "1/4 is only the new part. Count the first 4 parts too.")),
    },
    {
      say: t("5/4 एक पूरे से ज़्यादा है। 7/4 बनाने के लिए ऐसे कितने हिस्से और चाहिए?", "5/4 is more than one whole. How many more of these parts do we need to make 7/4?"),
      scene: (picked) => (picked.length
        ? labelled(scene(rows(5 + Number(chosen(picked)), 4)), ...counted(5 + Number(chosen(picked))))
        : scene(rows(5, 4), cards(["1", "2", "3"], 7.6))),
      notice: (picked) => (chosen(picked) === "2" ? null : chosen(picked) === "1"
        ? t("गिनो: 5/4, 6/4। अभी 7/4 नहीं हुआ।", "Count on: 5/4, 6/4. It is not 7/4 yet.")
        : t("गिनो: 5/4, 6/4, 7/4, 8/4। एक हिस्सा ज़्यादा हो गया।", "Count on: 5/4, 6/4, 7/4, 8/4. That is one part too many.")),
    },
    {
      say: t("7/4 में एक पूरी पट्टी छिपी है। कौन-से हिस्से मिलकर उसे बनाते हैं?", "One whole bar is hiding in 7/4. Which parts join up to make it?"),
      scene: () => labelled(scene(rows(7, 4, { tap: (index) => (index < 4 ? "join:four" : "join:three") })), ...counted(7)),
      notice: ([picked]) => (picked === "join:four" ? null : t("ये तो 3 ही हैं। एक पूरे के लिए 1/4 के 4 हिस्से चाहिए।", "There are only 3 here. One whole needs 4 parts of 1/4.")),
    },
    {
      say: t("1 पूरा और 3/4, इसे 1 3/4 लिखते हैं। यह वही 7/4 है।", "1 whole and 3/4 is written 1 3/4. It is the same amount as 7/4."),
      scene: () => scene(rows(7, 4, { joined: true })),
      button: t("अब उल्टा करें", "Now the other way"),
    },
    {
      say: t("यह 2 3/4 है। सब कुछ 1/4 के हिस्सों में काटें, तो कितने हिस्से होंगे?", "This is 2 3/4. If we cut it all into parts of 1/4, how many parts will there be?"),
      scene: (picked) => scene(rows(11, 4, chosen(picked) === "8" ? { cut: true } : { joined: true }), picked.length ? [] : cards(["5", "8", "11"], 9.6)),
      notice: (picked) => (chosen(picked) === "11" ? null : chosen(picked) === "5"
        ? t("तुमने एक पूरे को 1 हिस्सा गिना। पर एक पूरे से 1/4 के 4 हिस्से बनते हैं।", "You counted a whole as 1 part. But one whole gives 4 parts of 1/4.")
        : t("दोनों पूरों से 8 हिस्से बने, ठीक है। अब बाक़ी 3 भी गिनो।", "The two wholes give 8 parts, that is right. Now count the other 3 too.")),
    },
  ], {
    say: t("4 + 4 + 3 = 11 हिस्से। यानी 2 3/4 और 11/4 बराबर हैं।", "4 + 4 + 3 = 11 parts. So 2 3/4 is the same amount as 11/4."),
    scene: scene(rows(11, 4, { cut: true })),
  }),
  why: [
    { say: t("1/4 के 4 हिस्से मिलकर एक पूरी पट्टी बनाते हैं। 4/4 यानी 1।", "4 parts of 1/4 make one whole bar. 4/4 is 1."), scene: scene(tray("back", rowZ(0, 2)), bar({ id: "one", y: ON_TRAY, z: rowZ(0, 2), named: true }), tray("tray", rowZ(1, 2)), bar({ id: "part", parts: 4, y: ON_TRAY, z: rowZ(1, 2), named: true })) },
    { say: t("पट्टी भर गई, पर गिनती नहीं रुकती: 5/4, 6/4, 7/4।", "The bar is full, but the counting does not stop: 5/4, 6/4, 7/4."), scene: labelled(scene(rows(7, 4)), ...counted(7)) },
    { say: t("पहले चार हिस्से जुड़ गए। अब दिखता है कि 7/4 और 1 3/4 बराबर हैं।", "The first four parts have joined. Now we can see that 7/4 and 1 3/4 are the same amount."), scene: scene(rows(7, 4, { joined: true })) },
  ],
  question(seed) {
    const { pick, int, shuffle } = random(seed);
    switch (seed % 5) {
      case 0: { const parts = pick([3, 4, 5, 6]); return lookAt(int(parts + 1, 2 * parts - 1), parts); }
      case 1: { const [count, parts] = pick([[3, 2], [4, 3], [5, 3], [5, 4], [6, 4], [7, 4], [6, 5], [7, 5], [9, 5]]); return takeIt(count, parts); }
      case 2: { const parts = pick([2, 3, 4, 5]); return toWholes((seed < 5 ? 1 : pick([1, 2, 2])) * parts + int(1, parts - 1), parts, shuffle); }
      case 3: { const one = pick(STORIES); const parts = pick(one.parts); return story(pick([1, 2]) * parts + int(1, parts - 1), parts, one); }
      default: { const parts = pick([2, 3, 4, 5]); return toParts(pick([2, 2, 3]), int(1, parts - 1), parts); }
    }
  },
};
