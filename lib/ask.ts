import { compare, fraction, type Fraction } from "./fraction.ts";
import { sameProblem, type Problem } from "./problem.ts";
import { t, type Text } from "./text.ts";

/**
 * Turns what a child types into a problem Bodh can teach: Hindi, English or a
 * mix, in digits, symbols or everyday words. A wrong reading would teach the
 * wrong thing, so it never guesses: it must know every word, the sentence must
 * have a shape from the list below, and there must be only one way to read it.
 * Otherwise it says what to type instead.
 */
export type Reading =
  | Readonly<{ problem: Problem; trouble?: undefined }>
  | Readonly<{ problem: null; trouble: Trouble }>;

export type Trouble = "empty" | "words" | "no-fraction" | "too-many" | "zero" | "not-yet" | "below-zero" | "too-big";

export const TROUBLE: Record<Trouble, Text> = {
  "empty": t("अपना सवाल यहाँ लिखो, जैसे 5/6 + 1/4", "Type your question here, like 5/6 + 1/4"),
  "words": t("सिर्फ़ संख्याएँ और निशान लिखो, जैसे 3/4 ÷ 1/8", "Write just the numbers and the sign, like 3/4 ÷ 1/8"),
  "no-fraction": t("Bodh अभी सिर्फ़ भिन्न (fractions) सिखाता है, जैसे 1/2 + 1/3", "Bodh teaches only fractions for now, like 1/2 + 1/3"),
  "too-many": t("एक बार में दो संख्याएँ लिखो, जैसे 1/2 + 1/3", "Write two numbers at a time, like 1/2 + 1/3"),
  "zero": t("शून्य (0) से भाग नहीं होता। सवाल एक बार फिर देखो।", "Nothing can be divided by zero. Check the question once more."),
  "not-yet": t("दशमलव (0.5) और 0 वाले सवाल Bodh अभी नहीं पढ़ता। भिन्न में लिखो, जैसे 1/2", "Bodh cannot read decimals (0.5) or 0 yet. Write a fraction, like 1/2"),
  "below-zero": t("यहाँ बड़ी मात्रा, छोटी में से निकल रही है। संख्याओं का क्रम देखो।", "This takes a bigger amount from a smaller one. Check the order."),
  "too-big": t("छोटी संख्याओं से कोशिश करो: 100 तक।", "Try smaller numbers, up to 100."),
};

/* ------------------------------------------------------------ the words */

/** What a word does in a sentence. An amount is A, and a blank over a number, such as ?/8, is B. */
type Role =
  | "plus" | "minus" | "times" | "÷" | "add" | "total" | "take" | "gap" | "multiply" | "divide" | "share" | "compare" | "or" | "more" | "less" | "simplest"
  | "of" | "and" | "from" | "to" | "in" | "into" | "among" | "by" | "with" | "se" | "ko" | "than" | "is" | "=" | "equal"
  | "remove" | "mixed" | "which" | "much" | "each" | "answer" | "noun" | "people" | "parts" | "make" | "write" | "fits" | "turns" | "blank" | "/" | "over" | "whole-and";
type Token =
  | Readonly<{ is: "number"; n: number }>
  /** half, third, चौथाई: one part when a whole is cut into d */
  | Readonly<{ is: "part"; d: number }>
  /** पौन, डेढ़, ढाई: amounts with a name of their own */
  | Readonly<{ is: "named"; value: Fraction }>
  /** सवा, पौने, साढ़े: quarters added to the whole number that follows, or to 1 */
  | Readonly<{ is: "quarters"; more: number }>
  /** kg, cup, roti: what the amounts are amounts of */
  | Readonly<{ is: "thing"; name: string; unit?: boolean }>
  | Readonly<{ is: "filler" | Role }>;

const plain = (word: string) => word.toLowerCase().normalize("NFD").replace(/\u093c/g, "").replace(/\u0901/g, "\u0902").normalize("NFC");

const WORDS = new Map<string, Token>();
/** Each word may do only one job. Two jobs would mean that one of them is quietly lost. */
const know = (token: Token, words: string) => {
  for (const word of new Set(words.split(" ").map(plain))) {
    if (WORDS.has(word)) throw new Error(`"${word}" is listed twice`);
    WORDS.set(word, token);
  }
};

