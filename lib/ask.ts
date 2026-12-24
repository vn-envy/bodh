import { compare, fraction, type Fraction } from "./fraction.ts";
import type { Problem } from "./problem.ts";
import { t, type Text } from "./text.ts";

/**
 * Turns what a child types into a problem Bodh can teach. Plain rules, on the
 * device: Hindi, English or a mix, in digits, symbols or everyday words. When it
 * cannot read a question it says what to try instead; it never guesses.
 */
export type Reading =
  | Readonly<{ problem: Problem; trouble?: undefined }>
  | Readonly<{ problem: null; trouble: Trouble }>;

export type Trouble = "empty" | "words" | "no-fraction" | "too-many" | "zero" | "below-zero" | "too-big";

export const TROUBLE: Record<Trouble, Text> = {
  "empty": t("अपना सवाल यहाँ लिखो, जैसे 5/6 + 1/4", "Type your question here, like 5/6 + 1/4"),
  "words": t("इसे संख्याओं में लिखो, जैसे 3/4 ÷ 1/8", "Write it with numbers, like 3/4 ÷ 1/8"),
  "no-fraction": t("Bodh अभी सिर्फ़ भिन्न (fractions) सिखाता है, जैसे 1/2 + 1/3", "Bodh teaches only fractions for now, like 1/2 + 1/3"),
  "too-many": t("एक बार में दो संख्याएँ लिखो, जैसे 1/2 + 1/3", "Write two numbers at a time, like 1/2 + 1/3"),
  "zero": t("शून्य (0) से भाग नहीं होता। सवाल एक बार फिर देखो।", "Nothing can be divided by zero. Check the question once more."),
  "below-zero": t("यहाँ बड़ी मात्रा, छोटी में से निकल रही है। संख्याओं का क्रम देखो।", "This takes a bigger amount from a smaller one. Check the order."),
  "too-big": t("छोटी संख्याओं से कोशिश करो: 100 तक।", "Try smaller numbers, up to 100."),
};

const VULGAR: Record<string, string> = { "½": "1/2", "⅓": "1/3", "⅔": "2/3", "¼": "1/4", "¾": "3/4", "⅕": "1/5", "⅖": "2/5", "⅗": "3/5", "⅘": "4/5", "⅙": "1/6", "⅚": "5/6", "⅛": "1/8", "⅜": "3/8", "⅝": "5/8", "⅞": "7/8", "⅐": "1/7", "⅑": "1/9", "⅒": "1/10" };
const COUNTS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  ek: 1, do: 2, teen: 3, tin: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhah: 6, chhe: 6, saat: 7, aath: 8, nau: 9, das: 10, gyarah: 11, barah: 12,
  "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पाँच": 5, "पांच": 5, "छह": 6, "छः": 6, "सात": 7, "आठ": 8, "नौ": 9, "दस": 10, "ग्यारह": 11, "बारह": 12,
};
const COUNT = `(${Object.keys(COUNTS).join("|")})`;
const OVER = "(?:बटा|बटे|bata|bate|batta|upon|by|over)";
const NAMED: readonly (readonly [string, number])[] = [
  ["hal(?:f|ves)|aadha|adha|aadhe|आधा|आधे|आधी", 2],
  ["thirds?|tihai|तिहाई", 3],
  ["quarters?|fourths?|chauthai|chauthaai|चौथाई", 4],
  ["fifths?|पाँचवाँ|पांचवां", 5],
  ["sixths?|छठा", 6],
  ["eighths?|आठवाँ|आठवां", 8],
  ["tenths?|दसवाँ|दसवां", 10],
];
/** Hindi has single words for these, and children use them. */
const SPECIAL: readonly (readonly [string, string])[] = [["paun|pauna|paune|पौन|पौना|पौने", "3/4"], ["sawa|sava|सवा", "1 1/4"], ["dedh|डेढ़|डेढ़", "1 1/2"], ["dhai|adhai|ढाई|अढ़ाई", "2 1/2"]];

function tidy(input: string) {
  let text = ` ${input.normalize("NFC").toLowerCase()} `
    .replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x0966))
    .replace(/(\d)?([½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞⅐⅑⅒])/g, (_, whole: string | undefined, sign: string) => `${whole ?? ""} ${VULGAR[sign]}`)
    .replace(/[⁄∕]/g, "/").replace(/[–—−]/g, "-").replace(/[×✕*·]/g, " x ").replace(/÷/g, " ÷ ");
  for (const [words, value] of SPECIAL) text = text.replace(new RegExp(`(?<![\\p{L}\\p{M}])(?:${words})(?![\\p{L}\\p{M}])`, "gu"), ` ${value} `);
  for (const [words, d] of NAMED) {
    text = text
      .replace(new RegExp(`(?<![\\p{L}\\p{M}])${COUNT}[\\s-]+(?:${words})(?![\\p{L}\\p{M}])`, "gu"), (_, count: string) => ` ${COUNTS[count]}/${d} `)
      .replace(new RegExp(`(?<![\\p{L}\\p{M}])(?:an?\\s+)?(?:${words})(?![\\p{L}\\p{M}])`, "gu"), ` 1/${d} `);
  }
  const number = (word: string) => COUNTS[word] ?? word;
  return text
    // "3 बटा 4", "तीन बटा चार", "3 by 4" and "three upon four" are all how 3/4 is said aloud.
    .replace(new RegExp(`(?<![\\p{L}\\p{M}])(${COUNT}|\\d+)\\s*${OVER}\\s*(${COUNT}|\\d+)(?![\\p{L}\\p{M}])`, "gu"), (_, top: string, _word: string, bottom: string) => ` ${number(top)}/${number(bottom)} `)
    .replace(/(\d+)\s*\/\s*(\d+)/g, "$1/$2")
    .replace(/(\d+)\s*(?:सही|sahi|and)\s*(\d+\/\d+)/g, "$1 $2")
    .replace(/\s+/g, " ");
}

