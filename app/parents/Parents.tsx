"use client";

import Link from "next/link";
import { useState } from "react";
import { IDEAS } from "../../lib/ideas";
import { MARBLE, PATH } from "../../lib/path";
import { GAPS, NO_PROGRESS, RIGHT_TO_LEARN, isLearned, of } from "../../lib/progress";
import { t } from "../../lib/text";
import { Top } from "../ui/Top";
import { useLanguage } from "../ui/language";
import { clearProgress, useProgress, useReady } from "../ui/progress";

export function Parents() {
  const { language, say } = useLanguage();
  const ready = useReady();
  const saved = useProgress();
  const progress = ready ? saved : NO_PROGRESS;
  const [asking, setAsking] = useState(false);
  const learned = PATH.filter(({ id }) => isLearned(progress, id));
  const started = PATH.some(({ id }) => of(progress, id).asked > 0) || progress.question !== null;
  const day = (time: number) => new Intl.DateTimeFormat(language === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "long" }).format(time);

  return (
    <>
      <Top here="parents" />
      <main className="page parents" id="main">
        <h1>{say(t("माता-पिता के लिए", "For parents"))}</h1>
        <p>{say(t(
          "Bodh भिन्न (fractions) सिखाता है: कक्षा 3 से 7 का वह हिस्सा जहाँ बहुत से बच्चे नियम तो याद कर लेते हैं, पर समझते नहीं। यहाँ 16 छोटी बातें हैं। हर बात उससे आसान बातों से बनती है।",
          "Bodh teaches fractions, the part of Classes 3 to 7 where many children learn the rules without the meaning. There are 16 small ideas. Each one is built from simpler ones.",
        ))}</p>

        <h2>{say(t("हर बात के तीन कदम", "Three steps for every idea"))}</h2>
        <ol className="plain">
          <li><strong>{say(t("बनाओ।", "Build."))}</strong> {say(t("बच्चा 3D पट्टी को काटता, रखता और नापता है।", "The child cuts, moves and measures 3D blocks."))}</li>
          <li><strong>{say(t("समझो।", "Why."))}</strong> {say(t("वही पट्टी दिखाती है कि बात क्यों सही है।", "The same blocks show why it is true."))}</li>
          <li><strong>{say(t("करो।", "Practise."))}</strong> {say(t(`नए-नए सवाल। ${RIGHT_TO_LEARN} सही होने पर बात सीख ली मानी जाती है।`, `Fresh questions every time. ${RIGHT_TO_LEARN} right answers and the idea is learned.`))}</li>
        </ol>
        <p>{say(t(
          `सीखी हुई बात ${GAPS.join(", ")} दिन बाद फिर पूछी जाती है। याद रहना ही असली सीखना है।`,
          `A learned idea comes back after ${GAPS.join(", ")} days. Remembering it is the real test.`,
        ))}</p>

        <h2>{say(t("अब तक", "So far"))}</h2>
        {learned.length === 0
          ? <p>{say(t("इस फ़ोन या कंप्यूटर पर अभी कोई बात पूरी नहीं हुई है।", "No idea has been finished on this device yet."))}</p>
          : (
            <ul className="plain">
              {learned.map(({ id }) => <li key={id}><strong>{say(IDEAS[id].gist)}</strong> <small>{say(t(`अगली बार: ${day(of(progress, id).due!)}`, `Comes back: ${day(of(progress, id).due!)}`))}</small></li>)}
            </ul>
          )}

        <h2>{say(t("पढ़ाई का क्रम और NCERT", "The order, and NCERT"))}</h2>
        <p>{say(t(
          "क्रम Marble Skill Taxonomy से आता है। यह खुला नक्शा बताता है कि कौन-सी बात किस बात पर टिकी है, और NCERT के सीखने के प्रतिफल से जुड़ा है। नीचे के कोड वही NCERT संदर्भ हैं।",
          "The order comes from the Marble Skill Taxonomy, an open map of which idea rests on which, linked to NCERT learning outcomes. The codes below are those NCERT references.",
        ))}</p>
        <div className="wide">
          <table>
            <thead><tr><th scope="col">{say(t("बात", "Idea"))}</th><th scope="col">{say(t("इससे बनी", "Built from"))}</th><th scope="col">{say(t("उम्र", "Age"))}</th><th scope="col">NCERT</th></tr></thead>
            <tbody>
              {PATH.map(({ id, buildsOn, topics }, index) => (
                <tr key={id}>
                  <th scope="row">{index + 1}. <Link href={`/learn/${id}`}>{say(IDEAS[id].title)}</Link></th>
                  <td>{buildsOn.map((base) => say(IDEAS[base].title)).join(", ") || "—"}</td>
                  <td>{Math.min(...topics.map(({ ages }) => ages[0]))}–{Math.max(...topics.map(({ ages }) => ages[1]))}</td>
                  <td>{[...new Set(topics.flatMap(({ ncert }) => ncert))].map((code) => <code key={code}>{code.replace("IN-NCERT-", "")}</code>)}{topics.every(({ ncert }) => ncert.length === 0) && "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small">Marble Skill Taxonomy <a href={`${MARBLE.repository}/tree/${MARBLE.commit}`}>{MARBLE.commit.slice(0, 7)}</a> · {MARBLE.databaseLicense} · {MARBLE.contentLicense}</p>

        <h2>{say(t("आपके बच्चे की जानकारी", "Your child's information"))}</h2>
        <p>{say(t(
          "खाता नहीं बनता, विज्ञापन नहीं हैं, और बच्चे पर नज़र नहीं रखी जाती। सीखी हुई बातें सिर्फ़ इसी डिवाइस पर रहती हैं। अगर बच्चा सवाल की फ़ोटो लेता है या शब्दों वाला सवाल लिखता है, तो सिर्फ़ वही एक सवाल पढ़ने के लिए OpenAI को भेजा जाता है। Bodh उसे सहेजता नहीं।",
          "There is no account, no advertising and no tracking. What your child has learned stays on this device only. If your child takes a photo of a question, or types one in words, that single question is sent to OpenAI to be read. Bodh does not store it.",
        ))}</p>
        {started && (asking ? (
          <div className="does does-pair">
            <button className="quiet-button" type="button" onClick={() => setAsking(false)}>{say(t("रहने दो", "Keep it"))}</button>
            <button className="main-button" type="button" onClick={() => { clearProgress(); setAsking(false); }}>{say(t("हाँ, सब मिटाओ", "Yes, erase everything"))}</button>
          </div>
        ) : <button className="quiet-button" type="button" onClick={() => setAsking(true)}>{say(t("इस डिवाइस से प्रगति मिटाओ", "Erase progress on this device"))}</button>)}
      </main>
    </>
  );
}
