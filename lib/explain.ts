/**
 * Works any problem through with blocks, using the child's own numbers. Each
 * frame is one sentence and one picture; the last frame always holds the answer.
 */
import { BAR, DEEP, HIGH, ON_TRAY, balls, bar, length, rowZ, toneOf, tray, type Block } from "./blocks.ts";
import { formatAsIs as show, formatMixed, fraction, isWhole, lcm, multiply, simplify, withDenominator, type Fraction } from "./fraction.ts";
import type { Frame } from "./lesson.ts";
import { sidesOf, spelled, type Problem } from "./problem.ts";
import { t, type Text } from "./text.ts";

/** Finer cuts than this are drawn as one length. */
const FINEST = 24;
/** Bars one behind the other that still read well on a phone. */
const MOST_BARS = 8;

/** A picture; `cut` when there was not room for all of it, and `fine` when its parts are too small to draw. */
type Picture = Readonly<{ blocks: readonly Block[]; cut: boolean; fine?: boolean }>;
const whole = (...blocks: readonly (Block | readonly Block[])[]): Picture => ({ blocks: blocks.flat(), cut: false });
const both = (...pictures: readonly Picture[]): Picture => ({ blocks: pictures.flatMap(({ blocks }) => blocks), cut: pictures.some(({ cut }) => cut), fine: pictures.some(({ fine }) => fine) });

/** Says so when the picture cannot show what the sentence tells. */
const frame = (say: Text, { blocks, cut, fine }: Picture): Frame => {
  const notes = [
    ...(cut ? [t("तस्वीर में सिर्फ़ शुरू की पट्टियाँ हैं।", "The picture shows only the first bars.")] : []),
    ...(fine && say.hi.includes("काट") ? [t("इतने छोटे टुकड़े दिखते नहीं, इसलिए तस्वीर में सिर्फ़ लंबाई है।", "Parts this small cannot be drawn, so the picture shows only the length.")] : []),
  ];
  return { say: t([say, ...notes].map(({ hi }) => hi).join(" "), [say, ...notes].map(({ en }) => en).join(" ")), scene: { blocks } };
};
const wholesFor = (value: Fraction) => Math.max(1, Math.ceil(value.n / value.d));
const ids = (name: string, count: number) => Array.from({ length: count }, (_, index) => `${name}${index}`);
const raise = (block: Block, by = 1.1): Block => ({ ...block, at: [block.at[0], block.at[1] + by, block.at[2]] });
/** "1 part", "2 parts". */
const parts = (count: number) => t(`${count} ${count === 1 ? "हिस्सा" : "हिस्से"}`, `${count} part${count === 1 ? "" : "s"}`);

/** "ऐसा 1 हिस्सा", "ऐसे 2 हिस्से". */
const such = (count: number) => `${count === 1 ? "ऐसा" : "ऐसे"} ${parts(count).hi}`;

type Options = Readonly<{
  z?: number;
  /** The most bars to draw. */
  bars?: number;
  from?: (index: number) => string | undefined;
  look?: (index: number) => Block["look"];
  tone?: (index: number) => Block["tone"] | undefined;
}>;

/** Equal parts laid into trays in order, so pieces keep their identity as they move. */
function laid(names: readonly string[], size: number, { z = 0, bars = MOST_BARS, from, look, tone }: Options = {}): Picture {
  const needed = Math.max(1, Math.ceil(names.length / size));
  const count = Math.min(needed, bars);
  const pieces = names.slice(0, count * size).map((id, index): Block => {
    const at = z + rowZ(Math.floor(index / size), count);
    const [piece] = bar({ id, parts: size, take: 1, left: -BAR / 2 + (BAR / size) * (index % size), y: ON_TRAY, z: at, named: size <= 12 });
    return { ...piece, id, tone: tone?.(index) ?? piece.tone, look: look?.(index), tag: look?.(index) === "ghost" ? undefined : piece.tag, from: from?.(index) };
  });
  return { blocks: [...Array.from({ length: count }, (_, index) => tray(`tray-${z}-${index}`, z + rowZ(index, count))), ...pieces], cut: needed > count };
}

