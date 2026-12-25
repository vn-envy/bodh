"use client";

import Link from "next/link";
import { useState } from "react";
import { IDEAS } from "../../lib/ideas";
import type { IdeaId } from "../../lib/path";
import { practice } from "../../lib/practice";
import { of, reviewQueue, reviewed } from "../../lib/progress";
import { t, type Text } from "../../lib/text";
import { Bodh } from "../ui/Bodh";
import { Exercise } from "../ui/Exercise";
import { useArrival } from "../ui/Says";
import { LanguageSwitch } from "../ui/Top";
import { useLanguage } from "../ui/language";
import { update, useNow, useProgress, useReady } from "../ui/progress";

function Ending({ pose, say: line, children }: { pose: "listen" | "celebrate"; say: Text; children: React.ReactNode }) {
  const { say } = useLanguage();
  const heading = useArrival<HTMLHeadingElement>();
  return (
    <section className="moment done">
      <Bodh pose={pose} size={120} />
      <h2 tabIndex={-1} ref={heading}>{say(line)}</h2>
      <div className="does">{children}</div>
    </section>
  );
}

function Round({ now: started }: { now: number }) {
  const { say } = useLanguage();
  const progress = useProgress();
  // The list is fixed when the round starts, so answering does not reshuffle it.
  const [queue] = useState<readonly Readonly<{ id: IdeaId; seed: number }>[]>(() => reviewQueue(progress, started).map((id) => ({ id, seed: of(progress, id).asked })));
  const [turn, setTurn] = useState(0);
  const [forgotten, setForgotten] = useState<readonly IdeaId[]>([]);
  const now = queue[turn];
  if (queue.length === 0) {
    return (
      <Ending pose="listen" say={t("आज दोहराने को कुछ नहीं है।", "Nothing to review today.")}>
        <Link className="main-button" href="/">{say(t("घर चलो", "Go home"))}</Link>
      </Ending>
    );
  }
  if (!now) {
    return (
      <Ending pose="celebrate" say={forgotten.length === 0 ? t("सब याद है!", "You remembered everything!") : t("दोहरा लिया। कुछ बातें कल फिर आएँगी।", "Done. A few will come back tomorrow.")}>
          {forgotten[0] && <Link className="main-button" href={`/learn/${forgotten[0]}`}>{say(t(`फिर से देखो: ${IDEAS[forgotten[0]].title.hi}`, `Look again: ${IDEAS[forgotten[0]].title.en}`))}</Link>}
          <Link className={forgotten[0] ? "quiet-button" : "main-button"} href="/">{say(t("घर चलो", "Go home"))}</Link>
      </Ending>
    );
  }
  return (
    <>
      <p className="dots" role="img" aria-label={`${turn + 1} / ${queue.length}`}>
        {queue.map((_, index) => <i className={index < turn ? "dot dot-full" : "dot"} key={index} />)}
      </p>
      <Exercise
        question={practice(now.id, now.seed)}
        turn={now.seed}
        nextLabel={t("आगे", "Next")}
        onAnswered={(right) => {
          update((progress) => reviewed(progress, now.id, right, Date.now()));
          if (!right) setForgotten((before) => [...before, now.id]);
        }}
        onNext={() => setTurn(turn + 1)}
        key={turn}
      />
    </>
  );
}

export function Review() {
  const { say } = useLanguage();
  const ready = useReady();
  const now = useNow();
  return (
    <main className="lesson" id="main">
      <header className="lesson-top">
        <Link className="close" href="/" aria-label={say(t("बंद करो", "Close"))}>×</Link>
        <h1>{say(t("याद है?", "Remember?"))}</h1>
        <LanguageSwitch />
      </header>
      {ready && now > 0 && <Round now={now} />}
    </main>
  );
}
