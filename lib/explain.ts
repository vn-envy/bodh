/**
 * Works any problem through with blocks, using the child's own numbers. Each
 * frame is one sentence and one picture; the last frame always holds the answer.
 */
import { BAR, DEEP, HIGH, ON_TRAY, balls, bar, length, rowZ, toneOf, tray, type Block } from "./blocks.ts";
import { formatAsIs as show, formatMixed, fraction, isWhole, lcm, simplify, withDenominator, type Fraction } from "./fraction.ts";
import type { Frame } from "./lesson.ts";
import { spelled, type Problem } from "./problem.ts";
import { t, type Text } from "./text.ts";

/** Finer cuts than this are drawn as one length; more wholes than this are described, not drawn. */
const FINEST = 24;
const MOST_WHOLES = 4;

const frame = (say: Text, ...blocks: readonly (Block | readonly Block[])[]): Frame => ({ say, scene: { blocks: blocks.flat() } });
const wholesFor = (value: Fraction) => Math.max(1, Math.ceil(value.n / value.d));

/** `count` equal parts laid into trays in order, so pieces keep their identity as they move. */
function laid(ids: readonly string[], size: number, options: Readonly<{ z?: number; trays?: number; named?: boolean; from?: (index: number) => string | undefined; look?: (index: number) => Block["look"]; tone?: (index: number) => Block["tone"] | undefined }> = {}): Block[] {
  const count = options.trays ?? Math.max(1, Math.ceil(ids.length / size));
  const blocks: Block[] = Array.from({ length: count }, (_, index) => tray(`tray-${options.z ?? 0}-${index}`, (options.z ?? 0) + rowZ(index, count)));
  ids.forEach((id, index) => {
    const whole = Math.floor(index / size);
    const [piece] = bar({ id, parts: size, take: 1, left: -BAR / 2 + (BAR / size) * (index % size), y: ON_TRAY, z: (options.z ?? 0) + rowZ(whole, count), named: options.named && size <= 12 });
    blocks.push({ ...piece, id, tone: options.tone?.(index) ?? piece.tone, look: options.look?.(index), from: options.from?.(index) });
  });
  return blocks;
}

const ids = (name: string, count: number) => Array.from({ length: count }, (_, index) => `${name}${index}`);

/** One amount in its trays: separate parts when they can be seen, otherwise one length with its name. */
function amount(name: string, value: Fraction, z = 0, from?: (index: number) => string | undefined): Block[] {
  const wholes = wholesFor(value);
  if (value.d <= FINEST) return laid(ids(name, value.n), value.d, { z, named: true, from });
  return Array.from({ length: wholes }, (_, index) => {
    const here = Math.min(1, value.n / value.d - index);
    const at = z + rowZ(index, wholes);
    return [tray(`tray-${name}-${index}`, at), length(`${name}long${index}`, here, { y: ON_TRAY, z: at, tone: "d5", tag: index === 0 ? show(value) : undefined })];
  }).flat();
}

/** Two amounts, one behind the other. */
function pair(a: Fraction, b: Fraction, from?: Readonly<{ a: (index: number) => string; b: (index: number) => string }>): Block[] {
  const [back, front] = [wholesFor(a), wholesFor(b)];
  const total = back + front;
  const middle = (first: number, count: number) => rowZ(first + (count - 1) / 2, total);
  return [...amount("a", a, middle(0, back), from?.a), ...amount("b", b, middle(back, front), from?.b)];
}

const seeable = (...values: readonly Fraction[]) => values.reduce((sum, value) => sum + wholesFor(value), 0) <= MOST_WHOLES + 1;

