"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { IDEAS } from "../../lib/ideas";
import { IDEA_IDS, MARBLE, PATH, type IdeaId } from "../../lib/path";
import { GAPS, NO_PROGRESS, RIGHT_TO_LEARN, isDue, isLearned, of } from "../../lib/progress";
import { t } from "../../lib/text";
import { Top } from "../ui/Top";
import { useLanguage } from "../ui/language";
import { clearProgress, useNow, useProgress, useReady } from "../ui/progress";

/** The classes whose NCERT books (2026-27 reprints) cover each idea. */
const NCERT_CLASS: Readonly<Record<IdeaId, string>> = {
  half: "3", "equal-parts": "3, 4", "part-of-a-group": "3, 4", "name-a-part": "4",
  "more-than-one": "5, 6", "number-line": "5, 6", "same-amount": "4, 5, 6", compare: "4, 5, 6",
  "add-same": "6", "add-different": "6", times: "7", "part-of-a-part": "7",
  "fair-share": "6", "how-many-fit": "7", "share-a-part": "7", divide: "7",
};

export function Parents() {
  const { language, say } = useLanguage();
  const ready = useReady();
  const saved = useProgress();
  const progress = ready ? saved : NO_PROGRESS;
  const now = useNow();
  const [asking, setAsking] = useState(false);
  const soFar = useRef<HTMLHeadingElement>(null);
  const settle = () => { setAsking(false); soFar.current?.focus(); };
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
          <li><strong>{say(t("करो।", "Practise."))}</strong> {say(t(`नए-नए सवाल। ${RIGHT_TO_LEARN} जवाब सही होने पर बात सीखी हुई मानी जाती है।`, `Fresh questions every time. ${RIGHT_TO_LEARN} right answers and the idea is learned.`))}</li>
        </ol>
        <p>{say(t(
          `सीखी हुई बात ${GAPS.join(", ")} दिन बाद फिर पूछी जाती है। याद रहना ही असली सीखना है।`,
          `A learned idea comes back after ${GAPS.join(", ")} days. Remembering it is the real test.`,
        ))}</p>

        <h2 tabIndex={-1} ref={soFar}>{say(t("अब तक", "So far"))}</h2>
        {learned.length === 0
          ? <p>{say(t("इस फ़ोन या कंप्यूटर पर अभी कोई बात पूरी नहीं हुई है।", "No idea has been finished on this device yet."))}</p>
          : (
            <ul className="plain">
              {learned.map(({ id }) => <li key={id}><strong>{say(IDEAS[id].gist)}</strong> <small>{say(isDue(progress, id, now) ? t("अब दोहराने का समय है", "Ready to review now") : t(`अगली बार: ${day(of(progress, id).due!)}`, `Comes back: ${day(of(progress, id).due!)}`))}</small></li>)}
            </ul>
          )}

        <h2>{say(t("स्कूल में यह कब आता है", "When school teaches this"))}</h2>
        <p>{say(t(
          "नीचे NCERT की वह कक्षा है जिसकी किताब में यह बात आती है। आखिरी बातें कक्षा 6 और 7 की हैं, इसलिए छोटे बच्चों के साथ जल्दी न करें।",
          "Below is the class whose NCERT book covers each idea. The last ideas belong to Classes 6 and 7, so there is no hurry with a younger child.",
        ))}</p>
        <table>
          <thead><tr><th scope="col">{say(t("बात", "Idea"))}</th><th scope="col">{say(t("NCERT कक्षा", "NCERT class"))}</th></tr></thead>
          <tbody>
            {IDEA_IDS.map((id, index) => (
              <tr key={id}>
                <th scope="row">{index + 1}. <Link href={`/learn/${id}`}>{say(IDEAS[id].title)}</Link></th>
                <td>{NCERT_CLASS[id]}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>{say(t(
          "बातों का क्रम Marble Skill Taxonomy से आता है। यह खुला नक्शा बताता है कि कौन-सी बात किस बात पर टिकी है।",
          "The order of the ideas comes from the Marble Skill Taxonomy, an open map of which idea rests on which.",
        ))}</p>
        <p className="small">
          <a href={`${MARBLE.repository}/tree/${MARBLE.commit}`}>Marble Skill Taxonomy (v1)</a>{" · © Generative Spark, Inc. (Marble) · "}
          <a href="https://withmarble.com">withmarble.com</a>{" · "}
          <a href="https://opendatacommons.org/licenses/odbl/1-0/">{MARBLE.databaseLicense}</a>{" · "}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/">{MARBLE.contentLicense}</a>{" · "}
          {say(t("पाठ, चित्र और सवाल Bodh के अपने हैं", "the lessons, pictures and questions are Bodh's own"))}
        </p>

        <h2>{say(t("आपके बच्चे की जानकारी", "Your child's information"))}</h2>
        <p>{say(t(
          "खाता नहीं बनता, विज्ञापन नहीं हैं, और बच्चे पर नज़र नहीं रखी जाती। सीखी हुई बातें सिर्फ़ इसी डिवाइस पर रहती हैं। अगर आप निमंत्रण से आए हैं, तो उसे याद रखने के लिए एक कुकी रहती है। वह किसी और काम नहीं आती।",
          "There is no account, no advertising and no tracking. What your child has learned stays on this device only. If you came with an invite, one cookie remembers it and does nothing else.",
        ))}</p>
        <p>{say(t(
          "कुछ साइटों पर Bodh सवाल की फ़ोटो भी पढ़ सकता है। तब पूरी फ़ोटो, या शब्दों में लिखा सवाल, पढ़ने के लिए OpenAI को भेजा जाता है, और OpenAI उसे 30 दिन तक रख सकता है। Bodh उसे सहेजता नहीं। कोई इसका बहुत ज़्यादा इस्तेमाल न करे, इसलिए Bodh गिनता है कि इसे कितनी बार इस्तेमाल किया गया। इस गिनती के लिए वह आपका इंटरनेट पता नहीं रखता, सिर्फ़ उससे बना एक कोड रखता है, जिसे Bodh के बाहर कोई वापस पते में नहीं बदल सकता।",
          "On some sites Bodh can also read a photo of a question. Then the whole photo, or a question typed in words, is sent to OpenAI to be read, and OpenAI may keep it for up to 30 days. Bodh does not store it. To stop anyone using it far too much, Bodh counts how often it is used. For that count it does not keep your network address, only a code made from it, which nobody outside Bodh can turn back.",
        ))}</p>
        <p>{say(t(
          "यह साइट Cloudflare के कंप्यूटरों से आती है। हर वेबसाइट की तरह, उन्हें आपका इंटरनेट पता दिखता है। Bodh इसका कोई रिकॉर्ड नहीं रखता।",
          "This site is delivered by Cloudflare's computers. As with every website, they see your network address. Bodh keeps no record of it.",
        ))}</p>
        <p>{say(t(
          "Bodh जब पढ़कर सुनाता है, तो वह आवाज़ कंप्यूटर या AI की होती है, किसी इंसान की नहीं। कुछ ब्राउज़र वह वाक्य बोलने के लिए अपनी कंपनी को भेजते हैं।",
          "When Bodh reads aloud, the voice comes from a computer or AI, not a person. Some browsers send the sentence to their maker to be spoken.",
        ))}</p>
        {started && (asking ? (
          <div className="does does-pair">
            <button className="quiet-button" type="button" autoFocus onClick={settle}>{say(t("रहने दें", "Keep it"))}</button>
            <button className="main-button" type="button" onClick={() => { clearProgress(); settle(); }}>{say(t("हाँ, सब मिटाएँ", "Yes, erase everything"))}</button>
          </div>
        ) : <button className="quiet-button" type="button" onClick={() => setAsking(true)}>{say(t("इस डिवाइस से प्रगति मिटाएँ", "Erase progress on this device"))}</button>)}
      </main>
    </>
  );
}
