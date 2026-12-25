"use client";

import { useEffect, useRef, useState } from "react";
import { fraction, type Fraction } from "../../lib/fraction";
import { t } from "../../lib/text";
import { useLanguage } from "./language";
import { useUnhurried } from "./unhurried";

type Box = "whole" | "top" | "bottom";
const NAMES = { whole: t("पूरे", "Wholes"), top: t("ऊपर की संख्या", "Top number"), bottom: t("नीचे की संख्या", "Bottom number") };

function read(values: Record<Box, string>, boxes: readonly Box[]): Fraction | null {
  const [whole, top, bottom] = [values.whole, values.top, values.bottom].map((value) => value === "" ? null : Number(value));
  if (!boxes.includes("top") || (top === null && bottom === null)) return whole === null ? null : fraction(whole);
  if (top === null || !bottom) return null;
  return fraction((whole ?? 0) * bottom + top, bottom);
}

/** Write a number the way it is written on paper, with keys big enough for small fingers. */
export function AnswerPad({ shape, onAnswer }: { shape: "whole" | "fraction" | "mixed"; onAnswer: (value: Fraction) => void }) {
  const { say } = useLanguage();
  const boxes: readonly Box[] = shape === "whole" ? ["whole"] : shape === "fraction" ? ["top", "bottom"] : ["whole", "top", "bottom"];
  const [values, setValues] = useState<Record<Box, string>>({ whole: "", top: "", bottom: "" });
  const [active, setActive] = useState<Box>(shape === "mixed" ? "top" : boxes[0]);
  const inputs = useRef<Partial<Record<Box, HTMLInputElement | null>>>({});
  const answer = read(values, boxes);
  const unhurried = useUnhurried(null);

  useEffect(() => {
    // A keyboard is useful at once on a computer; on a phone the keys below are enough.
    if (window.matchMedia("(pointer: fine)").matches) inputs.current[active]?.focus({ preventScroll: true });
    // Only when the pad appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const put = (box: Box, value: string) => setValues((before) => ({ ...before, [box]: value.replace(/\D/g, "").slice(0, 5) }));
  const press = (digit: string) => put(active, values[active] + digit);
  const send = () => { if (answer) onAnswer(answer); };

  const box = (name: Box) => (
    <input
      className={active === name ? "box box-active" : "box"}
      aria-label={say(NAMES[name])}
      autoComplete="off"
      inputMode="none"
      value={values[name]}
      onChange={(event) => put(name, event.target.value)}
      onFocus={() => setActive(name)}
      ref={(element) => { inputs.current[name] = element; }}
      key={name}
    />
  );

  return (
    <form className="pad" onSubmit={(event) => { event.preventDefault(); send(); }}>
      <div className="pad-answer">
        {boxes.includes("whole") && box("whole")}
        {boxes.includes("top") && <span className="pad-fraction">{box("top")}<i aria-hidden="true" />{box("bottom")}</span>}
      </div>
      <div className="keys">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"].map((digit) => <button type="button" onClick={unhurried(() => press(digit))} key={digit}>{digit}</button>)}
        <button className="key-back" type="button" onClick={() => put(active, values[active].slice(0, -1))} aria-label={say(t("मिटाओ", "Delete"))}>⌫</button>
      </div>
      <button className="main-button" type="submit" disabled={!answer}>{say(t("जाँचो", "Check"))}</button>
    </form>
  );
}