function explainName(a: Fraction): Frame[] {
  if (a.n <= a.d) {
    return [
      frame(t("यह एक पूरी पट्टी है।", "This is one whole bar."), tray("tray"), bar({ id: "whole", y: ON_TRAY })),
      frame(t(`इसे ${a.d} बराबर हिस्सों में काटो। हर हिस्सा 1/${a.d} है।`, `Cut it into ${a.d} equal parts. Each part is 1/${a.d}.`), tray("tray"), bar({ id: "p", parts: a.d, y: ON_TRAY, named: a.d <= 12, from: "whole" })),
      frame(t(`${a.n} हिस्से लो। यही ${show(a)} है।`, `Take ${a.n} of them. That is ${show(a)}.`), tray("tray"),
        bar({ id: "p", parts: a.d, y: ON_TRAY, named: a.d <= 12 }).map((block, index) => index < a.n ? { ...block, at: [block.at[0], block.at[1] + 1.1, block.at[2]] as const } : { ...block, look: "dim" as const })),
    ];
  }
  const wholes = Math.floor(a.n / a.d);
  const rest = a.n % a.d;
  return [
    frame(t(`${a.d} हिस्से मिलकर एक पूरा बनाते हैं।`, `${a.d} parts make one whole.`), amount("a", fraction(a.d, a.d))),
    frame(rest === 0
      ? t(`${a.n} हिस्से ${wholes} पूरे भर देते हैं: ${spelled(a)}।`, `${a.n} parts fill ${wholes} wholes: ${spelled(a)}.`)
      : t(`${a.n} हिस्से ${wholes} पूरे भरते हैं और ${rest} बचते हैं: ${spelled(a)}।`, `${a.n} parts fill ${wholes} whole${wholes === 1 ? "" : "s"}, with ${rest} left: ${spelled(a)}.`), amount("a", a)),
  ];
}

/** Cutting both amounts until every part is the same size. */
function recut(a: Fraction, b: Fraction) {
  const size = lcm(a.d, b.d);
  const [fineA, fineB] = [withDenominator(a, size), withDenominator(b, size)];
  const from = { a: (index: number) => `a${Math.floor(index / (size / a.d))}`, b: (index: number) => `b${Math.floor(index / (size / b.d))}` };
  return { size, fineA, fineB, from };
}

function explainAdd(a: Fraction, b: Fraction): Frame[] {
  const { size, fineA, fineB, from } = recut(a, b);
  const total = fraction(fineA.n + fineB.n, size);
  const frames: Frame[] = [];
  if (a.d === b.d) {
    frames.push(frame(t(`सारे हिस्से एक ही नाप के हैं: 1/${size}।`, `All the parts are the same size: 1/${size}.`), pair(a, b)));
  } else {
    frames.push(
      frame(t(`1/${a.d} और 1/${b.d} अलग नाप के हैं, इसलिए इन्हें साथ नहीं गिन सकते।`, `1/${a.d} and 1/${b.d} are different sizes, so we cannot count them together.`), pair(a, b)),
      frame(t(`दोनों को 1/${size} के हिस्सों में काटो। अब ${show(fineA)} और ${show(fineB)} हैं।`, `Cut both into parts of 1/${size}. Now we have ${show(fineA)} and ${show(fineB)}.`), pair(fineA, fineB, from)),
    );
  }
  const together = [...ids("a", fineA.n), ...ids("b", fineB.n)];
  frames.push(frame(t(`अब साथ गिनो: ${fineA.n} + ${fineB.n} = ${total.n} हिस्से, यानी ${spelled(total)}।`, `Now count them together: ${fineA.n} + ${fineB.n} = ${total.n} parts. That is ${spelled(total)}.`),
    size <= FINEST ? laid(together, size, { named: true }) : amount("a", total)));
  return frames;
}

function explainSubtract(a: Fraction, b: Fraction): Frame[] {
  const { size, fineA, fineB, from } = recut(a, b);
  const left = fraction(fineA.n - fineB.n, size);
  const frames: Frame[] = [frame(a.d === b.d
    ? t(`हमारे पास 1/${size} के ${fineA.n} हिस्से हैं।`, `We have ${fineA.n} parts of 1/${size}.`)
    : t(`${show(a)} में से ${show(b)} निकालना है, पर हिस्सों की नाप अलग है।`, `We want to take ${show(b)} from ${show(a)}, but the parts are different sizes.`),
  a.d === b.d ? amount("a", a) : pair(a, b))];
  if (a.d !== b.d) frames.push(frame(t(`दोनों को 1/${size} के हिस्सों में काटो: ${show(fineA)} और ${show(fineB)}।`, `Cut both into parts of 1/${size}: ${show(fineA)} and ${show(fineB)}.`), pair(fineA, fineB, from)));
  frames.push(frame(t(`${fineB.n} हिस्से निकालो। ${left.n} बचे: ${spelled(left)}।`, `Take ${fineB.n} away. ${left.n} ${left.n === 1 ? "is" : "are"} left: ${spelled(left)}.`),
    size <= FINEST ? laid(ids("a", fineA.n), size, { named: true, look: (index) => index >= left.n ? "ghost" : undefined }) : amount("a", left)));
  return frames;
}