/** One amount in its trays: separate parts when they can be seen, otherwise one length with its name. */
function amount(name: string, value: Fraction, options: Options = {}): Picture {
  if (value.d <= FINEST) return laid(ids(name, value.n), value.d, options);
  const { z = 0, bars = MOST_BARS } = options;
  if (value.n === 0) return whole(tray(`tray-${name}-0`, z));
  const count = Math.min(wholesFor(value), bars);
  return {
    fine: true,
    cut: wholesFor(value) > count,
    blocks: Array.from({ length: count }, (_, index) => {
      const at = z + rowZ(index, count);
      return [tray(`tray-${name}-${index}`, at), length(`${name}long${index}`, Math.min(1, value.n / value.d - index), { y: ON_TRAY, z: at, tone: "d5", tag: index === 0 ? show(value) : undefined })];
    }).flat(),
  };
}

/** Two amounts, one behind the other. */
function pair(a: Fraction, b: Fraction, from?: Readonly<{ a: (index: number) => string; b: (index: number) => string }>): Picture {
  const crowded = wholesFor(a) + wholesFor(b) > MOST_BARS + 1;
  const [back, front] = [a, b].map((value) => crowded ? Math.min(wholesFor(value), MOST_BARS / 2) : wholesFor(value));
  const middle = (first: number, count: number) => rowZ(first + (count - 1) / 2, back + front);
  return both(amount("a", a, { z: middle(0, back), bars: back, from: from?.a }), amount("b", b, { z: middle(back, front), bars: front, from: from?.b }));
}

function explainName(a: Fraction): Frame[] {
  if (a.n <= a.d) {
    const cut = amount("p", fraction(a.d, a.d), { from: () => "whole" });
    const bars = { hi: `पट्टी को ${a.d} बराबर हिस्सों में काटो। हरेक हिस्सा 1/${a.d} है।`, en: `Cut the bar into ${a.d} equal parts. Each part is 1/${a.d}.` };
    return [
      frame(t("यह एक पूरी पट्टी है।", "This is one whole bar."), whole(tray("tray-0-0"), bar({ id: "whole", y: ON_TRAY }))),
      ...(a.d > 1 ? [frame(bars, cut)] : []),
      frame(t(`${such(a.n)} लो। यही ${show(a)} है।`, `Take ${a.n} of them. That is ${show(a)}.`), a.d > FINEST ? amount("p", a)
        : whole(cut.blocks.map((block, index) => index === 0 ? block : index <= a.n ? raise(block) : { ...block, look: "dim" as const }))),
    ];
  }
  const wholes = Math.floor(a.n / a.d);
  const rest = a.n % a.d;
  return [
    ...(a.d > 1 ? [frame(t(`${a.d} हिस्से मिलकर एक पूरा बनाते हैं।`, `${a.d} parts make one whole.`), amount("a", fraction(a.d, a.d)))] : []),
    frame(rest === 0
      ? t(`${a.n} हिस्से ${wholes} पूरे भर देते हैं: ${spelled(a)}।`, `${a.n} parts fill ${wholes} wholes: ${spelled(a)}.`)
      : t(`${a.n} हिस्से: ${wholes} ${wholes === 1 ? "पूरा भरा" : "पूरे भरे"}, ${rest} ${rest === 1 ? "बचा" : "बचे"}। यानी ${spelled(a)}।`, `${a.n} parts fill ${wholes} whole${wholes === 1 ? "" : "s"}, with ${rest} left. That is ${spelled(a)}.`), amount("a", a)),
  ];
}

/** Cutting both amounts until every part is the same size, and a sentence that says only what was really cut. */
function recut(a: Fraction, b: Fraction) {
  const size = lcm(a.d, b.d);
  const [fineA, fineB] = [withDenominator(a, size), withDenominator(b, size)];
  const from = { a: (index: number) => `a${Math.floor(index / (size / a.d))}`, b: (index: number) => `b${Math.floor(index / (size / b.d))}` };
  const one = size === b.d ? a : b;
  const name = one.d === 1 ? t("हरेक पूरे", "each whole") : t(`हरेक 1/${one.d}`, `each 1/${one.d}`);
  const cut = size === a.d || size === b.d
    ? t(`${name.hi} को ${size / one.d} में काटो।`, `Cut ${name.en} into ${size / one.d}.`)
    : t(`दोनों को 1/${size} के हिस्सों में काटो।`, `Cut both into parts of 1/${size}.`);
  return { size, fineA, fineB, from, cut };
}

