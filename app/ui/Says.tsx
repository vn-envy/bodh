"use client";

import { useEffect, useRef } from "react";
import type { Text } from "../../lib/text";
import { Listen } from "./Listen";
import { MathText } from "./MathText";
import { useLanguage } from "./language";

/** When a screen, or its sentence, is replaced, the heading takes the focus that would be lost, so it is read out and in view. */
export function useArrival<Heading extends HTMLElement>(sentence?: string) {
  const heading = useRef<Heading>(null);
  useEffect(() => {
    if (!document.activeElement || document.activeElement === document.body) heading.current?.focus({ preventScroll: true });
  }, [sentence]);
  return heading;
}

/** The one sentence this moment is about, with its Listen button. A new sentence is read out and brought into view. */
export function Says({ text, clip }: { text: Text; clip?: string }) {
  const { say } = useLanguage();
  const sentence = say(text);
  const heading = useArrival<HTMLHeadingElement>(sentence);
  useEffect(() => {
    // Newer browsers return a promise here, which React would take for a clean-up.
    heading.current?.scrollIntoView({ block: "nearest" });
  }, [heading, sentence]);
  return (
    <div className="says">
      <h2 aria-live="polite" tabIndex={-1} ref={heading}><MathText>{sentence}</MathText></h2>
      <Listen text={text} clip={clip} key={sentence} />
    </div>
  );
}
