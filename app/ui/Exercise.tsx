"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Block, Scene } from "../../lib/blocks";
import { mark, type Mark, type Question, type Reply } from "../../lib/lesson";
import { t } from "../../lib/text";
import { Stage } from "../blocks/Stage";
import { AnswerPad } from "./AnswerPad";
import { Bodh } from "./Bodh";
import { MathText } from "./MathText";
import { Says } from "./Says";
import { useLanguage } from "./language";
import { useUnhurried } from "./unhurried";

const PRAISE = [t("हाँ, बिल्कुल!", "Yes, exactly!"), t("सही!", "Right!"), t("वाह, तुमने कर लिया!", "You did it!")];
const lifted = (block: Block): Block => ({ ...block, tone: "pick", at: [block.at[0], block.at[1] + 0.8, block.at[2]] });

/**
 * One question, start to finish: answer, see whether it is right, and watch the
 * same numbers in blocks, step by step after a miss.
 */
export function Exercise({ question, turn, nextLabel, onAnswered, onNext }: {
  question: Question;
  /** Changes with every question; picks the words of praise. */
  turn: number;
  nextLabel?: ReturnType<typeof t>;
  onAnswered: (right: boolean) => void;
  onNext: () => void;
}) {
  const { say } = useLanguage();
  const [taken, setTaken] = useState<readonly string[]>([]);
  const [result, setResult] = useState<Mark | null>(null);
  const [step, setStep] = useState(0);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const unhurried = useUnhurried(`${result?.right}/${result?.almost}/${step}`);
  const { answer, show } = question;
  const settled = result !== null && !result.almost;
  const missed = settled && !result.right;
  // A miss is worked through from the start. A right answer to a question in words still ends on the blocks.
  const shown = missed ? show[step] : settled && !question.scene ? show[show.length - 1] : null;
  const tapping = answer.kind === "take" || answer.kind === "spot";

  useEffect(() => {
    if (result) messageRef.current?.focus({ preventScroll: true });
  }, [result]);

  const reply = (value: Reply) => {
    const next = mark(question, value);
    setResult(next);
    if (!next.almost) onAnswered(next.right);
  };
  const tap = (action: string) => setTaken((before) => answer.kind === "spot" ? [action] : before.includes(action) ? before.filter((one) => one !== action) : [...before, action]);

  const scene = useMemo<Scene | undefined>(() => {
    if (shown) return shown.scene;
    if (!question.scene || taken.length === 0) return question.scene;
    return { ...question.scene, blocks: question.scene.blocks.map((block) => block.tap && taken.includes(block.tap) ? lifted(block) : block) };
  }, [shown, question.scene, taken]);

  return (
    <section className="moment">
      <Says text={shown?.say ?? question.ask} />
      {scene ? <Stage scene={scene} onTap={tapping && !settled ? tap : undefined} picked={tapping && !settled ? taken : undefined} /> : <div className="stage-gap" />}
      <div className="does">
        {result && (
          <p className={`verdict ${result.right ? "verdict-right" : "verdict-not-yet"}`} role="status" tabIndex={-1} ref={messageRef}>
            <Bodh pose={result.right ? "celebrate" : "guide"} size={56} />
            <span><MathText>{say(result.right ? PRAISE[turn % PRAISE.length]
              : result.almost ? t("मात्रा सही है। अब इसे और छोटी संख्याओं में लिखो।", "Right amount. Now write it with smaller numbers.")
                : result.say ?? t("अभी नहीं। चलो पट्टी से देखें।", "Not yet. Let's look with blocks."))}</MathText></span>
          </p>
        )}
        {!settled && answer.kind === "amount" && <AnswerPad shape={answer.boxes} onAnswer={reply} />}
        {!settled && answer.kind === "choice" && (
          <div className="choices">
            {answer.options.map((option) => <button type="button" onClick={unhurried(() => reply(option.id))} key={option.id}><MathText>{say(option.label)}</MathText></button>)}
          </div>
        )}
        {!settled && tapping && (
          <button className="main-button" type="button" disabled={taken.length === 0} onClick={unhurried(() => reply(answer.kind === "spot" ? taken[0] : taken.length))}>{say(t("जाँचो", "Check"))}</button>
        )}
        {settled && (missed && step < show.length - 1
          ? <button className="main-button" type="button" onClick={unhurried(() => setStep(step + 1))}>{say(t("आगे", "Next"))}</button>
          : <button className="main-button" type="button" onClick={unhurried(onNext)}>{say(nextLabel ?? (missed ? t("नया सवाल", "Try a new one") : t("अगला सवाल", "Next question")))}</button>)}
      </div>
    </section>
  );
}
