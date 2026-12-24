import type { Language } from "./text.ts";

const ENGLISH: Record<number, readonly [string, string]> = {
  2: ["half", "halves"], 3: ["third", "thirds"], 4: ["quarter", "quarters"], 5: ["fifth", "fifths"], 6: ["sixth", "sixths"], 7: ["seventh", "sevenths"],
  8: ["eighth", "eighths"], 9: ["ninth", "ninths"], 10: ["tenth", "tenths"], 12: ["twelfth", "twelfths"],
};
const SIGNS: Record<Language, Record<string, string>> = {
  hi: { "+": " जमा ", "−": " घटा ", "×": " गुणा ", "÷": " भाग ", "=": " बराबर ", "?": "?" },
  en: { "+": " plus ", "−": " minus ", "×": " times ", "÷": " divided by ", "=": " equals ", "?": "?" },
};

/** What a voice should read: "3/4" is "3 बटा 4" or "3 quarters", never "3 slash 4", and every sign is said in words. */
export function spoken(text: string, language: Language) {
  return text
    .replace(/((?:\d+ )?\d+(?:\/\d+)?) ([<>]) ((?:\d+ )?\d+(?:\/\d+)?)/g, (_, a: string, sign: string, b: string) => (language === "hi"
      ? `${a}, ${b} से ${sign === ">" ? "ज़्यादा" : "कम"} है`
      : `${a} is ${sign === ">" ? "more" : "less"} than ${b}`))
    .replace(/\?(?= ×)/g, language === "hi" ? "ख़ाली जगह" : "blank")
    .replace(/(\d+) (\d+)\/(\d+)/g, (_, whole: string, n: string, d: string) => `${whole} ${language === "hi" ? "सही" : "and"} ${n}/${d}`)
    .replace(/\?\/(\d+)/g, (_, d: string) => (language === "hi" ? `कितने बटा ${d}` : `how many ${ENGLISH[Number(d)]?.[1] ?? `over ${d}`}`))
    .replace(/(\d+)\/(\d+)/g, (_, n: string, d: string) => {
      if (language === "hi") return `${n} बटा ${d}`;
      const names = ENGLISH[Number(d)];
      return names ? `${n} ${names[n === "1" ? 0 : 1]}` : `${n} over ${d}`;
    })
    .replace(/[+−×÷=]/g, (sign) => SIGNS[language][sign])
    .replace(/\s+/g, " ")
    .trim();
}
