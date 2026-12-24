import { BAR, DEEP, HIGH, ON_TRAY, balls, bar, tray, type Block, type Label } from "../blocks.ts";
import { equals, fraction } from "../fraction.ts";
import { tasks, type Frame, type Idea, type Question, type Task } from "../lesson.ts";
import { random } from "../random.ts";
import { t, type Text } from "../text.ts";
import { labelled, raised, scene } from "./kit.ts";

const laddoo = (index: number, x: number, y: number, z: number, wide = 1.14): Block => ({ id: `laddoo-${index}`, shape: "ball", at: [x, y + wide / 2, z], size: [wide, wide, wide], tone: "ball" });

/** Laddoos on the parts of a bar, so the parts of the bar are the parts of the group. Two rows on each part, so none hides. */
function plate(id: string, counts: readonly number[], options: Readonly<{ up?: readonly number[]; tap?: (part: number) => string | undefined }> = {}): Block[] {
  const { up = [], tap } = options;
  const wide = BAR / counts.length;
  const pieces = bar({ id, parts: counts.length, y: ON_TRAY });
  let index = 0;
  return [tray("tray"), ...counts.flatMap((count, part) => {
    const columns = Math.ceil(count / 2);
    const pitch = Math.min(1.3, (wide - 0.5) / Math.max(1, columns));
    const middle = -BAR / 2 + wide * (part + 0.5);
    const laddoos = Array.from({ length: count }, (_, here) => laddoo(index++, middle + ((here % columns) - (columns - 1) / 2) * pitch, ON_TRAY + HIGH, here < columns ? -0.95 : 0.95, Math.min(1.14, pitch * 0.96)));
    const all = [up.includes(part) ? { ...pieces[part], tone: "pick" as const } : pieces[part], ...laddoos].map((block) => ({ ...block, tap: tap?.(part) }));
    return up.includes(part) ? all.map((block) => raised(block)) : all;
  })];
}

/** Twelve laddoos waiting in front of the bar; the first `gone` have been handed out. */
const waiting = (gone = 0) => Array.from({ length: 12 }, (_, index) => laddoo(index, ((index % 6) - 2.5) * 1.5, 0, 3.9 + Math.floor(index / 6) * 1.9)).slice(gone);

const card = (value: number, x: number, z: number): Block => ({ id: `card-${value}`, at: [x, 0.2, z], size: [2.6, 0.4, 2.4], tone: "pick", tag: `${value}`, tap: `put:${value}` });
const cards = (values: readonly number[], z: number) => values.map((value, index) => card(value, (index - 1) * 4, z));
const chosen = (picked: readonly string[]) => Number(picked[0]?.split(":")[1]);
const alike = (parts: number, each: number) => Array.from({ length: parts }, () => each);
const first = (count: number) => Array.from({ length: count }, (_, index) => index);

/** A name on the table in front of each part. The empty label below them keeps the last name inside the picture. */
const names = (texts: readonly string[], parts = texts.length): Label[] => [
  ...texts.map((text, index) => ({ id: `name-${index}`, at: [-BAR / 2 + (BAR / parts) * (index + 0.5), 0, DEEP / 2 + 1.8] as const, text })),
  { id: "room", at: [BAR / 2, 0, DEEP / 2 + 2.4], text: "" },
];
const THIRDS = names(["1/3", "1/3", "1/3"]);
const COUNTED = names(["3", "6", "9"], 4);
const NOT_ALL = t("लड्डू ख़त्म हो गए, पर हरेक हिस्से को नहीं मिले। यह बराबर नहीं हुआ।", "The laddoos ran out before every part got some. That is not equal.");

/** What a child sees after choosing how many go on each part: some may be left, or a part may stay empty. */
function dealt(id: string, parts: number, each: number) {
  const counts = first(parts).map((part) => Math.max(0, Math.min(each, 12 - part * each)));
  return scene(plate(id, counts), waiting(counts.reduce((sum, count) => sum + count, 0)));
}

