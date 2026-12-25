"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { readQuestion } from "../../lib/ask";
import { IDEAS } from "../../lib/ideas";
import { questionFrom } from "../../lib/own-question";
import { routeTo } from "../../lib/path";
import { asked, ideaFor } from "../../lib/problem";
import { NO_PROGRESS, isLearned } from "../../lib/progress";
import { t, type Text } from "../../lib/text";
import { AskBox } from "../ui/AskBox";
import { Bodh } from "../ui/Bodh";
import { Exercise } from "../ui/Exercise";
import { MathText } from "../ui/MathText";
import { useArrival } from "../ui/Says";
import { Top } from "../ui/Top";
import { useLanguage } from "../ui/language";
import { update, useProgress, useReady } from "../ui/progress";

function Heading({ text, className }: { text: Text; className?: string }) {
  const { say } = useLanguage();
  const heading = useArrival<HTMLHeadingElement>();
  return <h1 className={className} tabIndex={-1} ref={heading}><MathText>{say(text)}</MathText></h1>;
}

function Solved() {
  const { say } = useLanguage();
  return (
    <>
      <Top />
      <main className="page done" id="main">
        <Bodh pose="celebrate" size={120} />
        <Heading text={t("तुमने अपना सवाल ख़ुद हल किया!", "You solved your own question!")} />
        <div className="does">
          <Link className="main-button" href="/">{say(t("घर चलो", "Go home"))}</Link>
        </div>
      </main>
    </>
  );
}

/** The child's own question: what it stands on, and then the question itself. */
export function Ask() {
  const { say } = useLanguage();
  const ready = useReady();
  const saved = useProgress();
  const progress = ready ? saved : NO_PROGRESS;
  const problem = useMemo(() => (progress.question ? readQuestion(progress.question).problem : null), [progress.question]);
  const [stage, setStage] = useState<"route" | "solve" | "solved">("route");
  const [turn, setTurn] = useState(0);
  const [right, setRight] = useState(false);
  const forget = () => update((before) => ({ ...before, question: null }));

  if (stage === "solved") return <Solved />;

  if (!problem) {
    return (
      <>
        <Top />
        <main className="page" id="main">
          <Heading text={t("अपना सवाल लिखो", "Type your question")} />
          <p>{say(t("जैसे 5/6 + 1/4, या “20 का 3/4”", "Like 5/6 + 1/4, or “3/4 of 20”"))}</p>
          <AskBox start={progress.question ?? ""} key={progress.question ?? ""} />
        </main>
      </>
    );
  }

  const goal = ideaFor(problem);
  const route = routeTo(goal);
  const left = route.filter((id) => !isLearned(progress, id));

  if (stage === "solve") {
    return (
      <>
        <Top />
        <main className="lesson" id="main">
          <Exercise
            question={questionFrom(problem)}
            turn={turn}
            nextLabel={right ? t("पूरा हुआ", "Finish") : t("अब फिर से करो", "Now try it again")}
            onAnswered={setRight}
            onNext={() => {
              if (!right) return setTurn(turn + 1);
              setStage("solved");
              forget();
            }}
            key={turn}
          />
        </main>
      </>
    );
  }

  return (
    <>
      <Top />
      <main className="page" id="main">
        <p className="small">{say(t("तुम्हारा सवाल", "Your question"))}</p>
        <Heading className="own-question" text={asked(problem)} />
        {left.length > 0 ? (
          <>
            <p>{say(left.length === 1
              ? t(`यह सवाल “${IDEAS[goal].title.hi}” का है। इस तक पहुँचने में 1 कदम बचा है।`, `This question is about “${IDEAS[goal].title.en}”. It is 1 step away.`)
              : t(`यह सवाल “${IDEAS[goal].title.hi}” का है। इस तक पहुँचने में ${left.length} कदम बचे हैं। सबसे आसान से शुरू करो।`, `This question is about “${IDEAS[goal].title.en}”. It is ${left.length} steps away. Start with the simplest.`))}</p>
            <ol className="route">
              {route.map((id) => (
                <li className={isLearned(progress, id) ? "route-done" : id === left[0] ? "route-next" : undefined} key={id}>
                  <Link href={`/learn/${id}`}>{say(IDEAS[id].title)}</Link>
                  {isLearned(progress, id) && <span className="unseen">{say(t("सीख लिया", "Learned"))}</span>}
                </li>
              ))}
            </ol>
          </>
        ) : <p>{say(t("इसके लिए जो भी चाहिए, वह सब तुमने सीख लिया है।", "You have learned everything this needs."))}</p>}
        <div className="does">
          {left.length > 0 && <Link className="main-button" href={`/learn/${left[0]}`}>{say(t(`शुरू करो: ${IDEAS[left[0]].title.hi}`, `Start: ${IDEAS[left[0]].title.en}`))}</Link>}
          <button className={left.length > 0 ? "quiet-button" : "main-button"} type="button" onClick={() => setStage("solve")}>{say(left.length > 0 ? t("अभी हल करके देखो", "Try it now") : t("सवाल हल करो", "Solve it"))}</button>
          <button className="text-button" type="button" onClick={forget}>{say(t("दूसरा सवाल लिखो", "Type a different question"))}</button>
        </div>
      </main>
    </>
  );
}