function explainAdd(a: Fraction, b: Fraction): Frame[] {
  const { size, fineA, fineB, from, cut } = recut(a, b);
  const total = fraction(fineA.n + fineB.n, size);
  const frames: Frame[] = [];
  if (a.d === b.d) {
    frames.push(frame(t(`सारे हिस्से एक ही नाप के हैं: 1/${size}।`, `All the parts are the same size: 1/${size}.`), pair(a, b)));
  } else {
    const [one, other] = [a, b].map(({ d }) => (d === 1 ? t("एक पूरा", "A whole") : t(`1/${d}`, `1/${d}`)));
    frames.push(
      frame(t(`${one.hi} और ${other.hi === "एक पूरा" ? "पूरा" : other.hi} अलग नाप के हैं, इसलिए इन्हें साथ नहीं गिन सकते।`, `${one.en} and ${other.en.replace("A", "a")} are different sizes, so we cannot count them together.`), pair(a, b)),
      frame(t(`${cut.hi} अब ${show(fineA)} और ${show(fineB)} हैं।`, `${cut.en} Now we have ${show(fineA)} and ${show(fineB)}.`), pair(fineA, fineB, from)),
    );
  }
  frames.push(frame(t(`अब साथ गिनो: ${fineA.n} + ${fineB.n} = ${total.n} हिस्से, यानी ${spelled(total)}।`, `Now count them together: ${fineA.n} + ${fineB.n} = ${total.n} parts. That is ${spelled(total)}.`),
    size <= FINEST ? laid([...ids("a", fineA.n), ...ids("b", fineB.n)], size) : amount("a", total)));
  return frames;
}

function explainSubtract(a: Fraction, b: Fraction): Frame[] {
  const { size, fineA, fineB, from, cut } = recut(a, b);
  const left = fraction(fineA.n - fineB.n, size);
  const frames: Frame[] = [frame(a.d === b.d
    ? t(`हमारे पास 1/${size} ${fineA.n === 1 ? "का" : "के"} ${parts(fineA.n).hi} ${fineA.n === 1 ? "है" : "हैं"}।`, `We have ${parts(fineA.n).en} of 1/${size}.`)
    : t(`${show(a)} में से ${show(b)} निकालना है, पर हिस्सों की नाप अलग है।`, `We want to take ${show(b)} from ${show(a)}, but the parts are different sizes.`),
  a.d === b.d ? amount("a", a) : pair(a, b))];
  if (a.d !== b.d) frames.push(frame(t(`${cut.hi} अब ${show(fineA)} और ${show(fineB)} हैं।`, `${cut.en} Now we have ${show(fineA)} and ${show(fineB)}.`), pair(fineA, fineB, from)));
  frames.push(frame(left.n === 0
    ? t(`${parts(fineB.n).hi} निकालो। कुछ नहीं बचा: 0।`, `Take ${fineB.n} away. Nothing is left: 0.`)
    : t(`${parts(fineB.n).hi} निकालो। ${left.n} ${left.n === 1 ? "बचा" : "बचे"}: ${spelled(left)}।`, `Take ${fineB.n} away. ${left.n} ${left.n === 1 ? "is" : "are"} left: ${spelled(left)}.`),
  // The places left empty are shown when everything fits; otherwise only what is left.
  size <= FINEST && wholesFor(fineA) <= MOST_BARS ? laid(ids("a", fineA.n), size, { look: (index) => (index >= left.n ? "ghost" : undefined) }) : amount("a", left)));
  return frames;
}

/** Lots of the same amount, laid end to end; neighbouring lots differ in colour so they can be counted. */
function explainCopies(times: number, a: Fraction): Frame[] {
  const total = fraction(times * a.n, a.d);
  const every = Array.from({ length: times }, (_, copy) => ids(`c${copy}-`, a.n)).flat();
  const lots = (index: number) => (Math.floor(index / a.n) % 2 === 0 ? "pick" as const : undefined);
  const drawn = (apart: boolean) => (a.d <= FINEST ? laid(every, a.d, { tone: apart ? lots : undefined }) : amount("c", total));
  const frames = [frame(t(`एक बार में 1/${a.d} ${a.n === 1 ? "का" : "के"} ${parts(a.n).hi} ${a.n === 1 ? "है" : "हैं"}।`, `One lot is ${parts(a.n).en} of 1/${a.d}.`), a.d <= FINEST ? laid(ids("c0-", a.n), a.d, { tone: lots }) : amount("c", a))];
  if (times > 1) frames.push(frame(t(`${times} बार लो: ${times} × ${a.n} = ${parts(total.n).hi}।`, `Take ${times} lots: ${times} × ${a.n} = ${parts(total.n).en}.`), drawn(true)));
  frames.push(frame(t(`हिस्से की नाप नहीं बदली, सिर्फ़ गिनती बदली: ${spelled(total)}।`, `The size of a part never changed, only how many: ${spelled(total)}.`), drawn(false)));
  return times > 1 ? frames : [frame(t(`1 बार ${show(a)}, यानी वही ${spelled(a)}।`, `1 lot of ${show(a)} is just ${spelled(a)}.`), drawn(false))];
}