/** The child says how many of the 12 laddoos to lift, and the parts that hold them go up. */
const liftSome = (say: Text, id: string, top: number, parts: number, offered: readonly number[], before = 0): Task => {
  const each = 12 / parts;
  return {
    say,
    scene: (picked) => scene(plate(id, alike(parts, each), { up: first(picked.length ? chosen(picked) / each : before) }), picked.length ? [] : cards(offered, 4.6)),
    notice: (picked) => {
      const up = chosen(picked) / each;
      return up === top ? null : t(`${up === 1 ? `यह तो ${up} ही हिस्सा है` : `ये तो ${up} हिस्से हैं`}। ऊपर ${top} लिखा है, इसलिए ${top} हिस्से उठाओ।`, `That is ${up} part${up === 1 ? "" : "s"}. The top number is ${top}, so lift ${top} parts.`);
    },
  };
};

/* ------------------------------------------------------------- questions */

const worked = (n: number, d: number, total: number): Frame[] => {
  const each = total / d;
  return [
    { say: t(`${total} को ${d} बराबर हिस्सों में बाँटो। हरेक में ${each} आए।`, `Share ${total} into ${d} equal parts. Each part gets ${each}.`), scene: scene(plate("p", alike(d, each))) },
    {
      say: n === 1
        ? t(`1/${d} यानी एक हिस्सा: ${each}।`, `1/${d} means one part: ${each}.`)
        : t(`${n}/${d} यानी ऐसे ${n} हिस्से: ${n} × ${each} = ${n * each}।`, `${n}/${d} means ${n} of those parts: ${n} × ${each} = ${n * each}.`),
      scene: scene(plate("p", alike(d, each), { up: first(n) })),
    },
  ];
};

const takeParts = (n: number, d: number, each: number): Question => ({
  ask: t(`${d * each} लड्डू हैं। इनका ${n}/${d} उठाओ।`, `Here are ${d * each} laddoos. Take ${n}/${d} of them.`),
  scene: scene(plate("p", alike(d, each), { tap: (part) => `take:${part}` })),
  answer: { kind: "take", count: n },
  show: worked(n, d, d * each),
});

const takeLoose = (d: number, each: number): Question => ({
  problem: { kind: "of", a: fraction(1, d), n: d * each },
  ask: t(`${d * each} लड्डू हैं। इनका 1/${d} उठाओ।`, `Here are ${d * each} laddoos. Take 1/${d} of them.`),
  scene: scene(balls("b", 1, d * each).map((ball, index) => ({ ...ball, tap: `take:${index}` }))),
  answer: { kind: "take", count: each },
  show: worked(1, d, d * each),
});

/** Totals leave out d × d: there the slip "d in each part" would look right. */
const onePart = (d: number, total: number): Question => ({
  problem: { kind: "of", a: fraction(1, d), n: total },
  ask: t(`${total} लड्डुओं का 1/${d} कितने लड्डू हुए?`, `What is 1/${d} of ${total} laddoos?`),
  scene: scene(balls("b", 1, total)),
  answer: { kind: "amount", value: fraction(total / d), boxes: "whole" },
  slips: [
    { value: fraction(d), say: t(`${d} बताता है कि कितने बराबर हिस्से करने हैं। हरेक में कितने आएँगे, यह बाँटकर गिनो।`, `${d} tells how many equal parts to make. Share them out, then count one part.`) },
    { value: fraction(total - total / d), say: t(`इतने तो बच जाते हैं। हमें सिर्फ़ एक हिस्सा चाहिए।`, `That is how many are left. We want just one part.`) },
  ].filter(({ value }) => !equals(value, fraction(total / d))),
  show: worked(1, d, total),
});

const STORIES: readonly ((total: number, share: string) => Text)[] = [
  (total, share) => t(`अम्मा ने ${total} लड्डू बनाए और उनका ${share} पड़ोसियों को दिया। कितने लड्डू दिए?`, `Amma made ${total} laddoos and gave ${share} of them to the neighbours. How many did she give?`),
  (total, share) => t(`पेटी में ${total} आम हैं और उनका ${share} पक चुका है। कितने आम पके हैं?`, `A box has ${total} mangoes and ${share} of them are ripe. How many are ripe?`),
  (total, share) => t(`कहानी ${total} पन्नों की है। रीमा ने उसका ${share} पढ़ लिया। कितने पन्ने पढ़े?`, `A story has ${total} pages. Reema has read ${share} of it. How many pages has she read?`),
];

