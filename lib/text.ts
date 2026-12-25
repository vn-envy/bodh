export const LANGUAGES = ["hi", "en"] as const;
export type Language = (typeof LANGUAGES)[number];

/** Every word a child sees exists in Hindi and English, side by side. */
export type Text = Readonly<Record<Language, string>>;

export const t = (hi: string, en: string): Text => ({ hi, en });

export const SPEECH_LOCALE: Record<Language, string> = { hi: "hi-IN", en: "en-IN" };

export function isLanguage(value: unknown): value is Language {
  return value === "hi" || value === "en";
}
