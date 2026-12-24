import { compare, fraction, type Fraction } from "./fraction.ts";
import { sameProblem, type Problem } from "./problem.ts";
import { t, type Text } from "./text.ts";

/**
 * Turns what a child types into a problem Bodh can teach: Hindi, English or a
 * mix, in digits, symbols or everyday words. It reads word by word and must know
 * every word. One it does not know may change the question, and so may two ways
 * to read the same words, so then it says what to try instead of guessing.
 */
export type Reading =
  | Readonly<{ problem: Problem; trouble?: undefined }>
  | Readonly<{ problem: null; trouble: Trouble }>;

export type Trouble = "empty" | "words" | "no-fraction" | "too-many" | "zero" | "not-yet" | "below-zero" | "too-big";

export const TROUBLE: Record<Trouble, Text> = {
  "empty": t("अपना सवाल यहाँ लिखो, जैसे 5/6 + 1/4", "Type your question here, like 5/6 + 1/4"),
  "words": t("इसे संख्याओं में लिखो, जैसे 3/4 ÷ 1/8", "Write it with numbers, like 3/4 ÷ 1/8"),
  "no-fraction": t("Bodh अभी सिर्फ़ भिन्न (fractions) सिखाता है, जैसे 1/2 + 1/3", "Bodh teaches only fractions for now, like 1/2 + 1/3"),
  "too-many": t("एक बार में दो संख्याएँ लिखो, जैसे 1/2 + 1/3", "Write two numbers at a time, like 1/2 + 1/3"),
  "zero": t("शून्य (0) से भाग नहीं होता। सवाल एक बार फिर देखो।", "Nothing can be divided by zero. Check the question once more."),
  "not-yet": t("दशमलव (0.5) और 0 वाले सवाल Bodh अभी नहीं पढ़ता। भिन्न में लिखो, जैसे 1/2", "Bodh cannot read decimals (0.5) or 0 yet. Write a fraction, like 1/2"),
  "below-zero": t("यहाँ बड़ी मात्रा, छोटी में से निकल रही है। संख्याओं का क्रम देखो।", "This takes a bigger amount from a smaller one. Check the order."),
  "too-big": t("छोटी संख्याओं से कोशिश करो: 100 तक।", "Try smaller numbers, up to 100."),
};

/* ------------------------------------------------------------ the words */

type Operation = "add" | "subtract" | "multiply" | "divide" | "compare";
type Joint = "of" | "and" | "from" | "in" | "by" | "se" | "ko" | "plus-a-part" | "over" | "/" | "=" | "blank" | "people";
type Token =
  | Readonly<{ is: "number"; n: number }>
  /** half, third, चौथाई: one part when a whole is cut into d */
  | Readonly<{ is: "part"; d: number }>
  /** पौन, डेढ़, ढाई: amounts with a name of their own */
  | Readonly<{ is: "named"; value: Fraction }>
  /** सवा, पौने, साढ़े: quarters added to the whole number that follows, or to 1 */
  | Readonly<{ is: "quarters"; more: number }>
  | Readonly<{
    is: "do";
    operation: Operation;
    /** smaller (true) or bigger (false), when the word says which */
    less?: boolean;
    /** "difference": the bigger amount may come second */
    either?: boolean;
    /** "share": the amount goes to people */
    share?: boolean;
  }>
  /** kg, cup, roti: what the amounts are amounts of */
  | Readonly<{ is: "thing"; name: string }>
  | Readonly<{ is: "simplify" | "filler" | Joint }>;

const plain = (word: string) => word.toLowerCase().normalize("NFD").replace(/\u093c/g, "").replace(/\u0901/g, "\u0902").normalize("NFC");

const WORDS = new Map<string, Token>();
const know = (token: Token, words: string) => words.split(" ").forEach((word) => WORDS.set(plain(word), token));