const manyParts = (n: number, d: number, total: number, story: (typeof STORIES)[number]): Question => {
  const each = total / d;
  return {
    problem: { kind: "of", a: fraction(n, d), n: total },
    ask: story(total, `${n}/${d}`),
    answer: { kind: "amount", value: fraction(n * each), boxes: "whole" },
    slips: [
      { value: fraction(each), say: t(`${each} तो एक ही हिस्से में हैं। ऊपर ${n} लिखा है, इसलिए ${n} हिस्से लो।`, `${each} is just one part. The top number is ${n}, so take ${n} parts.`) },
      ...(n * d < total ? [{ value: fraction(n * d), say: t(`नीचे का ${d} बताता है कि कितने हिस्से बनाने हैं, यह नहीं कि हरेक में कितने आएँगे।`, `The ${d} below tells how many parts to make, not how many go in each.`) }] : []),
    ],
    show: worked(n, d, total),
  };
};

const lifted = (n: number, d: number, each: number): Question => ({
  problem: { kind: "name", a: fraction(n, d) },
  ask: t("सारे हिस्सों में बराबर लड्डू हैं। लड्डुओं का कितना हिस्सा उठा हुआ है?", "Every part has the same number of laddoos. What fraction of the laddoos is lifted?"),
  scene: scene(plate("p", alike(d, each), { up: first(n) })),
  answer: { kind: "amount", value: fraction(n, d), boxes: "fraction" },
  slips: [
    ...(n > 1 ? [{ value: fraction(1, d), say: t(`1/${d} तो एक हिस्सा है। गिनो, कितने हिस्से उठे हैं।`, `1/${d} is one part. Count how many parts are lifted.`) }] : []),
    { value: fraction(n, d - n), say: t("तुमने उठे हुए और बचे हुए हिस्से गिने। नीचे सारे हिस्सों की गिनती आती है।", "You counted the lifted parts and the ones left. The bottom number counts all the parts.") },
  ],
  show: [{ say: t(`कुल ${d} बराबर हिस्से, उठे हुए ${n}। यानी ${n}/${d}।`, `${d} equal parts in all, ${n} lifted. That is ${n}/${d}.`), scene: labelled(scene(plate("p", alike(d, each), { up: first(n) })), ...names(alike(d, 1).map(() => `1/${d}`))) }],
});

const wholeBox = (d: number, each: number): Question => ({
  problem: { kind: "multiply", a: fraction(d), b: fraction(each) },
  ask: t(`डिब्बे के 1/${d} हिस्से में ${each} लड्डू आते हैं। पूरे डिब्बे में कितने आएँगे?`, `1/${d} of a box holds ${each} laddoos. How many does the full box hold?`),
  scene: scene(plate("p", [each, ...alike(d - 1, 0)])),
  answer: { kind: "amount", value: fraction(d * each), boxes: "whole" },
  slips: [{ value: fraction(each), say: t(`${each} तो एक हिस्से में हैं। पूरे डिब्बे में ऐसे ${d} हिस्से हैं।`, `${each} is one part. The full box has ${d} parts like that.`) }],
  show: [{ say: t(`${d} बराबर हिस्से, हरेक में ${each}: ${d} × ${each} = ${d * each}।`, `${d} equal parts with ${each} in each: ${d} × ${each} = ${d * each}.`), scene: scene(plate("p", alike(d, each))) }],
});

/* ------------------------------------------------------------------ idea */

