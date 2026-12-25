"use client";

import Link from "next/link";
import { readQuestion } from "../lib/ask";
import { IDEAS } from "../lib/ideas";
import { IDEA_IDS, stepOf, type IdeaId } from "../lib/path";
import { ideaFor } from "../lib/problem";
import { NO_PROGRESS, isLearned, nextIdea, of, reviewQueue } from "../lib/progress";
import { t } from "../lib/text";
import { FlatStage } from "./blocks/FlatStage";
import { AskBox } from "./ui/AskBox";
import { MathText } from "./ui/MathText";
import { Top } from "./ui/Top";
import { useLanguage } from "./ui/language";
import { useNow, useProgress, useReady } from "./ui/progress";

const LEVELS = [
  t("हिस्से बनाओ", "Make parts"),
  t("हिस्से गिनो", "Count parts"),
  t("हिस्से जोड़ो", "Put parts together"),
  t("हिस्से बाँटो", "Share parts out"),
];

function IdeaCard({ id, state }: { id: IdeaId; state: "learned" | "next" | "ahead" }) {
  const { say } = useLanguage();
  const base = stepOf(id).buildsOn;
  return (
    <li className={`idea idea-${state}`}>
      <Link href={`/learn/${id}`}>
        <FlatStage scene={IDEAS[id].cover} named />
        <strong><span>{IDEA_IDS.indexOf(id) + 1}</span> {say(IDEAS[id].title)}</strong>
        {base.length > 0 && <small>{say(base.length > 1 ? t("इनसे बना: ", "Built from: ") : t("इससे बना: ", "Built from: "))}{base.map((other) => say(IDEAS[other].title)).join(" · ")}</small>}
        {state === "learned" && <em>{say(t("सीख लिया", "Learned"))}</em>}
      </Link>
    </li>
  );
}

export function Home() {
  const { say } = useLanguage();
  const ready = useReady();
  const saved = useProgress();
  const now = useNow();
  const progress = ready ? saved : NO_PROGRESS;
  const problem = progress.question ? readQuestion(progress.question).problem : null;
  const goal = problem ? ideaFor(problem) : undefined;
  const next = nextIdea(progress, goal);
  const started = IDEA_IDS.some((id) => of(progress, id).asked > 0);
  const due = reviewQueue(progress, now);
  const target = next ?? nextIdea(progress);

  return (
    <>
      <Top />
      <main className="home" id="main">
        <section className="hero">
          <div>
            <h1>{say(started && target
              ? t(`आगे: ${IDEAS[target].title.hi}`, `Next: ${IDEAS[target].title.en}`)
              : target ? t("भिन्न सीखो, एक बार में एक बात।", "Fractions, one idea at a time.") : t("पूरा रास्ता तुम्हारा है!", "The whole path is yours!"))}</h1>
            <p>{say(started && target ? IDEAS[target].gist : t("आधे से शुरू करो। हर नई बात पिछली बात से बनती है।", "Start with half. Every new idea is built from the one before it."))}</p>
            {target && <Link className="main-button" href={`/learn/${target}`}>{say(started ? t("शुरू करो", "Start") : t("आधे से शुरू करो", "Start with half"))}</Link>}
          </div>
          {target && <Link className="hero-picture" href={`/learn/${target}`} tabIndex={-1} aria-hidden="true"><FlatStage scene={IDEAS[target].cover} named /></Link>}
        </section>

        {due.length > 0 && (
          <section className="note">
            <p>{say(t("क्या यह अब भी याद है? झटपट देखते हैं।", "Do you still remember? Let's see quickly."))}</p>
            <Link className="main-button" href="/review">{say(t(`${due.length} सवाल दोहराओ`, `Review ${due.length} question${due.length === 1 ? "" : "s"}`))}</Link>
          </section>
        )}

        <section className="ask-home" aria-labelledby="ask-title">
          <h2 id="ask-title">{say(problem ? t("तुम्हारा सवाल", "Your question") : t("कोई सवाल मुश्किल लग रहा है?", "Stuck on a question?"))}</h2>
          {problem
            ? <Link className="own-question" href="/ask"><MathText>{progress.question!}</MathText></Link>
            : <p>{say(t("उसे यहाँ लिखो। Bodh बताएगा कि पहले कौन-सी आसान बात सीखनी है।", "Type it here. Bodh will show which simpler idea to learn first."))}</p>}
          {!problem && <AskBox />}
        </section>

        <section aria-labelledby="path-title">
          <h2 id="path-title">{say(t("पूरा रास्ता", "The whole path"))}</h2>
          {LEVELS.map((name, level) => (
            <div className="level" key={level}>
              <h3>{say(name)}</h3>
              <ol>
                {IDEA_IDS.slice(level * 4, level * 4 + 4).map((id) => <IdeaCard id={id} state={isLearned(progress, id) ? "learned" : id === target ? "next" : "ahead"} key={id} />)}
              </ol>
            </div>
          ))}
        </section>
      </main>
    </>
  );
}