/** Cells of a bar cut both ways: `across` parts along it and `down` parts from back to front. */
export function grid(id: string, across: number, down: number, look: (column: number, row: number) => Partial<Block>): Block[] {
  const deep = DEEP * 2;
  const [wide, tall] = [BAR / across, deep / down];
  return Array.from({ length: across * down }, (_, index) => {
    const [column, row] = [Math.floor(index / down), index % down];
    const block: Block = {
      id: `${id}-${column}-${row}`, tone: toneOf(across * down),
      at: [-BAR / 2 + wide * (column + 0.5), ON_TRAY + HIGH / 2, -deep / 2 + tall * (row + 0.5)],
      size: [wide - Math.min(0.14, wide * 0.2), HIGH, tall - (down === 1 ? 0 : Math.min(0.14, tall * 0.2))],
    };
    const change = look(column, row);
    return { ...block, ...change, at: change.at ?? block.at };
  });
}

function explainPartOfPart(a: Fraction, b: Fraction): Frame[] {
  // Taking 1/2 of 3/2 is easier to see than taking 3/2 of 1/2.
  if (a.n > a.d && b.n <= b.d) return explainPartOfPart(b, a);
  const product = fraction(a.n * b.n, a.d * b.d);
  if (b.n > b.d || product.d > 60) {
    const fine = withDenominator(b, product.d);
    return [
      frame(t(`${show(b)} से शुरू करो।`, `Start with ${show(b)}.`), amount("b", b)),
      frame(a.n <= a.d
        ? t(`हरेक हिस्से को ${a.d} में काटो, और हरेक से ${such(a.n)} लो।`, `Cut every part into ${a.d}, and take ${a.n} of those from each.`)
        : t(`हरेक हिस्से को ${a.d} में काटो। हरेक हिस्से के बदले ऐसे ${a.n} छोटे हिस्से लो।`, `Cut every part into ${a.d}. For each part, take ${a.n} of these small parts.`),
      amount("s", fine, { from: (index) => `b${Math.floor(index / a.d)}`, tone: (index) => (index % a.d < a.n && a.n <= a.d ? "pick" : undefined) })),
      frame(t(`ऊपर ${a.n} × ${b.n}, नीचे ${a.d} × ${b.d}: ${spelled(product)}।`, `On top ${a.n} × ${b.n}, below ${a.d} × ${b.d}: ${spelled(product)}.`), amount("b", product)),
    ];
  }
  const base = tray("tray", 0, { deep: DEEP * 2 });
  return [
    frame(t(`पट्टी को ${b.d} बराबर हिस्सों में काटो और ${b.n} लो। यह ${show(b)} है।`, `Cut the bar into ${b.d} equal parts and take ${b.n}. This is ${show(b)}.`), whole(base,
      grid("c", b.d, 1, (column) => ({ tone: toneOf(b.d), look: column < b.n ? undefined : "dim" })))),
    frame(t(`अब पट्टी को दूसरी तरफ़ से ${a.d} में काटो। पूरे में ${product.d} छोटे हिस्से हुए।`, `Now cut the bar the other way into ${a.d}. The whole has ${product.d} small parts.`), whole(base,
      grid("g", b.d, a.d, (column) => ({ from: `c-${column}-0`, look: column < b.n ? undefined : "dim" })))),
    frame(t(`उस ${show(b)} का ${show(a)} उठाओ: 1/${product.d} ${product.n === 1 ? "का" : "के"} ${parts(product.n).hi}, यानी ${spelled(product)}।`, `Lift ${show(a)} of that ${show(b)}: ${parts(product.n).en} of 1/${product.d}. That is ${spelled(product)}.`), whole(base,
      grid("g", b.d, a.d, () => ({})).map((block) => {
        const [, column, row] = block.id.split("-").map(Number);
        return column < b.n && row < a.n ? raise({ ...block, tone: "pick" }) : { ...block, look: "dim" as const };
      }))),
  ];
}