function explainCopies(times: number, a: Fraction): Frame[] {
  const total = fraction(times * a.n, a.d);
  const each = wholesFor(a);
  const drawn = Math.min(times, Math.max(1, Math.floor(MOST_WHOLES / each)));
  const rows = Array.from({ length: drawn }, (_, copy) => laid(ids(`c${copy}-`, a.n), a.d, { z: rowZ(copy * each + (each - 1) / 2, drawn * each), named: true })).flat();
  const first = frame(t(`एक बार में ${a.n} हिस्से हैं, हर एक 1/${a.d} का।`, `One lot is ${a.n} part${a.n === 1 ? "" : "s"} of 1/${a.d}.`), laid(ids("c0-", a.n), a.d, { named: true }));
  const all = frame(t(`${times} बार लो: ${times} × ${a.n} = ${total.n} हिस्से।`, `Take ${times} lots: ${times} × ${a.n} = ${total.n} parts.`), a.d <= FINEST ? rows : amount("c", a));
  const last = t(`हिस्से की नाप नहीं बदली, सिर्फ़ गिनती बदली: ${spelled(total)}।`, `The size of a part never changed, only how many: ${spelled(total)}.`);
  const every = Array.from({ length: times }, (_, copy) => ids(`c${copy}-`, a.n)).flat();
  return [first, all, frame(last, seeable(total) && a.d <= FINEST ? laid(every, a.d, { named: true }) : a.d <= FINEST ? rows : amount("c", a))];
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
  const product = fraction(a.n * b.n, a.d * b.d);
  const base = tray("tray", 0, { deep: DEEP * 2 });
  const lift = (block: Block): Block => ({ ...block, at: [block.at[0], block.at[1] + 1.1, block.at[2]] });
  if (a.n > a.d || b.n > b.d || a.d * b.d > 60) {
    return [
      frame(t(`${show(b)} से शुरू करो।`, `Start with ${show(b)}.`), amount("b", b)),
      frame(t(`हर हिस्से को ${a.d} में काटो, फिर ${a.n} लो।`, `Cut every part into ${a.d}, then take ${a.n} of each.`), amount("b", withDenominator(b, a.d * b.d), 0, (index) => `b${Math.floor(index / a.d)}`)),
      frame(t(`ऊपर ${a.n} × ${b.n}, नीचे ${a.d} × ${b.d}: ${spelled(product)}।`, `On top ${a.n} × ${b.n}, below ${a.d} × ${b.d}: ${spelled(product)}.`), amount("b", product)),
    ];
  }
  return [
    frame(t(`पहले ${show(b)} लो: ${b.d} में से ${b.n} हिस्से।`, `First take ${show(b)}: ${b.n} of ${b.d} parts.`), base,
      grid("c", b.d, 1, (column) => ({ tone: toneOf(b.d), look: column < b.n ? undefined : "dim" }))),
    frame(t(`अब पट्टी को दूसरी तरफ़ से ${a.d} में काटो। पूरे में ${product.d} छोटे हिस्से हुए।`, `Now cut the bar the other way into ${a.d}. The whole has ${product.d} small parts.`), base,
      grid("g", b.d, a.d, (column) => ({ from: `c-${column}-0`, look: column < b.n ? undefined : "dim" }))),
    frame(t(`उन ${show(b)} में से ${show(a)} उठाओ: ${product.d} में से ${product.n}, यानी ${spelled(product)}।`, `Lift ${show(a)} of that ${show(b)}: ${product.n} of ${product.d}. That is ${spelled(product)}.`), base,
      grid("g", b.d, a.d, () => ({})).map((block) => {
        const [, column, row] = block.id.split("-").map(Number);
        return column < b.n && row < a.n ? lift({ ...block, tone: "pick" }) : { ...block, look: "dim" as const };
      })),
  ];
}