type Found = Readonly<{ value: Fraction; written: boolean; start: number; end: number }>;

function numbers(text: string): Found[] {
  return [...text.matchAll(/(\d+) (\d+)\/(\d+)|(\d+)\/(\d+)|(\d+)/g)].map((match) => {
    const [whole, n, d] = match[4] ? [0, Number(match[4]), Number(match[5])] : match[6] ? [0, Number(match[6]), 1] : [Number(match[1]), Number(match[2]), Number(match[3])];
    return { value: d === 0 ? { n: 1, d: 0 } : fraction(whole * d + n, d), written: !match[6], start: match.index, end: match.index + match[0].length };
  });
}

/** Every number written in a piece of text, however it was written. */
export const numbersIn = (input: string) => new Set(tidy(input).match(/\d+/g) ?? []);

const OPERATIONS: readonly (readonly ["add" | "subtract" | "multiply" | "divide" | "compare", RegExp])[] = [
  ["divide", /÷|divid|bhaag|bhag\b|भाग|:/],
  ["compare", /[<>]|\bvs\b|bigger|greater|larger|smaller|\bless\b|which|compare|\bor\b|\bya\b|bada|badi|chhota|chota|kaun|या(?![\p{L}\p{M}])|बड़|छोट|ज़्यादा|ज्यादा|कौन|तुलना/u],
  ["multiply", /\bx\b|times|multipl|\bof\b|\binto\b|guna|गुणा|गुना/],
  ["subtract", /-|minus|subtract|take away|ghata|घट|निकाल/],
  ["add", /\+|\bplus\b|\badd\b|\bsum\b|jod|जोड़|जोड़/],
];
const OF = /^\s*(?:x|of|का|के|की|ka|ke|ki)\s*$/;

const problemOf = (problem: Problem): Reading => ({ problem });
const trouble = (reason: Trouble): Reading => ({ problem: null, trouble: reason });

export function readQuestion(input: string): Reading {
  const text = tidy(input);
  if (!text.trim()) return trouble("empty");

  // "3/4 = ?/8" asks for the same amount with another number of parts.
  const renamed = /(\d+)\/(\d+) ?= ?(?:\?|_+|x|□)? ?\/ ?(\d+)/.exec(text);
  if (renamed) {
    const [n, d, target] = renamed.slice(1).map(Number);
    if (d === 0 || target === 0) return trouble("zero");
    if (Math.max(n, d, target) > 100) return trouble("too-big");
    return Number.isInteger((n * target) / d) && (target % d === 0 || d % target === 0) ? problemOf({ kind: "rename", a: fraction(n, d), d: target }) : trouble("words");
  }

  const found = numbers(text.replace(/=.*$/, " "));
  if (found.length === 0) return trouble("words");
  if (found.some(({ value }) => value.d === 0)) return trouble("zero");
  if (found.some(({ value }) => value.d > 100 || value.n / value.d > 100)) return trouble("too-big");
  if (found.length > 2) return trouble("too-many");

  if (found.length === 1) {
    const [{ value, written }] = found;
    if (!written) return trouble("no-fraction");
    if (value.n === 0) return trouble("words");
    return problemOf(/simpl|lowest|equivalent|same|सरल|तुल्य|बराबर|saral/.test(text) ? { kind: "rename", a: value } : { kind: "name", a: value });
  }

  const [first, second] = found;
  const between = text.slice(first.end, second.start);
  const rest = `${text.slice(0, first.start)} ${text.slice(second.end)}`;
  const kind = OPERATIONS.find(([, pattern]) => pattern.test(between))?.[0]
    ?? (OF.test(between) ? "multiply" : OPERATIONS.find(([, pattern]) => pattern.test(rest))?.[0]);
  if (!kind) return trouble("words");

  const [a, b] = [first.value, second.value];
  if (kind === "divide" && b.n === 0) return trouble("zero");
  if (a.n === 0 || b.n === 0) return trouble("words");
  if (kind === "divide" && !first.written && !second.written) return problemOf({ kind, a, b });
  if (!first.written && !second.written) return trouble("no-fraction");
  if (kind === "subtract" && compare(a, b) < 0) return trouble("below-zero");
  if (kind === "multiply" && OF.test(between) && !/x/.test(between) && first.written !== second.written) {
    // English says "3/4 of 20"; Hindi says "20 का 3/4".
    const [part, things] = first.written ? [a, b.n] : [b, a.n];
    if (part.n <= part.d && (things * part.n) % part.d === 0) return problemOf({ kind: "of", a: part, n: things });
  }
  return problemOf({ kind, a, b });
}