function explainShare(a: Fraction, into: number): Frame[] {
  if (into === 1) return [frame(t(`1 में बाँटने पर पूरा ${show(a)} एक को मिलता है।`, `Shared into 1, all of ${show(a)} goes to one.`), amount("a", a))];
  if (a.d === 1) {
    const share = fraction(a.n, into);
    const bars = Math.min(a.n, MOST_BARS);
    const rows = (parts: number, taken = false): Picture => ({
      cut: a.n > bars,
      blocks: Array.from({ length: bars }, (_, row) => [
        tray(`tray-${row}`, rowZ(row, bars)),
        ...bar({ id: parts === 1 ? `w${row}` : `w${row}c`, parts, y: ON_TRAY, z: rowZ(row, bars), named: parts <= 12, from: parts > 1 && !taken ? `w${row}` : undefined })
          .map((block, index): Block => (!taken ? block : index === 0 ? { ...block, tone: "pick" } : { ...block, look: "dim" })),
      ]).flat(),
    });
    const wholes = t(`${a.n} ${a.n === 1 ? "पूरा" : "पूरे"}`, `${a.n} whole${a.n === 1 ? "" : "s"}`);
    const cut = into <= FINEST;
    return [
      frame(t(`एक पट्टी यानी 1 पूरा। ${wholes.hi} ${into} में बराबर ${a.n === 1 ? "बाँटना है" : "बाँटने हैं"}।`, `One bar is 1 whole. Share ${wholes.en} equally into ${into}.`), rows(1)),
      ...(cut ? [frame(t(`हरेक पूरे को ${into} बराबर हिस्सों में काटो।`, `Cut every whole into ${into} equal parts.`), rows(into))] : []),
      frame(t(`हरेक पूरे से 1/${into} लो: ${such(a.n)}, यानी ${spelled(share)}।`, `Take 1/${into} from every whole: ${parts(a.n).en} like that. That is ${spelled(share)}.`), cut ? rows(into, true) : amount("s", share)),
    ];
  }
  const fine = fraction(a.n * into, a.d * into);
  const share = fraction(a.n, fine.d);
  return [
    frame(t(`${show(a)} को ${into} में बराबर बाँटना है।`, `Share ${show(a)} equally into ${into}.`), amount("a", a)),
    frame(t(`हरेक हिस्से को ${into} में काटो। अब छोटा हिस्सा 1/${fine.d} है।`, `Cut every part into ${into}. Now a small part is 1/${fine.d}.`), amount("s", fine, { from: (index) => `a${Math.floor(index / into)}` })),
    frame(t(`हरेक से 1 छोटा हिस्सा लो: 1/${fine.d} ${a.n === 1 ? "का" : "के"} ${parts(a.n).hi}, यानी ${spelled(share)}।`, `Take 1 small part from each: ${parts(a.n).en} of 1/${fine.d}. That is ${spelled(share)}.`),
      fine.d <= FINEST ? amount("s", fine, { tone: (index) => (index % into === 0 ? "pick" : undefined), look: (index) => (index % into === 0 ? undefined : "dim") }) : amount("s", share)),
  ];
}

/** Every second group is lifted, what is left over is paler, and the places its group still needs are outlined. */
function inGroups(have: number, need: number, size: number): Picture {
  const full = Math.floor(have / need);
  const picture = laid([...ids("a", have), ...ids("empty", Math.ceil(have / need) * need - have)], size, {
    tone: (index) => (index < full * need && Math.floor(index / need) % 2 === 0 ? "pick" : undefined),
    look: (index) => (index >= have ? "ghost" : full > 0 && index >= full * need ? "dim" : undefined),
  });
  return { ...picture, blocks: picture.blocks.map((block) => (block.tone === "pick" ? raise(block, 0.7) : block)) };
}

