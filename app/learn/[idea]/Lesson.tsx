"use client";

import Link from "next/link";
import { useState } from "react";
import { readQuestion } from "../../../lib/ask";
import { IDEAS } from "../../../lib/ideas";
import { IDEA_IDS, stepOf, type IdeaId } from "../../../lib/path";
import { practice } from "../../../lib/practice";
import { ideaFor } from "../../../lib/problem";
import { RIGHT_TO_LEARN, answered, isDue, isLearned, nextIdea, of } from "../../../lib/progress";
import { t } from "../../../lib/text";
import { Stage } from "../../blocks/Stage";
import { Bodh } from "../../ui/Bodh";
import { Exercise } from "../../ui/Exercise";
import { MathText } from "../../ui/MathText";
import { Says, useArrival } from "../../ui/Says";
import { LanguageSwitch } from "../../ui/Top";
import { useLanguage } from "../../ui/language";
import { update, useNow, useProgress } from "../../ui/progress";
import { useUnhurried } from "../../ui/unhurried";

type Part = "build" | "why" | "practise" | "done";
const PARTS = [["build", t("बनाओ", "Build")], ["why", t("समझो", "Why")], ["practise", t("करो", "Practise")]] as const;

function BuildPart({ id, onDone }: { id: IdeaId; onDone: () => void }) {
  const { say } = useLanguage();
  const { build } = IDEAS[id];
  const [state, setState] = useState<unknown>(build.start);
  const view = build.view(state);
  // Within one step a child may tap several blocks quickly; a new sentence is a new step.
  const unhurried = useUnhurried(view.say.en);
  const act = (action: string) => unhurried(() => setState((before: unknown) => build.act(before, action)));
  return (
    <section className="moment">
      <Says text={view.say} />
      <Stage scene={view.scene} onTap={view.done ? undefined : (action) => act(action)()} />
      <div className="does">
        {view.done
          ? <button className="main-button" type="button" onClick={unhurried(onDone)}>{say(t("ऐसा क्यों?", "Why does it work?"))}</button>
          : view.actions?.map((action) => <button className="main-button" type="button" onClick={act(action.act)} key={action.act}><MathText>{say(action.label)}</MathText></button>)}
      </div>
    </section>
  );
}

function WhyPart({ id, onDone }: { id: IdeaId; onDone: () => void }) {
  const { say } = useLanguage();
  const { why } = IDEAS[id];
  const [step, setStep] = useState(0);
  const unhurried = useUnhurried(step);
  return (
    <section className="moment">
      <Says text={why[step].say} clip={`${id}/${step}`} />
      <Stage scene={why[step].scene} />
      <div className="does does-pair">
        {step > 0 && <button className="quiet-button" type="button" onClick={unhurried(() => setStep(step - 1))}>{say(t("पीछे", "Back"))}</button>}
        <button className="main-button" type="button" onClick={unhurried(() => (step < why.length - 1 ? setStep(step + 1) : onDone()))}>
          {say(step < why.length - 1 ? t("आगे", "Next") : t("अब तुम करो", "Your turn"))}
        </button>
      </div>
    </section>
  );
}