([
  "one ek एक", "two do दो", "three teen tin तीन", "four char chaar चार", "five paanch panch पाँच", "six chhah chhe chhay छह छः छ", "seven saat सात", "eight aath आठ",
  "nine nau नौ", "ten das दस", "eleven gyarah ग्यारह", "twelve barah बारह", "thirteen terah तेरह", "fourteen chaudah चौदह", "fifteen pandrah पंद्रह पन्द्रह",
  "sixteen solah सोलह", "seventeen satrah सत्रह", "eighteen atharah अठारह", "nineteen unnis उन्नीस", "twenty bees बीस",
]).forEach((words, index) => know({ is: "number", n: index + 1 }, words));

know({ is: "part", d: 2 }, "half halves aadha adha aadhe aadhi आधा आधे आधी");
know({ is: "part", d: 3 }, "third thirds tihai तिहाई");
know({ is: "part", d: 4 }, "quarter quarters fourth fourths chauthai chauthaai चौथाई पाव paav");
know({ is: "part", d: 5 }, "fifth fifths पाँचवाँ पाँचवें पाँचवे");
know({ is: "part", d: 6 }, "sixth sixths छठा छठे");
know({ is: "part", d: 7 }, "seventh sevenths सातवाँ सातवें सातवे");
know({ is: "part", d: 8 }, "eighth eighths आठवाँ आठवें आठवे");
know({ is: "part", d: 9 }, "ninth ninths नौवाँ नौवें नौवे");
know({ is: "part", d: 10 }, "tenth tenths दसवाँ दसवें दसवे");
know({ is: "part", d: 12 }, "twelfth twelfths बारहवाँ बारहवें बारहवे");
know({ is: "named", value: fraction(3, 4) }, "paun pauna पौन पौना");
know({ is: "named", value: fraction(3, 2) }, "dedh डेढ़");
know({ is: "named", value: fraction(5, 2) }, "dhai adhai ढाई अढ़ाई");
know({ is: "quarters", more: 1 }, "sawa sava सवा");
know({ is: "quarters", more: -1 }, "paune पौने");
know({ is: "quarters", more: 2 }, "saadhe sadhe साढ़े");

know({ is: "do", operation: "add" }, "+ plus add adding added sum total altogether jod jodo jodna jodkar जोड़ जोड़ो जोड़ना जोड़कर जोड़िए जोड़ें जोड़ा योग योगफल कुल जमा");
know({ is: "do", operation: "subtract" }, "- minus subtract subtracted subtracting away ghata ghatao ghatana घटा घटाओ घटाना घटाइए घटाएँ घटाकर");
know({ is: "do", operation: "subtract", either: true }, "difference antar अंतर");
know({ is: "do", operation: "multiply" }, "* × x times multiply multiplied multiplying product guna gunaa गुणा गुना गुणनफल");
know({ is: "do", operation: "divide" }, "÷ divide divided dividing bhaagfal भागफल विभाजित");
know({ is: "do", operation: "divide", share: true }, "share shared shares sharing baanto banto बाँटो बाँटा बाँटी बाँटे बाँटना बाँटनी बाँटने बाँटें बाँटकर");
know({ is: "do", operation: "compare" }, "< > vs versus or ya या compare tulna तुलना");
know({ is: "do", operation: "compare", less: false }, "more bigger greater larger most biggest greatest largest bada badi bade zyada jyada बड़ा बड़ी बड़े ज़्यादा अधिक");
know({ is: "do", operation: "compare", less: true }, "less smaller lesser least smallest chhota chota chhoti choti kam छोटा छोटी छोटे कम");
know({ is: "simplify" }, "simplify simplified simplest lowest reduce saral सरल सरलतम");