function explainFit(a: Fraction, b: Fraction): Frame[] {
  const { size, fineA, fineB, from } = recut(a, b);
  const [have, need] = [fineA.n, fineB.n];
  const answer = fraction(have, need);
  const [full, left] = [Math.floor(have / need), have % need];
  const asks = t(`${show(a)} में ${show(b)} कितनी बार आता है?`, `How many times does ${show(b)} fit in ${show(a)}?`);
  if (size > FINEST || Math.ceil((full + 1) * need / size) > MOST_BARS) {
    // Too much to draw: see how many fit in one whole, then take that many for every whole.
    const inOne = fraction(b.d, b.n);
    const one = b.d <= FINEST ? inGroups(b.d, b.n, b.d) : amount("b", b);
    const first = b.n > b.d && b.d <= FINEST
      ? t(`1 पूरे में 1/${b.d} के ${b.d} टुकड़े हैं, और एक समूह को ${b.n} चाहिए। यानी एक समूह का ${spelled(inOne)}।`, `1 whole has ${b.d} pieces of 1/${b.d}, and one group needs ${b.n}. That is ${spelled(inOne)} of a group.`)
      : t(`पहले 1 पूरे में देखो: ${show(b)} वहाँ ${spelled(inOne)} बार आता है।`, `First look at 1 whole: ${show(b)} fits ${spelled(inOne)} times.`);
    return [
      frame(asks, pair(a, b)),
      frame(first, one),
      frame(t(`हमारे पास ${show(a)} है: ${show(a)} × ${show(simplify(inOne))} = ${spelled(multiply(a, inOne))}।`, `We have ${show(a)}: ${show(a)} × ${show(simplify(inOne))} = ${spelled(multiply(a, inOne))}.`), amount("a", a)),
    ];
  }
  const frames = [frame(asks, pair(a, b))];
  if (a.d !== b.d) frames.push(frame(t(`दोनों को 1/${size} के टुकड़ों में काटो: हमारे पास ${have}, और हरेक समूह में ${need}।`, `Cut both into pieces of 1/${size}: we have ${have}, and each group has ${need}.`), pair(fineA, fineB, from)));
  frames.push(frame(left === 0
    ? t(`कुल टुकड़े: ${have}, हरेक समूह में ${need}: ${full} समूह ${full === 1 ? "बना" : "बने"}। जवाब: ${full}।`, `${have} piece${have === 1 ? "" : "s"} with ${need} in each group: that makes ${full} group${full === 1 ? "" : "s"}. The answer is ${full}.`)
    : full === 0
      ? t(`एक समूह को ${need} टुकड़े चाहिए, हमारे पास ${have} ${have === 1 ? "है" : "हैं"}। जवाब: एक समूह का ${spelled(answer)}।`, `One group needs ${need} pieces and we have ${have}. The answer is ${spelled(answer)} of a group.`)
      : t(`पूरे समूह: ${full}। बचे हुए टुकड़े: ${left}, जो एक समूह का ${show(fraction(left, need))} है। जवाब: ${formatMixed(answer)}।`, `Full groups: ${full}. Pieces left: ${left}, which is ${show(fraction(left, need))} of a group. The answer is ${formatMixed(answer)}.`), inGroups(have, need, size)));
  return frames;
}

function explainCompare(a: Fraction, b: Fraction): Frame[] {
  const order = a.n * b.d - b.n * a.d;
  const same = sidesOf({ a, b }).join(" = ");
  const more = order === 0 ? t(`दोनों बराबर हैं: ${same}।`, `They are the same amount: ${same}.`)
    : order > 0 ? t(`${show(a)} ज़्यादा है, ${show(b)} कम।`, `${show(a)} is more, ${show(b)} is less.`) : t(`${show(b)} ज़्यादा है, ${show(a)} कम।`, `${show(b)} is more, ${show(a)} is less.`);
  const then = (first: Text) => t(`${first.hi} ${more.hi}`, `${first.en} ${more.en}`);
  if (a.d === b.d) return [frame(then(t("हिस्सों की नाप एक जैसी है, इसलिए गिनती देखो।", "The parts are the same size, so look at how many.")), pair(a, b))];
  if (a.n === b.n) return [frame(then(t(`दोनों में ${parts(a.n).hi} ${a.n === 1 ? "है" : "हैं"}, इसलिए देखो किसका हिस्सा बड़ा है।`, `Both have ${parts(a.n).en}, so look at whose parts are bigger.`)), pair(a, b))];
  const { fineA, fineB, from, cut } = recut(a, b);
  return [
    frame(t("पट्टियाँ एक ही नाप की हैं, पर हिस्से अलग नाप के हैं।", "The bars are the same size, but the parts are different sizes."), pair(a, b)),
    frame(then(t(`${cut.hi} अब ${show(fineA)} और ${show(fineB)} हैं।`, `${cut.en} Now we have ${show(fineA)} and ${show(fineB)}.`)), pair(fineA, fineB, from)),
  ];
}

