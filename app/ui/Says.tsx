"use client";

import { useEffect, useRef } from "react";
import type { Text } from "../../lib/text";
import { Listen } from "./Listen";
import { MathText } from "./MathText";
import { useLanguage } from "./language";

/** When a screen is replaced, its heading takes the focus that would be lost, so it is read out and in view. */
export function useArrival<Heading extends HTMLElement>() {
  const heading = useRef<Heading>(null);
  useEffect(() => {
    if (!document.activeElement || document.activeElement === document.body) heading.current?.focus({ preventScroll: true });
  }, []);
  return heading;
}

/** The one sentence this moment is about, with its Listen button. A new sentence is read out and brought into view. */
export function Says({ text, clip }: { text: Text; clip?: string }) {
  const { say } = useLanguage();
  const heading = useArrival<HTMLHeadingElement>();
  const sentence = say(text);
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
