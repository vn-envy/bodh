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

export type Trouble = "empty" | "words" | "no-fraction" | "too-many" | "zero" | "not-yet" | "below-zero" | "too-big" | "no-name";

export const TROUBLE: Record<Trouble, Text> = {
  "empty": t("अपना सवाल यहाँ लिखो, जैसे 5/6 + 1/4", "Type your question here, like 5/6 + 1/4"),
  "words": t("सिर्फ़ संख्याएँ और निशान लिखो, जैसे 3/4 ÷ 1/8", "Write just the numbers and the sign, like 3/4 ÷ 1/8"),
  "no-fraction": t("Bodh अभी सिर्फ़ भिन्न (fractions) सिखाता है, जैसे 1/2 + 1/3", "Bodh teaches only fractions for now, like 1/2 + 1/3"),
  "too-many": t("एक बार में दो संख्याएँ लिखो, जैसे 1/2 + 1/3", "Write two numbers at a time, like 1/2 + 1/3"),
  "zero": t("शून्य (0) से भाग नहीं होता। सवाल एक बार फिर देखो।", "Nothing can be divided by zero. Check the question once more."),
  "not-yet": t("दशमलव (0.5) और 0 वाले सवाल Bodh अभी नहीं पढ़ता। भिन्न में लिखो, जैसे 1/2", "Bodh cannot read decimals (0.5) or 0 yet. Write a fraction, like 1/2"),
  "below-zero": t("यहाँ बड़ी मात्रा, छोटी में से निकल रही है। संख्याओं का क्रम देखो।", "This takes a bigger amount from a smaller one. Check the order."),
  "no-name": t("यह सवाल Bodh अभी नहीं कर पाता। ऐसा लिखो: 3/4 = ?/8", "Bodh cannot do this one yet. Try one like 3/4 = ?/8"),
  "too-big": t("छोटी संख्याओं से कोशिश करो: 100 तक।", "Try smaller numbers, up to 100."),
};

/* ------------------------------------------------------------ the words */

/** What a word does in a sentence. Hindi में and English "in" stand on opposite sides of a number, so they are never the same word here. */
type Role =
  | "plus" | "minus" | "times" | "÷" | "add" | "total" | "take" | "remove" | "gap" | "multiply" | "divide" | "bhag" | "share" | "compare" | "or" | "more" | "less" | "mixed" | "simplest"
  | "of" | "and" | "," | "from" | "to" | "in" | "into" | "among" | "by" | "with" | "than" | "ka" | "me" | "se" | "ko" | "par" | "is" | "=" | "equal"
  | "which" | "much" | "each" | "left" | "answer" | "noun" | "people" | "parts" | "portion" | "make" | "write" | "fits" | "turns" | "blank" | "/" | "over" | "whole-and";
type Token =
  // English "two and a half" is one number; Hindi "एक और आधा" is another half.
  | Readonly<{ is: "and"; joins: true }>
  | Readonly<{ is: "number"; n: number; digits?: boolean }>
  /** half, third, चौथाई: one part when a whole is cut into d */
  | Readonly<{ is: "part"; d: number }>
  /** पौन, डेढ़, ढाई: amounts with a name of their own */
  | Readonly<{ is: "named"; value: Fraction }>
  /** सवा, पौने, साढ़े: quarters added to the whole number that follows, or to 1 */
  | Readonly<{ is: "quarters"; more: number }>
  /** kg, cup, roti: what the amounts are amounts of */
  | Readonly<{ is: "thing"; name: string; unit?: boolean }>
  | Readonly<{ is: "filler" | Role }>;

const spelled = (text: string) => text.replace(/[\u200b-\u200d]/g, "").normalize("NFD").replace(/\u093c/g, "").replace(/\u0901/g, "\u0902").normalize("NFC").replace(/([\u093f\u0907])ये/g, "$1ए");
const plain = (word: string) => spelled(word.toLowerCase());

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

know({ is: "plus" }, "+ plus जमा प्लस");
know({ is: "minus" }, "- minus माइनस");
know({ is: "times" }, "* × x times");
know({ is: "÷" }, "÷");
know({ is: "add" }, "add adding added addition sum jod jodo jodna jodkar जोड़ जोड़ो जोड़ना जोड़ने जोड़कर जोड़िए जोड़ें जोड़ा योग योगफल मिलाकर मिलाओ milakar milao jodne");
know({ is: "total" }, "total altogether together कुल kul");
know({ is: "take" }, "subtract substract subtracted subtracting subtraction ghata ghatao ghatana घटा घटाओ घटाना घटाने घटाइए घटाएँ घटाकर घटाया ghatane");
know({ is: "remove" }, "take taking");
know({ is: "gap" }, "difference antar अंतर फर्क farak fark");
know({ is: "multiply" }, "multiply multiplied multiplying multiplication product guna gunaa gunanfal गुणा गुना गुणनफल");
know({ is: "divide" }, "divide devide divided division quotient bhaagfal भागफल विभाजित");
know({ is: "share" }, "share shared shares sharing distribute distributed baanto banto bato baat baant bat बाँट बाँटो बाँटा बाँटी बाँटे बाँटना बाँटनी बाँटने बाँटें बाँटिए बाँटकर");
know({ is: "compare" }, "compare tulna तुलना");
know({ is: "or" }, "< > vs versus or ya या");
know({ is: "more" }, "more bigger greater larger most biggest greatest largest bada badi bade zyada jyada बड़ा बड़ी बड़े ज़्यादा अधिक");
know({ is: "less" }, "less smaller lesser least smallest chhota chota chhoti choti chhote chote kam छोटा छोटी छोटे कम");
know({ is: "mixed" }, "mixed mishra mishrit मिश्र मिश्रित");
know({ is: "simplest" }, "simplify simplified simplest lowest reduce saral सरल सरलतम");