([
  "one ek एक", "two दो", "three teen tin तीन", "four char chaar चार", "five paanch panch पाँच", "six chhah chhe chhay छह छः छ", "seven saat सात", "eight aath आठ",
  "nine nau नौ", "ten das दस", "eleven gyarah ग्यारह", "twelve barah बारह", "thirteen terah तेरह", "fourteen chaudah चौदह", "fifteen pandrah पंद्रह पन्द्रह",
  "sixteen solah सोलह", "seventeen satrah सत्रह", "eighteen atharah अठारह", "nineteen unnis उन्नीस", "twenty bees बीस",
]).forEach((words, index) => know({ is: "number", n: index + 1 }, words));

know({ is: "part", d: 2 }, "half halves aadha adha aadhe adhe aadhi adhi आधा आधे आधी");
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

know({ is: "plus" }, "+ plus जमा");
know({ is: "minus" }, "- minus");
know({ is: "times" }, "* × x times");
know({ is: "÷" }, "÷");
know({ is: "add" }, "add adding added addition sum jod jodo jodna jodkar जोड़ जोड़ो जोड़ना जोड़ने जोड़कर जोड़िए जोड़ें जोड़ा योग योगफल मिलाकर मिलाओ milakar milao");
know({ is: "total" }, "total altogether together कुल kul");
know({ is: "take" }, "subtract subtracted subtracting subtraction ghata ghatao ghatana घटा घटाओ घटाना घटाने घटाइए घटाएँ घटाकर घटाया");
know({ is: "remove" }, "take taking");
know({ is: "gap" }, "difference antar अंतर");
know({ is: "multiply" }, "multiply multiplied multiplying product guna gunaa गुणा गुना गुणनफल");
know({ is: "divide" }, "divide divided dividing divides division quotient bhaagfal भागफल विभाजित");
know({ is: "share" }, "share shared shares sharing baanto banto bato baat baant bat बाँट बाँटो बाँटा बाँटी बाँटे बाँटना बाँटनी बाँटने बाँटें बाँटिए बाँटकर");
know({ is: "compare" }, "compare tulna तुलना");
know({ is: "or" }, "< > vs versus or ya या");
know({ is: "more" }, "more bigger greater larger most biggest greatest largest bada badi bade zyada jyada बड़ा बड़ी बड़े ज़्यादा अधिक");
know({ is: "less" }, "less smaller lesser least smallest chhota chota chhoti choti chhote chote kam छोटा छोटी छोटे कम");
know({ is: "mixed" }, "mixed mishra mishrit मिश्र मिश्रित");
know({ is: "simplest" }, "simplify simplified simplest lowest reduce saral सरल सरलतम");

know({ is: "of" }, "of का के की ka ke ki");
know({ is: "and" }, "and & , ; aur और तथा व");
know({ is: "from" }, "from");
know({ is: "to" }, "to as");
know({ is: "in" }, "in mein mai me में");
know({ is: "into" }, "into");
know({ is: "among" }, "among amongst between");
know({ is: "by" }, "by");
know({ is: "with" }, "with");
know({ is: "se" }, "se से");
know({ is: "ko" }, "ko को");
know({ is: "than" }, "than");
know({ is: "is" }, "is are does hai hain hoga honge hota hoti hote है हैं होगा होंगे होता होती होते हुआ हुए बचेगा बचेगी बचेंगे bachega");
know({ is: "=" }, "= equals");
know({ is: "equal" }, "equal बराबर barabar");
know({ is: "which" }, "what whats which kya kaun kaunsa kaunsi konsa क्या कौन कौनसा कौनसी");
know({ is: "much" }, "how much many kitna kitne kitni कितना कितने कितनी");
know({ is: "each" }, "each get gets हरेक प्रत्येक मिलेगा मिलेगी मिलेंगे milega milegi");
know({ is: "answer" }, "answer value uttar jawab उत्तर जवाब मान");
know({ is: "noun" }, "number numbers fraction fractions भिन्न भिन्नों संख्या संख्याओं संख्याएँ bhinn");
know({ is: "people" }, "people person persons child children kid kids friend friends girls boys logon logo log bachchon bachcho bachche bachho bachhon bachhe doston dosto dost लोग लोगों बच्चा बच्चे बच्चों दोस्त दोस्तों");
know({ is: "parts" }, "part parts piece pieces hissa hisse hisson tukde हिस्सा हिस्से हिस्सों टुकड़े टुकड़ों");
know({ is: "make" }, "karo karna kar karke karen kijiye cut kaato करो करना कर करके करें कीजिए काटो काटना बनाओ");
know({ is: "write" }, "write convert change express likho likhiye likhen badlo लिखो लिखिए लिखें लिखना बदलो बदलिए बदलें");
know({ is: "fits" }, "fit fits go goes aata aate aati aayega aayenge आता आते आती आएगा आएगी आएँगे");
know({ is: "turns" }, "baar बार");
know({ is: "over" }, "बटा बटे bate batta over upon");
know({ is: "whole-and" }, "सही sahi");
know({ is: "/" }, "/");
know({ is: "blank" }, "? _ □");
for (const units of [
  "kg kilo kilos kilogram kilograms किलो किग्रा", "km kilometre kilometres kilometer kilometers किलोमीटर किमी", "m metre metres meter meters मीटर", "cm सेमी",
  "l litre litres liter liters लीटर", "cup cups कप", "glass glasses गिलास", "hour hours ghante ghanta घंटा घंटे", "rupee rupees rs ₹ रुपये रुपए रुपयों",
]) know({ is: "thing", name: units.split(" ")[0], unit: true }, units);
for (const things of [
  "cake cakes केक", "pizza pizzas पिज़्ज़ा", "bar bars पट्टी पट्टियाँ पट्टियों", "chocolate chocolates चॉकलेट", "roti rotis chapati chapatis रोटी रोटियाँ रोटियों",
  "laddoo laddoos laddu laddus ladoo ladoos लड्डू लड्डुओं", "apple apples सेब सेबों", "mango mangoes आम आमों", "marble marbles कंचे कंचों", "sweets sweet mithai मिठाई मिठाइयाँ",
  "milk doodh दूध", "water paani pani पानी", "sugar chini चीनी", "rice chawal चावल", "flour आटा", "ribbon रिबन", "cloth kapda कपड़ा",
]) know({ is: "thing", name: things.split(" ")[0] }, things);
know({ is: "filler" }, "the find solve calculate evaluate please i you we can my its it this there question tell show equally exactly form terms term both away up whole wholes ! . : ( ) \" ' [ ] { } | "
  + "sa si batao bataiye dijiye den nikalo hal iska inka sabse zara par ne "
  + "सा सी बताओ बताइए बता हल दीजिए दें दे देना निकालो निकाल ज्ञात सवाल दोनों इसे इनका इनको रूप सबसे ज़रा पर ने पूरा पूरे");