function PractisePart({ id, onDone, onRebuild }: { id: IdeaId; onDone: () => void; onRebuild: () => void }) {
  const { say } = useLanguage();
  const progress = useProgress();
  const [seed, setSeed] = useState(() => of(progress, id).asked);
  // A child who left half way carries on from the dots they had; practising again starts afresh.
  const [here, setHere] = useState(() => (isLearned(progress, id) ? 0 : of(progress, id).right));
  const [misses, setMisses] = useState(0);
  const [question, setQuestion] = useState(() => practice(id, seed));
  const base = stepOf(id).buildsOn.at(-1);
  const stuck = misses >= 2;

  const next = () => {
    if (here >= RIGHT_TO_LEARN) return onDone();
    setSeed(seed + 1);
    setQuestion(practice(id, seed + 1));
  };

  return (
    <>
      <p className="dots" role="img" aria-label={say(t(`${RIGHT_TO_LEARN} में से ${here} सही`, `${here} of ${RIGHT_TO_LEARN} right`))}>
        {Array.from({ length: RIGHT_TO_LEARN }, (_, index) => <i className={index < here ? "dot dot-full" : "dot"} key={index} />)}
      </p>
      <Exercise
        question={question}
        turn={seed}
        nextLabel={here >= RIGHT_TO_LEARN ? t("पूरा हुआ", "Finish") : undefined}
        onAnswered={(right) => {
          update((before) => answered(before, id, right, Date.now()));
          setHere((count) => (right ? count + 1 : count));
          setMisses((count) => (right ? 0 : count + 1));
        }}
        onNext={next}
        key={seed}
      />
      {stuck && (
        <aside className="help">
          <p>{say(t("मुश्किल लग रहा है? एक कदम पीछे जाना भी आगे बढ़ना है।", "Feeling stuck? One step back is still a step forward."))}</p>
          <button className="quiet-button" type="button" onClick={onRebuild}>{say(t("फिर से बनाओ", "Build it again"))}</button>
          {base && <Link className="quiet-button" href={`/learn/${base}`}>{say(IDEAS[base].title)}</Link>}
        </aside>
      )}
    </>
  );
}

function DonePart({ id }: { id: IdeaId }) {
  const { say } = useLanguage();
  const progress = useProgress();
  const asked = progress.question ? readQuestion(progress.question).problem : null;
  const goal = asked ? ideaFor(asked) : undefined;
  const next = nextIdea(progress, goal);
  const now = useNow();
  const heading = useArrival<HTMLHeadingElement>();
  return (
    <section className="moment done">
      <Bodh pose="celebrate" size={120} />
      <h2 tabIndex={-1} ref={heading}>{say(t(`“${IDEAS[id].title.hi}” अब तुम्हारा है।`, `“${IDEAS[id].title.en}” is yours now.`))}</h2>
      <p className="gist"><MathText>{say(IDEAS[id].gist)}</MathText></p>
      {of(progress, id).gap === 0 && !isDue(progress, id, now) && <p className="small">{say(t("Bodh कल इसे एक बार फिर पूछेगा, ताकि यह याद रहे।", "Bodh will ask about it again tomorrow, so it stays."))}</p>}
      <div className="does">
        {asked && !next && <Link className="main-button" href="/ask">{say(t("अब अपना सवाल हल करो", "Now solve your question"))}</Link>}
        {next && <Link className="main-button" href={`/learn/${next}`}>{say(t(`आगे: ${IDEAS[next].title.hi}`, `Next: ${IDEAS[next].title.en}`))}</Link>}
        <Link className="quiet-button" href="/">{say(t("सारे कदम देखो", "See the whole path"))}</Link>
      </div>
    </section>
  );
}

export function Lesson({ id }: { id: IdeaId }) {
  const { say } = useLanguage();
  const progress = useProgress();
  const [part, setPart] = useState<Part>("build");
  const at = part === "done" ? PARTS.length : PARTS.findIndex(([name]) => name === part);
  return (
    <main className="lesson" id="main">
      <header className="lesson-top">
        <Link className="close" href="/" aria-label={say(t("बंद करो", "Close"))}>×</Link>
        <h1><span>{IDEA_IDS.indexOf(id) + 1}</span> {say(IDEAS[id].title)}</h1>
        <LanguageSwitch />
        <ol className="parts">
          {PARTS.map(([name, label], index) => (
            <li className={index < at ? "part-past" : undefined} aria-current={name === part ? "step" : undefined} key={name}>
              {/* The first time through, the parts come in order. After that they are all open. */}
              <button type="button" disabled={index > at && of(progress, id).asked === 0} onClick={() => setPart(name)}>{say(label)}</button>
            </li>
          ))}
        </ol>
      </header>
      {part === "build" && <BuildPart id={id} onDone={() => setPart("why")} />}
      {part === "why" && <WhyPart id={id} onDone={() => setPart("practise")} />}
      {part === "practise" && <PractisePart id={id} onDone={() => setPart("done")} onRebuild={() => setPart("build")} />}
      {part === "done" && <DonePart id={id} />}
    </main>
  );
}