know({ is: "of" }, "of");
know({ is: "and", joins: true }, "and &");
know({ is: "and" }, "aur और तथा व");
know({ is: "," }, ", ;");
know({ is: "from" }, "from");
know({ is: "to" }, "to as");
know({ is: "in" }, "in");
know({ is: "into" }, "into");
know({ is: "among" }, "among amongst between बीच beech");
know({ is: "by" }, "by");
know({ is: "with" }, "with");
know({ is: "ka" }, "का के की ka ke ki");
know({ is: "me" }, "mein mai me में मे");
know({ is: "se" }, "se से");
know({ is: "ko" }, "ko को");
know({ is: "par" }, "par पर");
know({ is: "than" }, "than");
know({ is: "is" }, "is are can does hai hain hoga honge hota hoti hote है हैं होगा होंगे होता होती होते हुआ हुए hua hue");
know({ is: "left" }, "left बचेगा बचेगी बचेंगे बचा बचे bachega bachegi bachenge");
know({ is: "=" }, "= equals");
know({ is: "equal" }, "equal same equivalent बराबर barabar समान");
know({ is: "which" }, "what whats which kya kaun kaunsa kaunsi konsa क्या कौन कौनसा कौनसी");
know({ is: "much" }, "how much many kitna kitne kitni कितना कितने कितनी");
know({ is: "each" }, "each get gets हरेक प्रत्येक मिलेगा मिलेगी मिलेंगे milega milegi");
know({ is: "answer" }, "answer value uttar jawab उत्तर जवाब मान");
know({ is: "noun" }, "number numbers fraction fractions भिन्न भिन्नों संख्या संख्याओं संख्याएँ bhinn");
know({ is: "people" }, "people person persons child children kid kids friend friends girls boys logon logo log bachchon bachcho bachche bachho bachhon bachhe doston dosto dost लोग लोगों बच्चा बच्चे बच्चों दोस्त दोस्तों");
know({ is: "portion" }, "part hissa हिस्सा");
know({ is: "parts" }, "parts piece pieces hisse hisson tukde हिस्से हिस्सों टुकड़े टुकड़ों");
know({ is: "make" }, "karo karna kar karke karen kijiye cut kaato kato करो करना कर करके करें करिए कीजिए काटो काटना बनाओ");
know({ is: "write" }, "write convert change express likho likhiye likhen badlo लिखो लिखिए लिखें लिखना बदलो बदलिए बदलें");
know({ is: "fits" }, "fit fits go goes aata aate aati aayega aayenge आता आते आती आएगा आएगी आएँगे");
know({ is: "turns" }, "baar बार");
know({ is: "over" }, "बटा बटे bate batta over upon");
know({ is: "whole-and" }, "सही sahi पूर्णांक");
know({ is: "/" }, "/");
know({ is: "blank" }, "? _ □");
for (const units of [
  "kg kilo kilos kilogram kilograms किलो किग्रा", "km kilometre kilometres kilometer kilometers किलोमीटर किमी", "m metre metres meter meters मीटर", "cm सेमी",
  "l litre litres liter liters लीटर", "cup cups कप", "glass glasses गिलास", "hour hours ghante ghanta घंटा घंटे", "rupee rupees rs ₹ रुपये रुपए रुपयों",
]) know({ is: "thing", name: units.split(" ")[0], unit: true }, units);
for (const things of [
  "cake cakes केक", "pizza pizzas पिज़्ज़ा", "bars पट्टी पट्टियाँ पट्टियों", "chocolate chocolates चॉकलेट", "roti rotis chapati chapatis रोटी रोटियाँ रोटियों",
  "laddoo laddoos laddu laddus ladoo ladoos लड्डू लड्डुओं", "apple apples सेब सेबों", "mango mangoes aam आम आमों", "marble marbles कंचे कंचों", "sweets sweet mithai मिठाई मिठाइयाँ",
  "milk doodh दूध", "water paani pani पानी", "sugar chini चीनी", "rice chawal चावल", "flour आटा", "ribbon ribbons रिबन", "cloth kapda कपड़ा", "whole wholes पूरा पूरे",
]) know({ is: "thing", name: things.split(" ")[0] }, things);
know({ is: "filler" }, "the find solve calculate evaluate this question tell show equally form terms term both ! . : ( ) \" ' [ ] { } | "
  + "sa si batao bataiye dijiye den nikalo gyat hal inka sabse zara ne sawal "
  + "सा सी बताओ बताइए बता हल दीजिए दें दे देना देने dene dena roop निकालो निकाल निकालिए निकालें ज्ञात खाली जगह भरो भरिए सवाल प्रश्न दोनों इनका इनको रूप सबसे ज़रा ने");