/** भाग is "part" as well as "divide". It divides when it is given (भाग दो) or stands alone between two numbers. */
const SHARE = new Set(["भाग", "bhag", "bhaag"].map(plain));
const GIVES = new Set(["दो", "do", "दे", "de", "देना", "दें", "दीजिए", "dijiye", "करो", "karo", "कर", "kar", "करना", "करें", "कीजिए", "kijiye"].map(plain));
/** After one of these, दो can mean "give" (जोड़ दो) and not the number 2. */
const ASKS = new Set(["भाग", "bhag", "bhaag", "जोड़", "jod", "घटा", "ghata", "कर", "kar", "करके", "karke", "बता", "निकाल", "nikal", "बाँट", "bant", "baant", "baat", "bat"].map(plain));

const VULGAR: Record<string, string> = { "½": "1/2", "⅓": "1/3", "⅔": "2/3", "¼": "1/4", "¾": "3/4", "⅕": "1/5", "⅖": "2/5", "⅗": "3/5", "⅘": "4/5", "⅙": "1/6", "⅚": "5/6", "⅛": "1/8", "⅜": "3/8", "⅝": "5/8", "⅞": "7/8", "⅐": "1/7", "⅑": "1/9", "⅒": "1/10" };

const split = (input: string) => plain(input)
  .replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x0966))
  // The number of an exercise: (1), 2), 3. , Q4: or (क).
  .replace(/^\s*(?:(?:q|que|ques|question|प्रश्न|सवाल)\s*\.?\s*(?:no\.?\s*)?\d+\s*[.):-]?\s+|\(\s*(?:\d+|[a-h]|[ivx]+|[क-ङ])\s*\)\s*|(?:\d+|[a-h]|[ivx]+|[क-ङ])(?:\s*\.?\s*\)\s*|\s*\.\s+))(?=[\p{L}\d½-⅞?])/u, "")
  .replace(/[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞⅐⅑⅒]/g, (sign) => ` ${VULGAR[sign]} `)
  .replace(/\ufe0f/g, "").replace(/➕/g, "+").replace(/➖/g, "-").replace(/➗/g, "÷")
  .replace(/[⁄∕]/g, "/").replace(/[–—−]/g, "-").replace(/[✕✖·]/g, "×").replace(/(\d\/\d+)\s+\/\s+(?=\d)/g, "$1 ÷ ").replace(/।/g, ".").replace(/…/g, "?")
  // "one-half" is two words, not a subtraction, and 3/4th is 3/4.
  .replace(/(\p{L}\p{M}*)-(?=\p{L})/gu, "$1 ")
  .replace(/(\d\s*\/\s*\d+)\s*(?:ths?|rds?|nds?|st|s)(?!\p{L})/gu, "$1 ")
  // A comma beside a fraction is a comma, not a decimal point.
  .replace(/(\/\s*\d+)\s*,/g, "$1 , ").replace(/,(?=\s*\d+\s*\/)/g, " , ")
  .replace(/\bwork out\b|\btell me\b|\btake away\b/g, (words) => (words === "take away" ? "subtract" : " "))
  .match(/\d+(?:[.,]\d+)?|[\p{L}\p{M}]+|_+|[^\s]/gu) ?? [];