know({ is: "of" }, "of का के की ka ke ki");
know({ is: "and" }, "and & , ; aur और तथा");
know({ is: "from" }, "from");
know({ is: "in" }, "to among mein mai me");
know({ is: "by" }, "by");
know({ is: "se" }, "se से with");
know({ is: "ko" }, "ko को");
know({ is: "over" }, "बटा बटे bata bate batta over upon");
know({ is: "plus-a-part" }, "सही sahi");
know({ is: "/" }, "/");
know({ is: "=" }, "= equals equal बराबर barabar");
know({ is: "blank" }, "? _ □");
know({ is: "people" }, "people persons children kids friends girls boys logon logo bachchon bachcho doston dosto लोग लोगों बच्चे बच्चों दोस्त दोस्तों");
for (const things of [
  "kg kilo kilos kilogram kilograms किलो किग्रा", "km kilometre kilometres kilometer kilometers किलोमीटर किमी", "m metre metres meter meters मीटर", "cm सेमी",
  "l litre litres liter liters लीटर", "cup cups कप", "glass glasses गिलास", "hour hours ghante ghanta घंटा घंटे", "cake cakes केक", "pizza pizzas पिज़्ज़ा", "bar bars पट्टी पट्टियाँ पट्टियों",
  "chocolate chocolates चॉकलेट", "roti rotis chapati chapatis रोटी रोटियाँ रोटियों", "laddoo laddoos laddu laddus ladoo ladoos लड्डू लड्डुओं", "apple apples सेब सेबों", "mango mangoes आम आमों",
  "rupee rupees rs ₹ रुपये रुपए", "marble marbles कंचे कंचों", "sweets sweet मिठाई मिठाइयाँ",
]) know({ is: "thing", name: things.split(" ")[0] }, things);
know({ is: "filler" }, "a an the is are what whats which how much many find solve calculate work out evaluate please answer value amount i do does my it this question sum's show tell take taking equally between when we be will been form terms term fraction fractions part parts both number numbers "
  + "in up ! . : ( ) \" ' [ ] { } | "
  + "kya hai hain hoga honge kitna kitne kitni kaun kaunsa kaunsi konsa sa si batao bataiye karo karna kar karke karen kijiye dijiye de den nikalo solve hal iska inka "
  + "क्या है हैं होगा होंगे कितना कितने कितनी कौन कौनसा कौनसी सा सी से बताओ बताइए बता हल करो करना कर करके करें कीजिए दीजिए दें दे देना निकालो ज्ञात मान मिलाकर मिलाओ उत्तर सवाल भिन्न भिन्नों हिस्सा हिस्से दोनों इसे इनका इनको रूप");
know({ is: "se" }, "से");
know({ is: "in" }, "में");

const SHARE = new Set(["भाग", "bhag", "bhaag"].map(plain));
/** After one of these, दो and "do" mean "give" or "make", not the number 2. */
const ASKS = new Set(["भाग", "bhag", "bhaag", "जोड़", "jod", "घटा", "ghata", "कर", "kar", "बता", "how", "निकाल"].map(plain));
const GIVES = new Set(["दो", "do", "दे", "de", "देना", "दें", "दीजिए", "dijiye", "करो", "karo", "कर", "kar", "करना", "करें", "कीजिए", "kijiye"].map(plain));

const VULGAR: Record<string, string> = { "½": "1/2", "⅓": "1/3", "⅔": "2/3", "¼": "1/4", "¾": "3/4", "⅕": "1/5", "⅖": "2/5", "⅗": "3/5", "⅘": "4/5", "⅙": "1/6", "⅚": "5/6", "⅛": "1/8", "⅜": "3/8", "⅝": "5/8", "⅞": "7/8", "⅐": "1/7", "⅑": "1/9", "⅒": "1/10" };

const split = (input: string) => plain(input)
  .replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x0966))
  .replace(/[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞⅐⅑⅒]/g, (sign) => ` ${VULGAR[sign]} `)
  .replace(/[⁄∕]/g, "/").replace(/[–—−]/g, "-").replace(/[✕✖·]/g, "×").replace(/।/g, ".").replace(/…/g, "?")
  // "one-half" is two words, not a subtraction.
  .replace(/(?<=\p{L}\p{M}*)-(?=\p{L})/gu, " ")
  .replace(/^\s*(?:q(?:uestion)?|प्रश्न|सवाल)?\s*\.?\s*\d+\s*[.)]\s+(?=\S)/u, "")
  .match(/\d+(?:[.,]\d+)?|[\p{L}\p{M}]+|_+|[^\s]/gu) ?? [];

