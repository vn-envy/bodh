"use client";

import { useEffect, useSyncExternalStore } from "react";
import { isLanguage, type Language, type Text } from "../../lib/text";

const KEY = "bodh:language";
const CHANGED = "bodh:language-changed";
let chosen: Language | null = null;

function current(): Language {
  if (chosen) return chosen;
  try {
    const saved = window.localStorage.getItem(KEY);
    if (isLanguage(saved)) chosen = saved;
  } catch {
    // Storage is blocked: the choice lasts until the page closes.
  }
  return chosen ?? "hi";
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  return () => window.removeEventListener(CHANGED, onChange);
}

export function setLanguage(language: Language) {
  chosen = language;
  try {
    window.localStorage.setItem(KEY, language);
  } catch {
    // See current().
  }
  window.dispatchEvent(new Event(CHANGED));
}

export function useLanguage() {
  const language = useSyncExternalStore(subscribe, current, () => "hi" as const);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  return { language, say: (text: Text) => text[language] };
}