const wholeOf = (word: string | undefined) => {
  if (word === undefined) return null;
  const token = WORDS.get(word);
  return /^\d+$/.test(word) ? Number(word) : token?.is === "number" ? token.n : null;
};
const roleOf = (word: string | undefined) => WORDS.get(word ?? "")?.is;
const isNumber = (word: string | undefined) => wholeOf(word) !== null || ["part", "named", "quarters"].includes(roleOf(word) ?? "");

/**
 * The number 2 or a small helping word? दो and "do" are both. True means 2,
 * false means it can be left out, and null means nobody could tell.
 */
function isTwo(words: readonly string[], index: number): boolean | null {
  const [word, before, after] = [words[index], words[index - 1], words[index + 1]];
  const [left, right] = [roleOf(before), roleOf(after)];
  const isOver = (role: string | undefined, other: string | undefined) => ["over", "/", "whole-and"].includes(role ?? "") || other === "bata";
  if (isOver(right, after) || left === "quarters") return true;
  if (before === "bata") return wholeOf(words[index - 2]) !== null && !/\d/.test(words[index - 2]);
  if (isOver(left, before)) return true;
  if (left === "answer" || (!after && ["in", "se", "ko"].includes(left ?? ""))) return false;
  if (before && ASKS.has(before)) {
    if (right !== "part" || WORDS.get(after) === WORDS.get("half")) return false;
    return isNumber(words[index - 2]) ? true : null;
  }
  const beside = ["plus", "minus", "times", "÷", "multiply", "of", "in", "se", "ko", "part", "people", "thing"];
  if (word !== "do" || beside.includes(right ?? "")) return true;
  if (!before || ["which", "much", "filler", "make", "is"].includes(left ?? "") || ["i", "we", "you", "the", "this"].includes(after)) return false;
  return beside.includes(left ?? "") ? true : null;
}

/** A word and what it does. `apart` when something was left out before it, so "2 kg 1/2" is not 2 1/2. */
type Read = Token & Readonly<{ apart?: boolean }>;