function explainOf(a: Fraction, n: number): Frame[] {
  if (n % a.d !== 0 || a.n > a.d) return explainCopies(n, a);
  const each = n / a.d;
  const answer = each * a.n;
  const groups = t(`${a.n} समूह लो: ${a.n} × ${each} = ${answer}।`, `Take ${a.n} group${a.n === 1 ? "" : "s"}: ${a.n} × ${each} = ${answer}.`);
  if (n > 40) return [
    frame(t(`एक पट्टी यानी पूरे ${n}। इसे ${a.d} बराबर हिस्सों में काटो: हरेक में ${each}।`, `One bar is all ${n}. Cut it into ${a.d} equal parts: ${each} in each.`), amount("a", fraction(a.d, a.d))),
    frame(t(`${such(a.n)} लो: ${a.n} × ${each} = ${answer}।`, `Take ${parts(a.n).en}: ${a.n} × ${each} = ${answer}.`), amount("a", a)),
  ];
  // Many groups stand in two or three lines, so that each ball stays big enough to count.
  const across = Math.ceil(a.d / Math.ceil((a.d * (Math.ceil(Math.sqrt(each)) * 1.5 + 1.5)) / 30));
  return [
    frame(t(`ये ${n} हैं।`, `Here are ${n}.`), whole(balls("b", 1, n))),
    frame(t(`इन्हें ${a.d} बराबर समूहों में बाँटो। हरेक समूह में ${each}।`, `Share them into ${a.d} equal groups. ${each} in each group.`), whole(balls("b", a.d, each, { across }))),
    frame(groups, whole(balls("b", a.d, each, { taken: a.n, across }))),
  ];
}

function explainRename(a: Fraction, d?: number): Frame[] {
  const target = d ? fraction((a.n * d) / a.d, d) : simplify(a);
  if (d === a.d) return [frame(t(`हिस्सों की नाप वही है, इसलिए ऊपर की संख्या भी वही रहती है: ${show(a)}।`, `The parts are the same size, so the top number stays the same: ${show(a)}.`), amount("a", a))];
  if (target.d === a.d) return [frame(t(`${show(a)} पहले से सबसे छोटी संख्याओं में है।`, `${show(a)} already has the smallest numbers.`), amount("a", a))];
  if (target.d > a.d) {
    const cut = target.d / a.d;
    return [
      frame(t(`यह ${show(a)} है।`, `This is ${show(a)}.`), amount("a", a)),
      frame(t(`हरेक हिस्से को ${cut} में काटो। मात्रा वही है, नाम नया है: ${show(target)}।`, `Cut every part into ${cut}. The amount is the same, with a new name: ${show(target)}.`), amount("s", target, { from: (index) => `a${Math.floor(index / cut)}` })),
    ];
  }
  const join = a.d / target.d;
  return [
    frame(t(`यह ${show(a)} है: 1/${a.d} के ${parts(a.n).hi}।`, `This is ${show(a)}: ${parts(a.n).en} of 1/${a.d}.`), amount("a", a)),
    frame(t(`${join}-${join} हिस्से जोड़कर एक बनाओ। मात्रा वही है: ${show(target)}।`, `Join every ${join} parts into one. The amount is the same: ${show(target)}.`), amount("j", target, { from: (index) => `a${index * join}` })),
  ];
}

export function explain(problem: Problem): Frame[] {
  switch (problem.kind) {
    case "name": return explainName(problem.a);
    case "rename": return explainRename(problem.a, problem.d);
    case "of": return explainOf(problem.a, problem.n);
    case "compare": return explainCompare(problem.a, problem.b);
    case "add": return explainAdd(problem.a, problem.b);
    case "subtract": return explainSubtract(problem.a, problem.b);
    case "multiply":
      if (isWhole(problem.a)) return explainCopies(simplify(problem.a).n, problem.b);
      if (isWhole(problem.b)) return explainCopies(simplify(problem.b).n, problem.a);
      return explainPartOfPart(problem.a, problem.b);
    case "divide": return isWhole(problem.b) ? explainShare(simplify(problem.a).d === 1 ? simplify(problem.a) : problem.a, simplify(problem.b).n) : explainFit(problem.a, problem.b);
  }
}