const isNumber = (word: string | undefined) => word !== undefined && (/^\d+$/.test(word) || ["number", "part", "named", "quarters"].includes(WORDS.get(word)?.is ?? ""));

/** The meaning of every word, or null when one of them is not known or the amounts are of different things. */
function understand(words: readonly string[]): Token[] | null {
  const tokens: Token[] = [];
  const things = new Set<string>();
  const acts = (word: string | undefined) => {
    const token = WORDS.get(word ?? "");
    return token?.is === "do" && token.operation !== "compare";
  };
  for (const [index, word] of words.entries()) {
    const [before, after] = [words[index - 1], words[index + 1]];
    const known = WORDS.get(word.startsWith("_") ? "_" : word);
    if (/^\d+$/.test(word)) tokens.push({ is: "number", n: Number(word) });
    else if (SHARE.has(word)) {
      // भाग is "part" as well as "divide". It divides when it is given (भाग दो) or is all there is between two numbers.
      const alone = isNumber(before) && isNumber(after) && !words.some((other) => WORDS.get(other)?.is === "do");
      if ((after && GIVES.has(after)) || alone) tokens.push({ is: "do", operation: "divide" });
    } else if ((word === "दो" || word === "do") && before && ASKS.has(before)) continue;
    else if ((word === "one" || word === "a") && before === "which") continue;
    else if (word === ":" && isNumber(before) && isNumber(after)) tokens.push({ is: "do", operation: "divide" });
    else if (word === "x" && before === "=") tokens.push({ is: "blank" });
    else if (word === "-" && index === 0) return null;
    else if (!known) return null;
    else if (known.is === "blank" && word === "?" && after !== "/" && before !== "/" && after !== "=" && !acts(after) && !acts(before)) continue;
    else if (known.is === "thing") things.add(known.name);
    else if (known.is !== "filler") tokens.push(known);
  }
  return things.size > 1 ? null : tokens;
}

/** Every number in a piece of text, however it is written. A word like "half" holds a 1 and a 2. */
export function numbersIn(input: string): Set<string> {
  const numbers = split(input).flatMap((word): (string | number)[] => {
    const token = WORDS.get(word);
    if (/^\d/.test(word)) return word.split(/\D/);
    if (token?.is === "number") return [token.n];
    if (word === "do") return [2];
    if (token?.is === "part") return [1, token.d];
    if (token?.is === "named") return [token.value.n, token.value.d, Math.floor(token.value.n / token.value.d), 1];
    return token?.is === "quarters" ? [1, 2, 3, 4] : [];
  });
  return new Set(numbers.map(String));
}

/* --------------------------------------------------------- the question */

type Amount = Readonly<{ is: "amount"; value: Fraction; written: boolean; mixed: boolean }>;
type Piece = Amount | Exclude<Token, { is: "number" | "part" | "named" | "quarters" | "thing" }> | Readonly<{ is: "blank-over"; d: number }>;

/**
 * Joins words into amounts. "By" can say a fraction (3 by 4) or an operation
 * (divide 3 by 4), and "and" can join a mixed number (2 and 1/3) or two amounts,
 * so the caller tries each way.
 */