/** What every word does, or null when one of them is not known or the amounts are of different things. */
function understand(words: readonly string[]): Read[] | null {
  const tokens: Read[] = [];
  const units = new Set<string>();
  const things = new Set<string>();
  let apart = false;
  const add = (token: Token) => { tokens.push(apart ? { ...token, apart } : token); apart = false; };
  for (const [index, word] of words.entries()) {
    const [before, after] = [words[index - 1], words[index + 1]];
    const last = tokens.at(-1)?.is;
    const known = WORDS.get(word.startsWith("_") ? "_" : word);
    if (/^\d+$/.test(word)) add({ is: "number", n: Number(word) });
    else if (word === "a" || word === "an") continue;
    else if (word === "दो" || word === "do") {
      const two = isTwo(words, index);
      if (two === null) return null;
      if (two) add({ is: "number", n: 2 });
      else apart = true;
    } else if (word === "bata") {
      // "ek bata do" is 1/2, but "1/2 + 1/3 bata do" says "tell me".
      const [top, bottom] = [before, after].map((side) => (side === "do" ? 2 : wholeOf(side)));
      if (top !== null && bottom !== null && /\d/.test(before) === /\d/.test(after) && !["/", "over"].includes(roleOf(words[index - 2]) ?? "")) add({ is: "over" });
      else apart = true;
    } else if (SHARE.has(word)) {
      const alone = isNumber(before) && isNumber(after) && !words.some((other) => ["plus", "minus", "times", "÷", "add", "take", "multiply", "divide", "share"].includes(roleOf(other) ?? ""));
      const given = after !== undefined && GIVES.has(after);
      // "1/2 के 3 भाग करो" makes 3 parts, and "1/2 का भाग 6 में दो" divides.
      const [count, link] = last === "equal" ? [tokens.at(-2), tokens.at(-3)] : [tokens.at(-1), tokens.at(-2)];
      const makes = count?.is === "number" && link?.is === "of" && roleOf(after) === "make";
      const givenLater = last === "of" && isNumber(after) && GIVES.has(words.at(-1)!);
      add({ is: (given && !makes) || alone || givenLater ? "divide" : "parts" });
    } else if (word === ":" && /^\d/.test(before ?? "") && /^\d/.test(after ?? "")) add({ is: "÷" });
    else if (word === "x" && before === "=") add({ is: "blank" });
    else if (word === "-" && index === 0) return null;
    else if (!known) return null;
    else if (word === "one" && ["which", "more", "less"].includes(last ?? "") && (after === "," || !["by", "over", "/", "part", "and"].includes(roleOf(after) ?? ""))) apart = true;
    else if (known.is === "blank" && word === "?" && after !== "/" && before !== "/" && after !== "=" && !["plus", "minus", "times", "÷"].includes(roleOf(before) ?? "") && !["plus", "minus", "times", "÷"].includes(roleOf(after) ?? "")) apart = true;
    else if (known.is === "thing") {
      // "1/2 kg rice" is one thing; "3 cups + 2 rotis" is two.
      if (known.unit) units.add(known.name);
      else if (things.size === 0 && units.size > 0 && !(roleOf(before) === "thing" || (last === "of" && roleOf(words[index - 2]) === "thing"))) return null;
      else things.add(known.name);
      // "1/2 of cake": the cake is one whole, so nothing is left to take a part of.
      if (last === "of" && !isNumber(after)) tokens.pop();
      apart = true;
    } else if (known.is === "of" && roleOf(before) === "thing" && !["number", "part", "named", "over"].includes(last ?? "")) apart = true;
    else if (known.is === "filler") apart = true;
    else if (known.is !== last || known.is === "number" || known.is === "part") add(known);
  }
  return things.size > 1 || units.size > 1 ? null : tokens;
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

/* --------------------------------------------------------- the amounts */

type Amount = Readonly<{ is: "A"; value: Fraction; written: boolean; mixed: boolean }>;
type Piece = Amount | Readonly<{ is: "B"; d: number }> | Readonly<{ is: Role }>;

/**
 * Joins words into amounts. "By" can say a fraction (3 by 4) or an operation
 * (divide 3 by 4), and "and" can join a mixed number (2 and 1/3) or two amounts,
 * so the caller tries each way.
 */
function gather(tokens: readonly Read[], byIsOver: "never" | "always" | "last", andJoins: boolean): Piece[] {
  const pieces: Piece[] = [];
  const lastBy = tokens.map(({ is }) => is).lastIndexOf("by");
  const isOver = (at: number) => {
    const [token, below] = [tokens[at], tokens[at + 1]];
    if (token?.is === "/" || token?.is === "over") return true;
    // Nobody says "6 by 1" for 6.
    return token?.is === "by" && below?.is === "number" && below.n !== 1 && (byIsOver === "always" || (byIsOver === "last" && at === lastBy));
  };
  const partAt = (at: number): Readonly<{ value: Fraction; next: number }> | null => {
    const [first, second, third] = [tokens[at], tokens[at + 1], tokens[at + 2]];
    if (first?.is === "part") return { value: fraction(1, first.d), next: at + 1 };
    if (first?.is !== "number") return null;
    if (second?.is === "part" && !second.apart) return { value: fraction(first.n, second.d), next: at + 2 };
    return isOver(at + 1) && third?.is === "number" ? { value: { n: first.n, d: third.n }, next: at + 3 } : null;
  };
  const put = (value: Fraction, written: boolean, mixed = false) => pieces.push({ is: "A", value, written, mixed });

  for (let at = 0; at < tokens.length;) {
    const token = tokens[at];
    const part = partAt(at);
    if (part) {
      put(part.value, true);
      at = part.next;
    } else if (token.is === "number") {
      const joined = tokens[at + 1]?.is === "whole-and" || (andJoins && tokens[at + 1]?.is === "and");
      const from = joined ? at + 2 : at + 1;
      const extra = tokens[from]?.apart ? null : partAt(from);
      if (extra && extra.value.n < extra.value.d) {
        put(fraction(token.n * extra.value.d + extra.value.n, extra.value.d), true, true);
        at = extra.next;
      } else if (tokens[at + 1]?.is === "noun" && !tokens[at + 1].apart) {
        // "the two fractions 1/2 and 1/3" counts the fractions.
        at += 2;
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
      const value = token.more === 2 ? fraction(2 * whole + 1, 2) : fraction(4 * whole + token.more, 4);
      put(value, true, value.n > value.d);
      at += next?.is === "number" ? 2 : 1;
    } else if (token.is === "blank" || token.is === "/") {
      // "?/8", or "/8" alone
      const bar = token.is === "/" ? at : at + 1;
      const below = tokens[bar + 1];
      const whole = tokens[bar]?.is === "/" && below?.is === "number";
      pieces.push(whole ? { is: "B", d: below.n } : { is: "blank" });
      at = whole ? bar + 2 : at + 1;
    } else {
      pieces.push({ is: token.is } as Piece);
      at += 1;
    }
  }
  return pieces;
}

/** Leaves out the words that add nothing where they stand. The same word elsewhere may change the question, and then it stays. */
function tidy(pieces: readonly Piece[]): Piece[] {
  const roles = new Set(pieces.map(({ is }) => is));
  const shares = roles.has("divide") || roles.has("share") || roles.has("÷");
  const kept: Piece[] = [];
  // Backwards, so that each word can look at what follows it.
  for (const [index, piece] of [...pieces.entries()].reverse()) {
    const [before, next] = [pieces[index - 1], kept[0]];
    const afterFraction = before?.is === "A" && before.written;
    if (piece.is === "equal" && shares && next?.is !== "parts") continue;
    else if (piece.is === "people" && !shares) continue;
    else if (piece.is === "noun" && (next?.is === "A" || afterFraction || ["more", "less", "mixed"].includes(before?.is ?? "") || (before?.is === "which" && next && ["more", "less", "is"].includes(next.is)))) continue;
    else if (piece.is === "parts" && afterFraction && next?.is !== "make") continue;
    else if (piece.is === "make" && before?.is !== "parts" && !(index === 0 && roles.has("parts"))) continue;
    else if (piece.is === "write" && (roles.has("simplest") || roles.has("add") || roles.has("take") || roles.has("multiply"))) continue;
    else if (piece.is !== "A" && piece.is === next?.is) continue;
    else kept.unshift(piece);
  }
  return kept;
}

/* --------------------------------------------------------- the shapes */

/** Which amount comes first in the problem: the first one said, the second one, or the bigger one. */
type Order = "as said" | "turned" | "bigger first";
type Kind = "add" | "subtract" | "multiply" | "divide" | "compare" | "of" | "rename" | "name" | "wholes" | "parts";

/**
 * Every sentence Bodh can read. | is "or", and ? means "may be left out". What
 * is not here is refused: a sentence that is nearly right is a different sentence.
 */
const SHAPES: readonly (readonly [Kind, Order, readonly string[]])[] = [
  ["add", "as said", [
    "A plus A total?", "total A plus A", "A plus A of|ko? add", "add A plus A", // 1/2 + 1/3
    "A is? add to|with? A", "add of? A and|to|with A total?", // add 1/2 and 1/3, the sum of 1/2 and 1/3
    "A and A of|ko? add", "A in A ko? add", "A ko A in add", "A in add A", // 1/2 और 1/3 का योग, 1/2 में 1/3 जोड़ो
    "total of A and A", "A and A of? total",
  ]],
  ["subtract", "as said", [
    "A minus A", "take A minus A", "A take A", "from A take A", // 3/4 घटा 1/4
    "A in? se A ko? take|minus", "A in? se take A", "A in se A less", // 3/4 में से 1/4 घटाओ
  ]],
  ["subtract", "turned", [
    "take|remove|minus A from A", "A is? take from A", // subtract 1/4 from 3/4
    "A ko A in? se take", "A take A in? se", // 1/4 को 3/4 में से घटाओ
  ]],
  ["subtract", "bigger first", [
    "gap among|of|in A and A", "A and|se A of|in much? gap", "A and A gap", // the difference between 1/2 and 1/3
    "A and? A se much more|less", "A se A much more|less", "much more|less is A than A", "A is much more|less than A", // 3/4, 1/2 से कितना ज़्यादा है?
  ]],
  ["multiply", "as said", [
    "A times A", "A A times", "multiply of? A times A", "A into A", // in India, "2 into 3" is 2 × 3
    "A is? multiply by|with|to? A", "multiply A by|with|and|to A", "multiply of A and A", // multiply 1/2 by 3, the product of 1/2 and 3
    "A and A of|ko? multiply", "A ko|in|of A se? multiply", "A in A of multiply", "A se A ko? multiply", // 1/2 को 3 से गुणा करो
  ]],
  ["divide", "as said", [
    "A people? ÷ A people?", "divide A ÷ A", "A divide A", "divide of A and A", // 3 भाग 4
    "A people? is? divide by A people?", "divide A people? by A people?", // divide 3 by 4
    "A people? ko|in A se divide", "A in A of divide", "A of A se divide", "A of divide A se", // 3/4 को 1/8 से भाग दो
    "divide|share A among|in|to|with? A people", "A is? divide|share among|in|by|to A people", "share A among A", // share 3 rotis among 4 children
    "A ko|and? A people in ko? divide|share", "A ko A in share", // 3 रोटी 4 बच्चों में बाँटो
    "divide|make A into|in A equal? parts", "A is? divide into|in A equal? parts", "A ko A equal? parts in divide|share|make", // divide 1/2 into 3 parts
    "A of A equal? parts make", "A of A equal parts", // 1/2 के 3 हिस्से करो
    "A in A much turns? fits", "A in much A fits?", // 2 में 1/4 कितनी बार आता है?
  ]],
  ["divide", "turned", [
    "A se A ko|in divide", "A of divide A in", "A of A in divide", // 1/8 से 3/4 को भाग दो
    "A people divide|share A", "A people in|ko? A ko? divide|share", // 4 friends share 3 rotis
    "much times? is? A fits|is? in|into A", // how many times does 1/8 fit in 3/4?
  ]],
  ["compare", "as said", [
    "A or A", "compare A and|with|to|or A", "A and|or A of|ko|in? compare", // compare 1/2 and 1/3
    "is A =|equal to? A", "A and A equal", "which? A and A equal is? which?", // are 1/2 and 2/4 equal?
    "A or A in? se? which? is? more|less", "A and A in se? which? is? more|less", "A and A which is? more|less", "A and|or A in? se? more|less is? which", // 1/2 और 1/3 में कौन बड़ा है?
    "which? of? is? more|less is? among|of|in|and? A and|or A", "which of A and|or A is more|less", "which is A or A", // which is more, 1/2 or 1/3?
    "A is? more|less is? or A", "A more|less is? of A", "A more|less is? A se", // 1/2 बड़ा है या 1/3?
    "is A more|less than A", "A is more|less than A", "A and? A se more|less", // is 1/2 bigger than 1/3?
  ]],
  ["of", "as said", ["A of total? A", "A total? of A", "total A of A", "remove A of A", "A A of"]], // 3/4 of 20, 20 का 3/4
  ["rename", "as said", [
    "simplest to? simplest? A", "simplest A in|to simplest", "simplest of A", "A ko|of|in|is|to? simplest in?", // 6/8 को सरल करो
    "A is? =|equal to? B", "B is? =|equal to? A", // 3/4 = ?/8
  ]],
  ["name", "as said", ["A"]],
  ["wholes", "as said", ["write? A to|in|ko mixed in?", "A ko? mixed in"]], // write 7/4 as a mixed number
  ["parts", "as said", ["A of A parts", "A parts of A"]], // 3 parts of 1/4
];

const shape = (pattern: string) => new RegExp(`^${pattern.split(" ").map((word) => {
  const choice = `(?:${word.replace("?", "").split("|").join("|")}) `;
  return word.endsWith("?") ? `(?:${choice})?` : choice;
}).join("")}$`);
const READY = SHAPES.map(([kind, order, patterns]) => ({ kind, order, patterns: patterns.map(shape) }));

/** "What is … ?", "… कितना है?", "= ___" and "How much does each get?" may stand around any question. */
const BEFORE = /^(?:(?:which|much|is|of|answer) )+/;
const AFTER = /(?:(?:and )?(?:(?:much|is|which|ko) )*each (?:(?:much|is|each|people|ko|=|blank) )*|(?:(?:=|equal|which|much|is|blank|of answer|answer) )+)$/;
/** So may "Simplify:" and "in simplest form", when there is something else to work out. */
const HEADING = /^simplest (?:and )?(?=A \S+.* A )/;
const ENDING = /^(.*A \S+.* A )(?:in |to )?simplest $/;

function shapeOf(pieces: readonly Piece[]): Readonly<{ kind: Kind; order: Order }> | undefined {
  const whole = `${pieces.map(({ is }) => is).join(" ")} `;
  const without = (words: string, ...extras: readonly RegExp[]) => extras.reduce((left, extra) => left.replace(extra, (_, kept: unknown) => (typeof kept === "string" ? kept : "")), words);
  const forms = [whole, without(whole, AFTER), without(whole, BEFORE), without(whole, BEFORE, AFTER)];
  const work = forms.map((words) => without(words, HEADING, ENDING, BEFORE, AFTER)).filter((words, index) => words !== forms[index]);
  for (const words of forms) {
    const found = READY.find(({ patterns }) => patterns.some((pattern) => pattern.test(words)));
    if (found) return found;
  }
  for (const words of work) {
    const found = READY.find(({ kind, patterns }) => kind !== "compare" && patterns.some((pattern) => pattern.test(words)));
    if (found) return found;
  }
  return undefined;
}

/* --------------------------------------------------------- the question */

const problemOf = (problem: Problem): Reading => ({ problem });
const trouble = (reason: Trouble): Reading => ({ problem: null, trouble: reason });

function make(gathered: readonly Piece[]): Reading {
  const pieces = tidy(gathered);
  const amounts = pieces.filter((piece) => piece.is === "A");
  const blank = pieces.find((piece) => piece.is === "B");

  if (amounts.length === 0) return trouble("words");
  if (amounts.some(({ value }) => value.d === 0)) return trouble("zero");
  if (amounts.some(({ value }) => value.d > 100 || value.n / value.d > 100) || (blank && blank.d > 100)) return trouble("too-big");
  if (amounts.length > 2) return trouble("too-many");
  // "1/2 + 1/3 = ?/6" says how to write the answer; the question is the sum.
  const [last, equals] = [pieces.at(-1), pieces.at(-2)];
  const found = shapeOf(amounts.length === 2 && last?.is === "B" && equals?.is === "=" ? pieces.slice(0, -2) : pieces);
  if (!found) return trouble(amounts.length === 1 && !amounts[0].written && pieces.length === 1 ? "no-fraction" : "words");

  const { kind, order } = found;
  const turned = order === "turned" || (order === "bigger first" && compare(amounts[0].value, amounts[1].value) < 0);
  const [one, two] = turned ? [amounts[1], amounts[0]] : amounts;
  const a = one.value;

  if (kind === "name" || kind === "rename" || kind === "wholes") {
    if (!one.written) return trouble("no-fraction");
    if (a.n === 0) return trouble("not-yet");
    if (kind === "wholes") return a.n > a.d && !one.mixed ? problemOf({ kind: "name", a }) : trouble("words");
    if (kind === "name" || !blank) return problemOf({ kind, a });
    if (blank.d === 0) return trouble("zero");
    const fits = Number.isInteger((a.n * blank.d) / a.d) && (blank.d % a.d === 0 || a.d % blank.d === 0);
    // Writing a mixed number as one fraction to ask this would give the answer away.
    return fits && !one.mixed ? problemOf({ kind, a, d: blank.d }) : trouble("words");
  }

  const b = two.value;
  if (kind === "divide" && b.n === 0) return trouble("zero");
  if (a.n === 0 || b.n === 0) return trouble("not-yet");
  if (kind !== "divide" && !one.written && !two.written) return trouble("no-fraction");
  if (kind === "subtract" && compare(a, b) < 0) return trouble("below-zero");
  if (kind === "of") {
    // English says "3/4 of 20"; Hindi says "20 का 3/4".
    const [part, things] = one.written ? [one, two] : [two, one];
    if (!things.written && part.value.n <= part.value.d && (things.value.n * part.value.n) % part.value.d === 0) return problemOf({ kind, a: part.value, n: things.value.n });
    return problemOf({ kind: "multiply", a, b });
  }
  if (kind === "parts") return one.written !== two.written ? problemOf({ kind: "multiply", a, b }) : trouble("words");
  if (kind === "compare" && pieces.some(({ is }) => is === "less")) return problemOf({ kind, a, b, less: true });
  return problemOf({ kind, a, b });
}

export function readQuestion(input: string): Reading {
  const words = split(input);
  if (words.length === 0) return trouble("empty");
  if (words.some((word) => /\d[.,]\d/.test(word))) return trouble("not-yet");
  const tokens = understand(words);
  if (!tokens) return trouble("words");
  const tries = (["never", "always", "last"] as const).flatMap((by) => [false, true].map((and) => make(gather(tokens, by, and))));
  const readings = tries.flatMap(({ problem }) => problem ?? []);
  if (readings.some((other) => !sameProblem(other, readings[0]))) return trouble("words");
  return tries.find(({ problem }) => problem) ?? tries.find((reading) => reading.trouble !== "words" && reading.trouble !== "too-many") ?? tries.at(-1)!;
}