function explainShare(a: Fraction, people: number): Frame[] {
  if (a.d === 1) {
    const share = fraction(a.n, people);
    const drawn = Math.min(a.n, MOST_WHOLES);
    const rows = (cut: boolean, only: boolean) => Array.from({ length: drawn }, (_, row) => [
      tray(`tray-${row}`, rowZ(row, drawn)),
      ...bar({ id: `w${row}${cut ? "c" : ""}`, parts: cut ? people : 1, y: ON_TRAY, z: rowZ(row, drawn), named: people <= 12, from: cut && !only ? `w${row}` : undefined })
        .map((block, index) => only ? { ...block, tone: index === 0 ? "pick" as const : block.tone, look: index === 0 ? undefined : "dim" as const } : block),
    ]).flat();
    return [
      frame(t(`${a.n} पट्टियाँ ${people} लोगों में बराबर बाँटनी हैं।`, `Share ${a.n} bars equally among ${people}.`), rows(false, false)),
      frame(t(`हर पट्टी को ${people} बराबर हिस्सों में काटो।`, `Cut every bar into ${people} equal parts.`), rows(true, false)),
      frame(t(`एक को हर पट्टी से एक हिस्सा: 1/${people} के ${a.n}, यानी ${spelled(share)}।`, `One person gets one part from every bar: ${a.n} of 1/${people}. That is ${spelled(share)}.`), rows(true, true)),
    ];
  }
  const fine = fraction(a.n * people, a.d * people);
  const share = fraction(a.n, a.d * people);
  return [
    frame(t(`${show(a)} को ${people} बराबर हिस्सों में बाँटना है।`, `Share ${show(a)} equally into ${people}.`), amount("a", a)),
    frame(t(`हर हिस्से को ${people} में काटो। अब छोटा हिस्सा 1/${fine.d} है।`, `Cut every part into ${people}. Now a small part is 1/${fine.d}.`), amount("a", fine, 0, (index) => `a${Math.floor(index / people)}`)),
    frame(t(`एक के पास 1/${fine.d} के ${a.n}: ${spelled(share)}।`, `Each share gets ${a.n} of 1/${fine.d}: ${spelled(share)}.`),
      fine.d <= FINEST ? laid(ids("a", fine.n), fine.d, { named: true, tone: (index) => index % people === 0 ? "pick" : undefined, look: (index) => index % people === 0 ? undefined : "dim" }) : amount("a", share)),
  ];
}

function explainFit(a: Fraction, b: Fraction): Frame[] {
  const { size, fineA, fineB, from } = recut(a, b);
  const answer = fraction(fineA.n, fineB.n);
  const full = Math.floor(fineA.n / fineB.n);
  const left = fineA.n % fineB.n;
  const count = left === 0
    ? t(`${fineA.n} हिस्से, हर समूह में ${fineB.n}: ${full} समूह बने। जवाब: ${full}।`, `${fineA.n} parts, ${fineB.n} in each group: that makes ${full} group${full === 1 ? "" : "s"}. The answer is ${full}.`)
    : full === 0
      ? t(`एक समूह को ${fineB.n} हिस्से चाहिए, हमारे पास ${left} हैं: ${spelled(answer)} समूह।`, `One group needs ${fineB.n} parts and we have ${left}: ${spelled(answer)} of a group.`)
      : t(`${full} पूरे समूह, और ${left} हिस्से बचे, जो एक समूह का ${show(fraction(left, fineB.n))} हैं: ${formatMixed(answer)}।`, `${full} full group${full === 1 ? "" : "s"}, and ${left} left, which is ${show(fraction(left, fineB.n))} of a group: ${formatMixed(answer)}.`);
  if (!seeable(a) || size > FINEST) {
    const inOne = fraction(b.d, b.n);
    return [
      frame(t(`पहले एक पूरे में देखो: ${show(b)} कितनी बार आता है?`, `First look at one whole: how many times does ${show(b)} fit?`), amount("b", fraction(b.d <= FINEST ? b.d : 1, b.d <= FINEST ? b.d : 1))),
      frame(t(`एक पूरे में ${spelled(inOne)} बार। हमारे पास ${show(a)} है, तो ${show(a)} × ${show(simplify(inOne))} = ${spelled(answer)}।`, `${spelled(inOne)} times in one whole. We have ${show(a)}, so ${show(a)} × ${show(simplify(inOne))} = ${spelled(answer)}.`),
        amount("b", fraction(b.d <= FINEST ? b.d : 1, b.d <= FINEST ? b.d : 1))),
    ];
  }
  const frames = [frame(t(`${show(a)} में ${show(b)} कितनी बार समाता है?`, `How many times does ${show(b)} fit into ${show(a)}?`), pair(a, b))];
  if (a.d !== b.d) frames.push(frame(t(`दोनों को 1/${size} के हिस्सों में काटो: ${fineA.n} हिस्से, और हर समूह में ${fineB.n}।`, `Cut both into parts of 1/${size}: ${fineA.n} parts, and ${fineB.n} in each group.`), pair(fineA, fineB, from)));
  frames.push(frame(count, laid(ids("a", fineA.n), size, {
    named: true,
    tone: (index) => Math.floor(index / fineB.n) % 2 === 0 ? "pick" : undefined,
    look: (index) => index >= full * fineB.n ? "dim" : undefined,
  })));
  return frames;
}