/** भाग is "part" as well as "divide". */
const SHARE = new Set(["भाग", "bhag", "bhaag"].map(plain));
/** ज्ञात करो, हल कीजिए: here "do" only means "find". */
const FINDS = new Set(["ज्ञात", "gyat", "हल", "hal", "निकाल", "nikal", "solve", "find", "calculate"].map(plain));
/** The number of an exercise: (1), 2), 3. , Q4: or (क). */
const LABEL = /^\s*(?:(?:q|que|ques|question|problem|sum|ex|exercise|प्र|प्रश्न|सवाल|sawal)\s*\.?\s*(?:(?:no|number|संख्या|नंबर)\s*\.?\s*)?\d+\s*[.):]\s*|\(\s*(?:\d+|[a-h]|[ivx]+|[क-ङ])\s*\)\s*|(?:\d+|[a-h]|[ivx]+|[क-ङ])(?:\s*\.?\s*\)\s*|\s*\.\s+))/u;
/** "(12) का 3/4" and "(3) - 1/2" begin with a number, not a label. */
const unlabelled = (text: string) => text.replace(LABEL, (label, at: number, all: string) => (/^(?:$|[-+×x*÷/=(]|(?:का|के|की|में|से|को|और|of|in|ka|ke|ki|me|mein|se|ko|and|aur|into|by|times)(?![\p{L}\p{M}]))/u.test(all.slice(label.length)) ? all.slice(at, label.length)
  // "(20) रुपये का 3/4": a label, or twenty rupees? The blank makes sure that nobody guesses.
  : roleOf(/^[\p{L}\p{M}]+/u.exec(all.slice(label.length))?.[0]) === "thing" ? "_ " : ""));
const ENGLISH_PARTS = new Set("half halves third thirds quarter quarters fourth fourths fifth fifths sixth sixths seventh sevenths eighth eighths ninth ninths tenth tenths".split(" "));
/** After one of these, दो can mean "give" (जोड़ दो) and not the number 2. */
const ASKS = new Set(["भाग", "bhag", "bhaag", "जोड़", "jod", "घटा", "ghata", "कर", "kar", "करके", "karke", "बता", "निकाल", "nikal", "बाँट", "bant", "baant", "baat", "bat"].map(plain));

const VULGAR: Record<string, string> = { "½": "1/2", "⅓": "1/3", "⅔": "2/3", "¼": "1/4", "¾": "3/4", "⅕": "1/5", "⅖": "2/5", "⅗": "3/5", "⅘": "4/5", "⅙": "1/6", "⅚": "5/6", "⅛": "1/8", "⅜": "3/8", "⅝": "5/8", "⅞": "7/8", "⅐": "1/7", "⅑": "1/9", "⅒": "1/10" };

const split = (input: string) => unlabelled(plain(input).replace(/:\s*[-–—−]/g, ":").replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x0966)))
  // Polite openings.
  .replace(/^\s*(?:please (?:do )?|can you |could you |how (?:do|can|to) (?:(?:you|i|we) )?|what (?:do|will) (?:you|i|we) get (?:if|when) (?:you|i|we) )+/, "")
  .replace(/^\s*if /, "").replace(/\b(what|which)\s*['’]\s*s\b/g, "$1 is").replace(/\b(?:this|the) sum(?=\s*:?\s*\d)/g, " ")
  .replace(/\b(is|are) there\b/g, "$1").replace(/\bits (?=simplest|lowest)/g, "").replace(/(?:इसका|iska) (?=उत्तर|जवाब|answer|jawab|uttar)/g, "")
  .replace(/[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞⅐⅑⅒]/g, (sign) => ` ${VULGAR[sign]} `)
  .replace(/\ufe0f/g, "").replace(/➕/g, "+").replace(/➖/g, "-").replace(/➗/g, "÷")
  .replace(/[⁄∕]/g, "/").replace(/[–—−]/g, "-").replace(/[✕✖·]/g, "×").replace(/^.*\d\/\d+\s+\/\s+\d.*$/, (sum) => sum.replace(/\s+\/\s+/g, " ÷ ")).replace(/।/g, ".").replace(/(\p{L}\p{M}*)\.(?=\d)/gu, "$1 . ").replace(/…/g, "?")
  // "one-half" is two words, not a subtraction, and 3/4th is 3/4.
  .replace(/(\p{L}\p{M}*)-(?!आध|aadh|adh)(?=\p{L})/gu, "$1 ")
  .replace(/(\d\s*\/\s*\d+)\s*(?:ths?|rds?|nds?|st|s)(?!\p{L})/gu, "$1 ")
  // A comma beside a fraction is a comma, not a decimal point.
  .replace(/(\/\s*\d+)\s*,/g, "$1 , ").replace(/,(?=\s*\d+\s*\/)/g, " , ")
  .replace(/\bwork out\b|\btell me\b|\btake away\b|\baway (?=from)/g, (words) => (words === "take away" ? "subtract" : " "))
  .match(/\d*[.,]\d+|\d+|[\p{L}\p{M}]+|_+|[^\s]/gu) ?? [];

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
  // "बता दो तिहाई" could be "tell a third" or "tell two thirds".
  const help = right === "part" && WORDS.get(after) !== WORDS.get("half") ? null : false;
  if (isOver(right, after) || left === "quarters") return true;
  if (before === "bata") return wholeOf(words[index - 2]) !== null && !/\d/.test(words[index - 2]) ? true : help;
  if (isOver(left, before)) return true;
  if (left === "answer" || (!after && ["me", "se", "ko"].includes(left ?? ""))) return help;
  // "आधा जोड़ दो तिहाई" adds two thirds; "बता दो तिहाई" could be either.
  if (before && ASKS.has(before)) return help === null && isNumber(words[index - 2]) ? true : help;
  const beside = ["plus", "minus", "times", "÷", "multiply", "ka", "me", "se", "ko", "part", "people", "thing"];
  // In English "do" is only a verb: "Do half of 12", "Do 1/2 + 1/3".
  if (word === "do" && ENGLISH_PARTS.has(after)) return !before || ["i", "we", "you"].includes(before) ? false : null;
  if (word === "do" && !before && /^\d/.test(after ?? "")) return words.slice(1).every((other) => !/\p{L}/u.test(other) || ["of", "plus", "minus", "times"].includes(other)) ? false : null;
  if (word !== "do" || beside.includes(right ?? "")) return true;
  if (!before) return isNumber(after) ? null : false;
  return beside.includes(left ?? "") ? true : null;
}

/** Every listed word with one of these roles, for use in a pattern. */
const wordsFor = (roles: string) => [...WORDS]
  .filter(([, token]) => roles.split("|").includes(token.is) || (roles === "unit" && "unit" in token))
  .map(([word]) => word.replace(/[+*?.()|[\]{}]/g, "\\$&")).join("|");
const NUMBERS = `(?:\\d+|${wordsFor("number|part|named|quarters")})`;
const sentence = (pattern: string) => new RegExp(spelled(pattern)
  .replace(/<([^>]+)>/g, (_, roles: string) => `(?:${wordsFor(roles)})`)
  .replace(/#/g, NUMBERS).replace(/BHAG/g, `(?:${[...SHARE].join("|")})`), "u");

/**
 * Sentences that could mean two things, or that mean something the shapes below
 * would get wrong. They are refused before anything else is tried. In these
 * patterns # is any number word and <ka> is any word with that role.
 */
const UNCLEAR = [
  // "Question 2 1/2 + 1/4": where does the number of the question end?
  "^ (?:q|que|ques|question|number|प्रश्न|सवाल|sawal) (?:<noun> )?(?:\\.|(?:\\d+|<number>) (?:#|<,|minus>)) ",
  " (?:question|sum|प्रश्न|सवाल|sawal) (?:<noun> )?(?:\\d+|<number>) # .*(?:<plus|minus|times|÷|of|ka>) ",
  " (?:third|fourth|fifth|sixth|seventh|eighth|ninth|tenth) (?:sum|fraction|number|question) ",
  // "Having added 1/2, 3/4": what comes next is the result. So is what comes after तो.
  " (?:जोड़कर|मिलाकर|घटाकर|बाँटकर|करके|jodkar|milakar|karke) #",
  " #.* (?:कर|kar) (?!do )#",
  " #.* (?!add)(?:<add|make>) (?:do )?to ",
  // "एक बता दो + 1/4": बटा with a slip, or "tell me"?
  "(?:^| (?!\\/|bata|<over> )\\S+) (?:(?:\\d+|<number>) बता|\\d+ bata) (?:दो|do) .*[\\p{L}\\d+*×÷-]",
  " #.* (?:<number> बता दो|(?!one|ek|एक)(?:<number>) bata do) $",
  // भाग, "part" or "divide": "3/4 भाग दो", "3 केक के 1/4 भाग कितने", "1/2 भाग 6, पूरा कितना".
  "^(?!.* <ka> ).* # BHAG (?:दो|do) ",
  " (?:के|ke) .*# BHAG (?:कितने|kitne) ",
  " #.* (?:पूरा|पूरे|whole) <much> ",
  // "3/4 को 1/2 से कम करो": by 1/2, or from 1/2?
  "^(?=.* <ko> ).* (?:कम|kam) <make> ",
  // "What part of 2 kg is 1/2 kg?", asked as "2 किलो का 1/2 किलो".
  " <unit> (?:<ka|of>) (?:(?:#|<over|whole-and>|\\/) )+<unit> ",
  // "How is 3/4 more than 1/2?" asks why. "How much is 1/4 more than 1/2?" adds, or asks for the difference.
  " how (?!much |many )", "(?:^| (?!how )\\S+) (?:much|many) ",
  " many (?!(?:<more|less>) ).*than ", " much is .* more than ",
  // "1/2 roti each. How many rotis?" is not "How much does each get?"
  " each \\. .", " cut .*times ", " <people> (?:divide|divided) (?:\\d+|<number>) $",
  // "6 into halves" cuts, although "6 into 1/2" multiplies.
  " into (?:halves|thirds|quarters|fourths|fifths|sixths|sevenths|eighths|ninths|tenths) ",
  // "Reduce 8 by 6": 8/6, or 8 - 6?
  " reduce (?!.*(?:simplest|lowest) ).*by ",
  // A tin and the bees, not तीन and बीस.
  " (?:a|the|this|of|one|each) (?:tin|bees) ", " <thing> tin (?!(?:<people|part|thing>) )",
  // "6/8 is the lowest", and "12 half".
  " <is> (?:the )?(?:simplest|lowest) $", " (?!(?:1|one|ek|एक) )(?:\\d+|<number>) (?:half|आधा|aadha|adha) ",
  // Half past one, minus one half, 4! and 3a.
  " \\d+ : \\d", "^ - ", " \\d+ ! .*#", "(?:^| (?!\\/|<over> )\\S+) \\d+ a ",
].map(sentence);

/** A word and what it does. `apart` when something was left out before it, so "2 kg 1/2" is not 2 1/2. */
type Read = Token & Readonly<{ apart?: boolean }>;
const OPERATIONS = ["plus", "minus", "times", "÷", "add", "take", "multiply", "divide", "share"];

/** "12 laddoos", but not the 2 of "1/2 laddoo". */
const NAMED_WHOLE = sentence("(?:^| (?!\\/ |<over> )\\S+) (?:\\d+|<number>) <thing> ");

/** What every word does, or null when one of them is not known or the amounts are of different things. */
function understand(words: readonly string[]): Read[] | null {
  const tokens: Read[] = [];
  const units = new Set<string>();
  const things = new Set<string>();
  let [apart, loose, ofThings] = [false, false, 0];
  const add = (token: Token) => { tokens.push(apart ? { ...token, apart } : token); apart = false; };
  if (UNCLEAR.some((pattern) => pattern.test(` ${words.join(" ")} `))) return null;

  for (const [index, word] of words.entries()) {
    const [before, after] = [words[index - 1], words[index + 1]];
    const last = tokens.at(-1)?.is;
    const known = WORDS.get(word.startsWith("_") ? "_" : word);
    const [said, coming] = [words.slice(0, index), words.slice(index + 1)].map((some) => some.some(isNumber));
    // Two sentences with a number in each are a story. "kg." is only short for a word.
    if ((word === "." || word === "?") && said && coming && roleOf(before) !== "thing" && !["/", "=", ...OPERATIONS].some((role) => role === roleOf(after) || role === roleOf(before))) return null;
    if (/^\d+$/.test(word)) add({ is: "number", n: Number(word), digits: true });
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
      // After an amount it is a part (20 का 3/4 भाग), unless it stands alone between two (3/4 भाग 1/8).
      const alone = isNumber(before) && isNumber(after) && !words.some((other, at) => (at !== index && SHARE.has(other)) || ["ka", "ko", "me", "se", ...OPERATIONS].includes(roleOf(other) ?? ""));
      // "1/4 भाग 5 रुपये" tells; it does not divide.
      const isThing = (other: string) => roleOf(other) === "thing";
      if (alone && words.slice(index).some(isThing) && !words.slice(0, index).some(isThing)) return null;
      // "3 बराबर भाग" are parts too.
      const counted = isNumber(before) || (roleOf(before) === "equal" && isNumber(words[index - 2]));
      add({ is: counted && !alone ? "portion" : "bhag" });
    } else if (word === "x" && before === "=") add({ is: "blank" });
    else if (word === "bar" && (before === "kitni" || before === "kitne")) add({ is: "turns" });
    else if (!known) return null;
    else if (known.is === "less" && (word === "कम" || word === "kam") && roleOf(after) === "make") add({ is: "take" });
    else if (known.is === "make" && FINDS.has(before)) apart = true;
    else if (word === "one" && ["which", "more", "less"].includes(last ?? "") && (after === "," || !["by", "over", "/", "part", "and"].includes(roleOf(after) ?? ""))) apart = true;
    else if (word === "?" && !after && before !== "/" && before !== "is" && !OPERATIONS.includes(roleOf(before) ?? "")) apart = true;
    else if (known.is === "," && roleOf(after) === "and") apart = true;
    else if (known.is === "number") {
      const tens = tokens.at(-1);
      if (tens?.is === "number" && !tens.digits && !apart) {
        // "twenty two" is one number; "three four" is not.
        if (before !== "twenty" || known.n > 9) return null;
        tokens[tokens.length - 1] = { ...tens, n: 20 + known.n };
      } else add(known);
    } else if (known.is === "thing") {
      const afterUnit = (at: number) => "unit" in (WORDS.get(words[at]) ?? {});
      if (known.unit) units.add(known.name);
      else things.add(known.name);
      if (last === "of" && (!isNumber(after) || roleOf(words[index + 2]) === "people")) {
        // "1/2 of cake": the cake is one whole, so nothing is left to take a part of. "1/2 kg of rice" is an amount of rice.
        tokens.pop();
        if (!afterUnit(index - 2)) ofThings += 1;
      }
      // "1/2 kg rice" is one thing; "3 cakes and 1/2 kg" is two.
      if (!known.unit && !afterUnit(index - 1) && !(roleOf(before) === "of" && afterUnit(index - 2))) loose = true;
      apart = true;
    } else if (known.is === "ka" && roleOf(before) === "thing" && !["number", "part", "named", "over"].includes(last ?? "")) {
      ofThings += 1;
      apart = true;
    } else if (known.is === "filler") apart = true;
    else if (known.is !== last || ["part", "named", "quarters", ...OPERATIONS].includes(known.is)) add(known);
  }
  if (things.size > 1 || units.size > 1 || (units.size > 0 && loose)) return null;
  // "1/4 of the sweets + 12 sweets": a quarter of how many?
  const amounts = tokens.filter(({ is }, at) => ["number", "part", "named", "quarters"].includes(is) && !["number", "/", "over", "whole-and", "quarters"].includes(tokens[at - 1]?.is ?? "") && tokens[at + 1]?.is !== "people").length;
  if (ofThings > 0 && ofThings !== amounts) return null;
  // "12 लड्डू में से 1/4 घटाओ": a quarter of a laddoo, or of the 12?
  const named = words.filter((word, at) => isNumber(word) && roleOf(words[at + 1]) === "thing");
  if (named.length === 1 && amounts === 2 && !/^(?:1|one|एक|ek)$/.test(named[0]) && NAMED_WHOLE.test(` ${words.join(" ")} `) && (tokens.some(({ is }) => is === "take") || (tokens[0].is === "total" && tokens.some(({ is }) => is === "and")))) return null;
  // "2 cakes into quarters" cuts cakes up; only bare numbers are multiplied by "into".
  if (things.size + units.size > 0 && tokens.some(({ is }) => is === "into") && !tokens.some(({ is }) => ["divide", "share", "make", "fits"].includes(is))) return null;
  return tokens;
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

/** An amount is A. A plain whole number, which can count people or parts, is N. A blank over a number, such as ?/8, is B. */
type Amount = Readonly<{ is: "A" | "N"; value: Fraction; written: boolean; mixed: boolean }>;
const isAmount = (piece: Piece | undefined): piece is Amount => piece?.is === "A" || piece?.is === "N";
type Piece = Amount | Readonly<{ is: "B"; d: number }> | Readonly<{ is: Role }>;

/**
 * Joins words into amounts. "By" can say a fraction (3 by 4) or an operation
 * (divide 3 by 4), and "and" can join a mixed number (two and a half) or two
 * amounts, so the caller tries each way.
 */
function gather(tokens: readonly Read[], byIsOver: "never" | "always" | "last", andJoins: boolean): Piece[] {
  const pieces: Piece[] = [];
  // "Multiply 3 by 4 and 1/2": is that 3/4, or 4 1/2?
  if (byIsOver !== "never" && ["multiply", "divide"].includes(tokens[0]?.is ?? "") && tokens.some(({ is }) => is === "and")) return pieces;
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
  const put = (value: Fraction, written: boolean, mixed = false) => pieces.push({ is: written ? "A" : "N", value, written, mixed });

  for (let at = 0; at < tokens.length;) {
    const token = tokens[at];
    const part = partAt(at);
    if (part) {
      put(part.value, true);
      at = part.next;
    } else if (token.is === "number") {
      const link = tokens[at + 1]?.is;
      const from = link === "whole-and" || link === "and" ? at + 2 : at + 1;
      const next = tokens[from];
      // 2 1/2 and "two and a half" are one number. "One 1/2" and "2 and 1/2" are two.
      const joins = link === "whole-and" || (link === "and" ? andJoins && "joins" in tokens[at + 1] && !(next?.is === "number" && next.digits) : token.digits && next?.is === "number" && next.digits && !next.apart);
      const part = joins ? partAt(from) : null;
      // "6 and half of 4" is 6 and 2.
      const extra = part && !(link === "and" && tokens[part.next]?.is === "of") ? part : null;
      if (extra && extra.value.n < extra.value.d) {
        put(fraction(token.n * extra.value.d + extra.value.n, extra.value.d), true, true);
        at = extra.next;
      } else if (token.n === 2 && link === "noun") {
        // "the two fractions 1/2 and 1/3" counts the fractions, and so does "दो भिन्नों का योग".
        const next = tokens[at + 3]?.is ?? "";
        at += ["ka", "of"].includes(tokens[at + 2]?.is ?? "") && !["number", "part", "named", "quarters"].includes(next) ? 3 : 2;
      } else {
        put(fraction(token.n), false);
        at += 1;
      }
    } else if (token.is === "named") {
      put(token.value, true, token.value.n > token.value.d);
      at += 1;
    } else if (token.is === "quarters") {
      const next = tokens[at + 1];
      const counts = next?.is === "number" && !next.apart;
      const whole = counts ? next.n : 1;
      if (token.more === 2 && !counts) return [];
      const value = token.more === 2 ? fraction(2 * whole + 1, 2) : fraction(4 * whole + token.more, 4);
      put(value, true, value.n > value.d);
      at += counts ? 2 : 1;
    } else if (token.is === "blank") {
      const below = tokens[at + 2];
      const whole = tokens[at + 1]?.is === "/" && below?.is === "number";
      pieces.push(whole ? { is: "B", d: below.n } : { is: "blank" });
      at += whole ? 3 : 1;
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
  const has = (...some: readonly Piece["is"][]) => some.some((role) => roles.has(role));
  const kept: Piece[] = [];
  // Backwards, so that each word can look at what follows it.
  for (const [index, found] of [...pieces.entries()].reverse()) {
    const [before, next] = [pieces[index - 1], kept[0]];
    // "3 भाग" are three parts; "3/4 भाग" is just 3/4.
    const piece: Piece = found.is === "portion" && (before?.is === "N" || before?.is === "equal") ? { is: "parts" } : found;
    const after = (...some: readonly Piece["is"][]) => before !== undefined && some.includes(before.is);
    const spare = {
      equal: has("divide", "bhag", "share", "÷") && next?.is !== "parts",
      // "योग 3/4, भिन्न 1/2" gives two facts, and "1/2, 1/3 से बड़ी भिन्न" asks for a third fraction.
      noun: (isAmount(next) && !after("and", ",", "which")) || after("A", "mixed") || (after("more", "less") && !(pieces[index - 2]?.is === "se" && pieces[index - 3]?.is !== "me")) || (after("which") && next !== undefined && ["more", "less", "is"].includes(next.is)),
      portion: after("A") && next?.is !== "make" && !has("into", "divide", "share") && !(has("add", "take", "fits") && pieces.some((other) => other.is === "N" && other.value.n > 1)),
      parts: after("A") && pieces[index - 2]?.is !== "ka" && !has("into", "make", "much", "divide", "share"),
      make: after("add", "take", "multiply", "bhag", "divide", "share", "compare", "simplest", "minus", "plus", "gap") || (after("A", "N") && has("plus", "minus", "times", "÷")),
      write: has("simplest", "add", "take", "multiply"),
    }[piece.is as string];
    if (!spare) kept.unshift(piece);
  }
  return kept;
}

/* --------------------------------------------------------- the shapes */

/** Which amount comes first in the problem: the first one said, the second one, the bigger one, or the one that the word "more" or "less" makes the bigger. */
type Order = "as said" | "turned" | "bigger first" | "by the word";
type Kind = "add" | "subtract" | "multiply" | "divide" | "compare" | "of" | "rename" | "name" | "wholes" | "parts";

/**
 * Every sentence Bodh can read. A is any amount, N a plain whole number, F a
 * fraction and B a blank such as ?/8; & is "and" or a comma, | is "or", and ? means "may be left
 * out". What is not here is refused: nearly the same sentence is a different one.
 */
const SHAPES: readonly (readonly [Kind, Order, readonly string[]])[] = [
  ["add", "as said", [
    "A plus A total?", "total A plus A", "A plus A ka|ko? add", "add A plus A", // 1/2 + 1/3
    "A is? add to|with? A", "add of? A to|with|& A ko?", "A add A", "A & A total", "total of? A and A", // add 1/2 and 1/3, the sum of 1/2 and 1/3
    "A &|or A ka|ko add", "A & A add", "A me A ko? add", "A ko A me|se add", "A me add A", "A & A ka total", // 1/2 और 1/3 का योग, 1/2 में 1/3 जोड़ो
  ]],
  ["subtract", "as said", [
    "A minus A", "take|gap A minus A", "A take A", "from A take|remove A", // 3/4 घटा 1/4
    "A me? se A ko? take|minus", "A me? se take A", "take A me se A", // 3/4 में से 1/4 घटाओ
  ]],
  ["subtract", "turned", [
    "take|remove|minus A from A", "take of A from A", "A is? take from A", // subtract 1/4 from 3/4
    "A ko A me? se take", "A take A me? se", "take A ko A me? se", // 1/4 को 3/4 में से घटाओ
  ]],
  ["subtract", "bigger first", [
    "gap among|of|in A & A", "A & A gap", "A &|or|se A ka|me much|which? gap", "A & A ka among ka? much? gap", "A & A me much more|less", // the difference between 1/2 and 1/3
    "much more|less is A than A", "A ,? A se much more|less", "A se A much more|less", // 3/4, 1/2 से कितना ज़्यादा है?
  ]],
  ["subtract", "by the word", [
    "A is much more|less than A", "by? much is? A is? more|less than A", "A is? more|less than A by? much", // how much is 3/4 more than 1/2?
  ]],
  ["multiply", "as said", [
    "A times A", "A N times", "multiply A times A", "A into A", "A multiply A", // in India, "2 into 3" is 2 × 3
    "A is? multiply by|with A", "multiply A by|with|& A", "A times of A", "multiply A ko A se", "A ka multiply A se make?", "multiply of A & A", // multiply 1/2 by 3, the product of 1/2 and 3
    "A &|or A ka|ko multiply", "A & A multiply", "A ko|me|ka A se? multiply", "A me A ka multiply", "A se A ko? multiply", // 1/2 को 3 से गुणा करो
  ]],
  ["divide", "as said", [
    "A ÷ A people?", "divide|bhag A ÷ A", "A bhag|divide A", "divide of A & A", "divide of A by A", "A & A ka divide", // 3 भाग 4
    "A is? divide by A", "divide A by A", "A is? divide by N people", "divide A by N people", "A is? share by N people", // divide 3 by 4
    "A ko|me A se bhag|divide", "bhag|divide A ko|me A se", "A me A ka bhag", "A ka A se bhag", "A ka bhag A se", // 3/4 को 1/8 से भाग दो
    "divide|share A among|in|into|to N people", "A is? divide|share among|in|into|to N people", "A is? among|in|into N people", "share A among N", // share 3 rotis among 4 children
    "A ko? N people ko share", "A ko? N people ka among share", "A ko|&? N people me ko? share|divide|bhag", "A ko N me share", // 3 रोटी 4 बच्चों में बाँटो
    "divide|make A into|in N equal? parts", "A is? divide|make into|in N equal? parts", // divide 1/2 into 3 parts
    "A ko N equal? parts me share|divide|bhag|make", "A ka N equal? parts make", "A ka N equal parts", // 1/2 के 3 हिस्से करो
    "in A much A", "A me A much turns? fits", "A me much A fits|is", // 2 में 1/4 कितनी बार आता है?
  ]],
  ["divide", "turned", [
    "A se A ko|me bhag|divide", "A ka bhag A me", "A ka A me bhag", // 1/8 से 3/4 को भाग दो
    "N people divide|share A", "N people A share", "N people me|ko A ko? share", "N people me A ko? divide|bhag", "N people A divide|bhag", // 4 friends share 3 rotis
    "much times is? A fits in|into A", "much times is A in|into A", "much times A is? fits? in|into A", "much A parts? is? fits|is? in A", "much parts of A is? fits|is? in A", "much A fits into A", // how many times does 1/8 fit in 3/4?
  ]],
  ["compare", "as said", [
    "A or A", "compare A &|with|to|or A", "A ka compare A se", "A &|or A ka|ko|me? compare", "A & A ka compare &? which more is?", "more|less which is? A or A", // compare 1/2 and 1/3
    "is A =|equal to? A", "is|which? A & A equal is?", "A & A equal is which", "which? A ,? A ka equal is? which?", // are 1/2 and 2/4 equal?
    "A or A ,? which? is? more|less is? which?", "which A &|or A is? more|less is? which?", "A & A which is? more|less is?", "A & A is? more|less which", "A &|or A me se? which? is? more|less is? which? is?", // 1/2 और 1/3 में कौन बड़ा है?
    "which? of? is? more|less is? ,? among|of|in? A or|& A", "which of A or|& A is more|less", "among A & A ,? which is? more|less", // which is more, 1/2 or 1/3?
    "which|is? A is? more|less is? or A", "A more|less is? ka A", "which? A more|less is? A se", // is 1/2 bigger, or 1/3?
    "is A more|less than A", "A is more|less than A", "which? A ,? A se more|less is? which?", // is 1/2 bigger than 1/3?
  ]],
  ["of", "as said", ["A of total? A", "A total? ka A", "total A of|ka A", "remove A of A", "N people ka F", "F of N people"]], // 3/4 of 20, 20 का 3/4
  ["rename", "as said", [
    "simplest to|me? simplest? A", "simplest A in|to|into simplest", "write A in|to|into simplest", "simplest of A", "A ko|ka|of|in|is|to? simplest in|me?", // 6/8 को सरल करो
    "A is? =|equal to? B", "B is? =|equal to? A", "A ka equal B", // 3/4 = ?/8
  ]],
  ["name", "as said", ["A"]],
  ["wholes", "as said", ["write? A to|in|into|ko mixed me?", "A mixed me?", "A to|in|ko mixed me? write"]], // write 7/4 as a mixed number
  ["parts", "as said", ["N parts of A"]], // 3 parts of 1/4
];

const NAMES: Readonly<Record<string, string>> = { A: "[AN]", F: "A", "&": "and|," };
const shape = (pattern: string) => new RegExp(`^${pattern.split(" ").map((word) => {
  const choice = `(?:${word.replace("?", "").split("|").map((name) => NAMES[name] ?? name).join("|")}) `;
  return word.endsWith("?") ? `(?:${choice})?` : choice;
}).join("")}$`);
const READY = SHAPES.map(([kind, order, patterns]) => ({ kind, order, patterns: patterns.map(shape) }));

/** "What is …", "How much is …" and "The answer of …" may open any sum. */
const OPENING = /^(?:which (?:is )?|much is )?(?:answer (?:(?:of|ka) )?)?/;
/** "= ?", "is how much", "का उत्तर" and "करने पर कितना होगा" may close it. A bare "is" may not: "जोड़ने पर 3/4 है" tells the result. */
const CLOSING = [
  /(?:(?:ka )?answer )?(?:par )?(?:is )?(?:(?:=|equal) (?:to )?)?(?:which|much|blank) (?:is )?$/,
  /(?:= |ka answer (?:is )?|answer )$/,
  // "… जोड़ने पर क्या मिलेगा"
  /par (?:which|much) each $/,
  /^(.*[a-z÷] )is $/,
];
/** "How much does each get?" may follow only when something is shared, and "How much is left?" only when something is taken away. */
const EACH = /(?:& |and |, )?(?:each (?:people )?(?:ko )?(?:much|which) (?:is )?(?:each )?|(?:much|which) (?:is )?each (?:people )?(?:each )?)$/;
const LEFT = /(?:, )?(?:par )?(?:much|which) (?:is )?left (?:is )?$/;
/** "Simplify:" and "in simplest form" may be added when there is something else to work out. */
const SIMPLEST = [/^((?:add|take|multiply|divide) )and simplest (?=.*[AN] .+[AN] )/, /^simplest (?:and )?(?=.*[AN] .+[AN] )/, /^(.*[AN] .+[AN] .*?)(?:in |to |and )?simplest $/];

function shapeOf(pieces: readonly Piece[]): Readonly<{ kind: Kind; order: Order }> | undefined {
  const whole = `${pieces.map(({ is }) => is).join(" ")} `;
  const without = (words: string, extra: RegExp) => words.replace(extra, (_, kept: unknown) => (typeof kept === "string" ? kept : ""));
  const find = (words: string, allowed: (kind: Kind) => boolean) => READY.find(({ kind, patterns }) => allowed(kind) && patterns.some((pattern) => pattern.test(words)));
  // Which is more, and by how much, are different questions, so nothing may be left out of a comparison.
  const exact = find(without(whole, /blank $/), () => true);
  if (exact) return exact;
  const open = (words: string) => [words, without(words, OPENING)];
  const closed = [whole, ...CLOSING.map((extra) => without(whole, extra))].flatMap(open);
  const plain = [...closed, ...closed.flatMap((words) => SIMPLEST.map((extra) => without(words, extra))).flatMap((words) => [words, ...CLOSING.map((extra) => without(words, extra))]).flatMap(open)];
  // "Pieces of 3/4 m, how many?" does not count the pieces.
  const counts = !/much (?:is )?$/.test(whole);
  for (const words of plain) {
    const found = find(words, (kind) => kind !== "compare" && (kind !== "parts" || counts));
    if (found) return found;
  }
  // "Share 1/2 each": every one of them has 1/2.
  const given = /(?:share|divide) [AN] each (?:much|which) /.test(whole);
  return open(given ? whole : without(whole, EACH)).map((words) => find(words, (kind) => kind === "divide")).find(Boolean)
    ?? open(without(whole, LEFT)).map((words) => find(words, (kind) => kind === "subtract")).find(Boolean);
}

/* --------------------------------------------------------- the question */

const problemOf = (problem: Problem): Reading => ({ problem });
const trouble = (reason: Trouble): Reading => ({ problem: null, trouble: reason });

function make(gathered: readonly Piece[]): Reading {
  const pieces = tidy(gathered);
  const amounts = pieces.filter(isAmount);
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
  const turned = order === "turned" || (order === "by the word" && pieces.some(({ is }) => is === "less")) || (order === "bigger first" && compare(amounts[0].value, amounts[1].value) < 0);
  const [one, two] = turned ? [amounts[1], amounts[0]] : amounts;
  const a = one.value;

  if (kind === "name" || kind === "rename" || kind === "wholes") {
    if (!one.written) return trouble(blank ? "no-name" : "no-fraction");
    if (a.n === 0) return trouble("not-yet");
    if (kind === "wholes") return a.n > a.d && !one.mixed ? problemOf({ kind: "name", a }) : trouble("words");
    // "3/4 is equal to what?" wants another name, but not which one.
    if (kind === "name" && pieces.some(({ is }) => is === "equal")) return trouble("words");
    if (kind === "name" || !blank) return problemOf({ kind, a });
    if (blank.d === 0) return trouble("zero");
    const fits = Number.isInteger((a.n * blank.d) / a.d) && (blank.d % a.d === 0 || a.d % blank.d === 0);
    // Writing a mixed number as one fraction to ask this would give the answer away.
    return fits && !one.mixed ? problemOf({ kind, a, d: blank.d }) : trouble("no-name");
  }

  const b = two.value;
  if (kind === "divide" && b.n === 0) return trouble("zero");
  if (a.n === 0 || b.n === 0) return trouble("not-yet");
  if (kind !== "divide" && !one.written && !two.written) return trouble("no-fraction");
  // "How much is 1/5 more than 2/5?" adds.
  if (kind === "subtract" && compare(a, b) < 0) return trouble(order === "by the word" ? "words" : "below-zero");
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
  if (words.some((word) => /[.,]\d/.test(word))) return trouble("not-yet");
  const tokens = understand(words);
  if (!tokens) return trouble("words");
  const tries = (["never", "always", "last"] as const).flatMap((by) => [false, true].map((and) => make(gather(tokens, by, and))));
  const readings = tries.flatMap(({ problem }) => problem ?? []);
  if (readings.some((other) => !sameProblem(other, readings[0]))) return trouble("words");
  return tries.find(({ problem }) => problem) ?? tries.find((reading) => reading.trouble !== "words" && reading.trouble !== "too-many") ?? tries.at(-1)!;
}