function gather(tokens: readonly Token[], byIsOver: boolean, andJoins: boolean): Piece[] {
  const pieces: Piece[] = [];
  const isOver = (token: Token | undefined) => token?.is === "/" || token?.is === "over" || (byIsOver && token?.is === "by");
  const partAt = (at: number): Readonly<{ value: Fraction; next: number }> | null => {
    const [first, second, third] = [tokens[at], tokens[at + 1], tokens[at + 2]];
    if (first?.is === "part") return { value: fraction(1, first.d), next: at + 1 };
    if (first?.is !== "number") return null;
    if (second?.is === "part") return { value: fraction(first.n, second.d), next: at + 2 };
    return isOver(second) && third?.is === "number" ? { value: { n: first.n, d: third.n }, next: at + 3 } : null;
  };
  const put = (value: Fraction, written: boolean, mixed = false) => pieces.push({ is: "amount", value, written, mixed });

  for (let at = 0; at < tokens.length;) {
    const token = tokens[at];
    const part = partAt(at);
    if (part) {
      put(part.value, true);
      at = part.next;
    } else if (token.is === "number") {
      const joined = tokens[at + 1]?.is === "plus-a-part" || (andJoins && tokens[at + 1]?.is === "and");
      const extra = partAt(joined ? at + 2 : at + 1);
      if (extra && extra.value.n < extra.value.d) {
        put(fraction(token.n * extra.value.d + extra.value.n, extra.value.d), true, true);
        at = extra.next;
      } else {
        put(fraction(token.n), false);
        at += 1;
      }
    } else if (token.is === "named") {
      put(token.value, true, token.value.n > token.value.d);
      at += 1;
    } else if (token.is === "quarters") {
      const next = tokens[at + 1];
      const whole = next?.is === "number" ? next.n : 1;
      const value = fraction(4 * whole + token.more, 4);
      put(token.more === 2 ? fraction(2 * whole + 1, 2) : value, true, value.n > 4);
      at += next?.is === "number" ? 2 : 1;
    } else if (token.is === "blank" || token.is === "/") {
      const over = token.is === "/" ? tokens[at + 1] : tokens[at + 2];
      const whole = token.is === "/" || tokens[at + 1]?.is === "/";
      pieces.push(whole && over?.is === "number" ? { is: "blank-over", d: over.n } : { is: "blank" });
      at += whole && over?.is === "number" ? (token.is === "/" ? 2 : 3) : 1;
    } else {
      pieces.push(token as Piece);
      at += 1;
    }
  }
  return pieces;
}

const problemOf = (problem: Problem): Reading => ({ problem });
const trouble = (reason: Trouble): Reading => ({ problem: null, trouble: reason });

/** What may stand between the two amounts for each operation, besides its own word. */
const JOINTS: Record<Operation, readonly Piece["is"][]> = {
  add: ["and", "in", "se", "ko"],
  subtract: ["and", "from", "in", "se", "ko"],
  multiply: ["and", "by", "se", "ko"],
  divide: ["by", "in", "ko", "se", "people"],
  compare: ["and"],
};