function explainCompare(a: Fraction, b: Fraction): Frame[] {
  const order = a.n * b.d - b.n * a.d;
  const more = order === 0 ? t(`दोनों बराबर हैं: ${show(a)} = ${show(b)}।`, `They are the same amount: ${show(a)} = ${show(b)}.`)
    : order > 0 ? t(`${show(a)} ज़्यादा है।`, `${show(a)} is more.`) : t(`${show(b)} ज़्यादा है।`, `${show(b)} is more.`);
  const both = (first: Text) => t(`${first.hi} ${more.hi}`, `${first.en} ${more.en}`);
  if (a.d === b.d) return [frame(both(t("हिस्सों की नाप एक जैसी है, इसलिए गिनती देखो।", "The parts are the same size, so look at how many.")), pair(a, b))];
  if (a.n === b.n) return [frame(both(t(`दोनों में ${a.n} हिस्से हैं, इसलिए देखो किसका हिस्सा बड़ा है।`, `Both have ${a.n} part${a.n === 1 ? "" : "s"}, so look at whose parts are bigger.`)), pair(a, b))];
  const { size, fineA, fineB, from } = recut(a, b);
  return [
    frame(t("पट्टियाँ एक ही नाप की हैं, पर हिस्से अलग हैं।", "The bars are the same size, but the parts are different."), pair(a, b)),
    frame(both(t(`दोनों को 1/${size} में काटो: ${show(fineA)} और ${show(fineB)}।`, `Cut both into 1/${size}: ${show(fineA)} and ${show(fineB)}.`)), pair(fineA, fineB, from)),
  ];
}

function explainOf(a: Fraction, n: number): Frame[] {
  if (n % a.d !== 0 || a.n > a.d) return explainCopies(n, a);
  const each = n / a.d;
  const answer = each * a.n;
  if (n > 40) return [frame(t(`${n} को ${a.d} बराबर समूहों में बाँटो: हर समूह में ${each}। ${a.n} समूह लो: ${answer}।`, `Share ${n} into ${a.d} equal groups: ${each} in each. Take ${a.n}: ${answer}.`), amount("a", a))];
  return [
    frame(t(`ये ${n} हैं।`, `Here are ${n}.`), balls("b", 1, n)),
    frame(t(`इन्हें ${a.d} बराबर समूहों में बाँटो। हर समूह में ${each}।`, `Share them into ${a.d} equal groups. ${each} in each group.`), balls("b", a.d, each)),
    frame(t(`${a.n} समूह लो: ${a.n} × ${each} = ${answer}।`, `Take ${a.n} group${a.n === 1 ? "" : "s"}: ${a.n} × ${each} = ${answer}.`), balls("b", a.d, each, { taken: a.n })),
  ];
}

function explainRename(a: Fraction, d?: number): Frame[] {
  const target = d ? fraction((a.n * d) / a.d, d) : simplify(a);
  if (target.d === a.d) return explainName(a);
  if (target.d > a.d) {
    const cut = target.d / a.d;
    return [
      frame(t(`यह ${show(a)} है।`, `This is ${show(a)}.`), amount("a", a)),
      frame(t(`हर हिस्से को ${cut} में काटो। मात्रा वही है, नाम नया है: ${show(target)}।`, `Cut every part into ${cut}. The amount is the same, with a new name: ${show(target)}.`), amount("a", target, 0, (index) => `a${Math.floor(index / cut)}`)),
    ];
  }
  const join = a.d / target.d;
  return [
    frame(t(`यह ${show(a)} है: छोटे-छोटे ${a.n} हिस्से।`, `This is ${show(a)}: ${a.n} small parts.`), amount("a", a)),
    frame(t(`हर ${join} हिस्सों को जोड़कर एक बनाओ। मात्रा वही है: ${show(target)}।`, `Join every ${join} parts into one. The amount is the same: ${show(target)}.`), amount("j", target, 0, () => "a")),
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