export const partOfAGroup: Idea = {
  id: "part-of-a-group",
  title: t("समूह का हिस्सा", "Part of a group"),
  gist: t("नीचे की संख्या जितने बराबर हिस्से करो, फिर ऊपर की संख्या जितने हिस्से लो।", "Make as many equal parts as the bottom number says, then take as many as the top number says."),
  cover: scene(plate("third", alike(3, 4), { up: [0] })),
  build: tasks([
    {
      say: t("12 लड्डू इन 3 हिस्सों पर बराबर बाँटो। हरेक हिस्से पर कितने आएँगे?", "Share 12 laddoos equally onto these 3 parts. How many go on each part?"),
      scene: (picked) => (picked.length ? dealt("third", 3, chosen(picked)) : scene(plate("third", alike(3, 0)), waiting(), cards([3, 4, 6], 8.4))),
      notice: (picked) => (chosen(picked) === 4 ? null : chosen(picked) === 3
        ? t("3 तो हिस्सों की गिनती है। देखो, अभी लड्डू बचे हुए हैं।", "3 is how many parts there are. Look, some laddoos are still left.")
        : NOT_ALL),
    },
    {
      say: t("हरेक हिस्से पर 4 लड्डू। अब लड्डुओं का 1/3 उठाओ।", "4 laddoos on each part. Now lift 1/3 of the laddoos."),
      scene: () => labelled(scene(plate("third", alike(3, 4), { tap: (part) => `lift:${part}` })), ...THIRDS),
    },
    liftSome(t("12 का 1/3 है 4। 2/3 यानी ऐसे 2 हिस्से। कितने लड्डू उठाने हैं?", "1/3 of 12 is 4. 2/3 means 2 of those parts. How many laddoos should we lift?"), "third", 2, 3, [4, 8, 12], 1),
    {
      say: t("ऊपर 2 है, तो 2 हिस्से लिए: 4 और 4। 12 का 2/3 है 8।", "The 2 on top says take 2 parts: 4 and 4. 2/3 of 12 is 8."),
      scene: () => labelled(scene(plate("third", alike(3, 4), { up: [0, 1] })), ...names(["4", "8"], 3)),
      button: t("4 हिस्सों वाली पट्टी लो", "Take a bar in 4 parts"),
    },
    {
      say: t("अब 4 हिस्से हैं। 12 लड्डू बराबर बाँटो, तो हरेक पर कितने आएँगे?", "Now there are 4 parts. Share 12 laddoos equally. How many go on each part?"),
      scene: (picked) => (picked.length ? dealt("quarter", 4, chosen(picked)) : scene(plate("quarter", alike(4, 0)), waiting(), cards([3, 4, 6], 8.4))),
      notice: (picked) => (chosen(picked) === 3 ? null : NOT_ALL),
    },
    liftSome(t("अब 12 का 3/4 लेना है। कितने लड्डू उठाने हैं?", "Now we want 3/4 of 12. How many laddoos should we lift?"), "quarter", 3, 4, [3, 6, 9]),
  ], {
    say: t("हाँ! 3 हिस्से, हरेक पर 3 लड्डू। 12 का 3/4 है 9।", "Yes! 3 parts with 3 laddoos on each. 3/4 of 12 is 9."),
    scene: labelled(scene(plate("quarter", alike(4, 3), { up: [0, 1, 2] })), ...COUNTED),
  }),
  why: [
    { say: t("नीचे 3 का मतलब है 3 बराबर हिस्से, 3 लड्डू नहीं।", "The 3 at the bottom means 3 equal parts, not 3 laddoos."), scene: labelled(scene(plate("third", alike(3, 4))), ...THIRDS) },
    { say: t("12 का 1/3 यानी एक हिस्से के लड्डू: 4।", "1/3 of 12 means the laddoos on one part: 4."), scene: scene(plate("third", alike(3, 4), { up: [0] })) },
    { say: t("12 का 3/4 यानी 4 बराबर हिस्से करो और 3 लो: 3, 6, 9।", "3/4 of 12 means make 4 equal parts and take 3 of them: 3, 6, 9."), scene: labelled(scene(plate("quarter", alike(4, 3), { up: [0, 1, 2] })), ...COUNTED) },
  ],
  question(seed) {
    const { pick, int } = random(seed);
    switch (seed % 5) {
      case 0: {
        if (seed % 10 === 5) { const [d, each] = pick([[2, 3], [2, 4], [2, 5], [3, 2], [3, 4], [4, 2], [4, 3]]); return takeLoose(d, each); }
        const [n, d] = pick([[2, 3], [3, 4], [2, 4], [1, 3], [1, 4]]);
        return takeParts(n, d, int(2, 5));
      }
      case 1: { const [d, total] = pick([[2, 6], [2, 8], [2, 10], [2, 14], [2, 18], [3, 6], [3, 12], [3, 15], [3, 18], [4, 8], [4, 12], [4, 20], [4, 24]]); return onePart(d, total); }
      case 2: { const d = pick([3, 4]); return lifted(int(1, d - 1), d, int(2, 5)); }
      case 3: { const [n, d, total] = pick([[2, 3, 12], [2, 3, 15], [2, 3, 21], [2, 3, 24], [3, 4, 8], [3, 4, 20], [3, 4, 24], [2, 4, 12], [2, 4, 20]]); return manyParts(n, d, total, pick(STORIES)); }
      default: return wholeBox(int(2, 4), int(2, 6));
    }
  },
};