function make(pieces: readonly Piece[]): Reading {
  const places = pieces.flatMap((piece, index) => (piece.is === "amount" ? [index] : []));
  const amounts = places.map((place) => pieces[place] as Amount);
  const blank = pieces.find((piece) => piece.is === "blank-over");
  const actions = pieces.filter((piece) => piece.is === "do");
  const operations = [...new Set(actions.map(({ operation }) => operation))];
  const simplify = pieces.some((piece) => piece.is === "simplify");

  if (amounts.length === 0) return trouble("words");
  if (amounts.some(({ value }) => value.d === 0)) return trouble("zero");
  if (amounts.some(({ value }) => value.d > 100 || value.n / value.d > 100) || (blank && blank.d > 100)) return trouble("too-big");
  if (amounts.length > 2) return trouble("too-many");
  if (operations.length > 1 || pieces.some(({ is }) => is === "blank" || is === "over" || is === "plus-a-part")) return trouble("words");
  const [operation] = operations;

  if (amounts.length === 1) {
    const [{ value: a, written, mixed }] = amounts;
    if (operation || pieces.some(({ is }) => is === "and" || is === "by" || is === "from")) return trouble("words");
    if (!written) return trouble("no-fraction");
    if (a.n === 0) return trouble("not-yet");
    if (!blank) return problemOf(simplify ? { kind: "rename", a } : { kind: "name", a });
    if (blank.d === 0) return trouble("zero");
    const fits = Number.isInteger((a.n * blank.d) / a.d) && (blank.d % a.d === 0 || a.d % blank.d === 0);
    // Writing a mixed number as one fraction to ask this would give the answer away.
    return fits && !mixed && pieces.some(({ is }) => is === "=") ? problemOf({ kind: "rename", a, d: blank.d }) : trouble("words");
  }

  const [first, second] = amounts;
  const between = pieces.slice(places[0] + 1, places[1]);
  const after = pieces.slice(places[1] + 1).map(({ is }) => is);
  const has = (is: Piece["is"]) => between.some((piece) => piece.is === is);
  if (simplify || has("=")) return trouble("words");

  if (!operation) {
    if (!(between.length === 1 && has("of"))) return trouble("words");
    if (first.value.n === 0 || second.value.n === 0) return trouble("not-yet");
    if (!first.written && !second.written) return trouble("no-fraction");
    // English says "3/4 of 20"; Hindi says "20 का 3/4".
    const [part, things] = first.written ? [first, second] : [second, first];
    if (!things.written && part.value.n <= part.value.d && (things.value.n * part.value.n) % part.value.d === 0) return problemOf({ kind: "of", a: part.value, n: things.value.n });
    return problemOf({ kind: "multiply", a: first.value, b: second.value });
  }

  // "1/2 less 1/4" may be a subtraction; "which is less, 1/2 or 1/4" is not.
  if (operation === "compare" && between.some((piece) => piece.is === "do" && piece.less !== undefined) && !between.some((piece) => piece.is === "do" && piece.less === undefined)) return trouble("words");
  const sharing = actions.some(({ share }) => share);
  if (sharing && has("people") === after.includes("people")) return trouble("words");
  const joints = between.filter(({ is }) => is !== "do" && is !== "of");
  if (!joints.every(({ is }) => JOINTS[operation].includes(is))) return trouble("words");
  // A word before or after the amounts needs something to join them: "add 1/2 and 1/3".
  if (!sharing && joints.length === 0 && !between.some(({ is }) => is === "do")) return trouble("words");

  // "Subtract 1/4 from 3/4", "1/4 को 3/4 में से घटाओ" and "1/8 से 3/4 को भाग दो" name the second amount first.
  const turned = sharing ? has("people")
    : operation === "subtract" ? has("from") || (has("ko") && after.includes("se")) || (actions.some(({ either }) => either) && compare(first.value, second.value) < 0)
      : operation === "divide" && has("se") && after.includes("ko");
  const [one, two] = turned ? [second, first] : [first, second];
  const [a, b] = [one.value, two.value];
  if (operation === "divide" && b.n === 0) return trouble("zero");
  if (a.n === 0 || b.n === 0) return trouble("not-yet");
  if (operation !== "divide" && !one.written && !two.written) return trouble("no-fraction");
  if (operation === "subtract" && compare(a, b) < 0) return trouble("below-zero");
  if (operation !== "compare") return problemOf({ kind: operation, a, b });
  const less = actions.some((action) => action.less);
  return problemOf(less ? { kind: "compare", a, b, less } : { kind: "compare", a, b });
}

export function readQuestion(input: string): Reading {
  const words = split(input);
  if (words.length === 0) return trouble("empty");
  if (words.some((word) => /\d[.,]\d/.test(word))) return trouble("not-yet");
  const tokens = understand(words);
  if (!tokens) return trouble("words");
  const tries = [[false, false], [true, false], [false, true], [true, true]].map(([by, and]) => make(gather(tokens, by, and)));
  const readings = tries.flatMap(({ problem }) => problem ?? []);
  if (readings.some((other) => !sameProblem(other, readings[0]))) return trouble("words");
  return tries.find(({ problem }) => problem) ?? tries.find((reading) => reading.trouble !== "words" && reading.trouble !== "too-many") ?? tries.at(-1)!;
}
