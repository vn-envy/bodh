"use client";

import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { TROUBLE, readQuestion } from "../../lib/ask";
import { t, type Text } from "../../lib/text";
import { useLanguage } from "./language";
import { update, useReady } from "./progress";

/** Whether this server can read photos and word problems. Asked once per visit. */
let reader: boolean | null = null;
const watching = new Set<() => void>();
function subscribe(onChange: () => void) {
  watching.add(onChange);
  if (reader === null) {
    reader = false;
    fetch("/api/read").then((response) => response.json() as Promise<{ on?: boolean }>).then((answer) => { reader = answer.on === true; watching.forEach((tell) => tell()); }).catch(() => {});
  }
  return () => { watching.delete(onChange); };
}
const useReader = () => useSyncExternalStore(subscribe, () => reader === true, () => false);

const LONGEST_SIDE = 1600;
const NO_PHOTOS = t("अभी फ़ोटो नहीं पढ़ी जा सकती। सवाल यहाँ लिख दो।", "Photos cannot be read right now. Type the question here.");

/** Redraws the photo: smaller to send, and without the place and time a phone hides inside it. */
async function redrawn(file: File) {
  const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, LONGEST_SIDE / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  canvas.getContext("2d")!.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}

export function AskBox({ start = "" }: { start?: string }) {
  const { say } = useLanguage();
  const router = useRouter();
  const canRead = useReader();
  const ready = useReady();
  const box = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState(start);
  const [trouble, setTrouble] = useState<Text | null>(null);
  const [busy, setBusy] = useState(false);

  // On a slow connection a child may have typed before this script arrived.
  useLayoutEffect(() => {
    const early = box.current?.value;
    if (early) setTyped(early);
  }, []);

  const keep = (question: string) => {
    update((progress) => ({ ...progress, question }));
    router.push("/ask");
  };

  /** Asks the server to turn a photo or a word problem into numbers; the same local rules then check it. */
  const readFor = async (body: Readonly<{ text?: string; photo?: string }>) => {
    setBusy(true);
    setTrouble(null);
    try {
      const response = await fetch("/api/read", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const { question } = response.ok ? await response.json() as { question?: string } : {};
      if (question && readQuestion(question).problem) return keep(question);
      const unclear = response.ok || response.status === 422;
      setTrouble(!body.photo ? TROUBLE.words : unclear ? t("फ़ोटो साफ़ नहीं पढ़ी गई। सवाल यहाँ लिख दो।", "The photo is not clear enough. Type the question here.") : NO_PHOTOS);
    } catch {
      setTrouble(body.photo ? NO_PHOTOS : TROUBLE.words);
    } finally {
      setBusy(false);
    }
  };

  const send = () => {
    const reading = readQuestion(typed);
    if (reading.problem) return keep(typed.trim());
    if (canRead && (reading.trouble === "words" || reading.trouble === "too-many")) return void readFor({ text: typed });
    setTrouble(TROUBLE[reading.trouble]);
  };

  const photo = async (file: File | undefined) => {
    if (!file) return;
    const picture = await redrawn(file).catch(() => null);
    if (!picture) return setTrouble(t("यह फ़ोटो नहीं खुली। दूसरी फ़ोटो लो, या सवाल यहाँ लिख दो।", "That photo did not open. Take another, or type the question here."));
    await readFor({ photo: picture });
  };

  return (
    <form className="ask-box" onSubmit={(event) => { event.preventDefault(); send(); }}>
      <label className="unseen" htmlFor="question">{say(t("तुम्हारा सवाल", "Your question"))}</label>
      <input id="question" ref={box} value={typed} maxLength={200} placeholder="5/6 + 1/4" autoComplete="off" onChange={(event) => { setTyped(event.target.value); setTrouble(null); }} aria-describedby={trouble ? "question-trouble" : undefined} />
      <button className="main-button" type="submit" disabled={busy || !ready}>{say(busy ? t("पढ़ रहे हैं…", "Reading…") : t("दिखाओ", "Show me"))}</button>
      {canRead && (
        <label className="photo">
          <input type="file" accept="image/*" capture="environment" disabled={busy} onChange={(event) => { void photo(event.target.files?.[0]); event.target.value = ""; }} />
          {say(t("या कॉपी की फ़ोटो लो", "or take a photo of it"))}
        </label>
      )}
      {canRead && <p className="small">{say(t("पहले किसी बड़े से पूछो, और सिर्फ़ सवाल की फ़ोटो लो, नाम की नहीं। फ़ोटो या शब्दों वाला सवाल पढ़ने के लिए OpenAI को भेजा जाता है।", "Ask a grown-up first, and photograph only the question, not your name. A photo, or a question in words, is sent to OpenAI to be read."))}</p>}
      {trouble && <p className="trouble" id="question-trouble" role="alert">{say(trouble)}</p>}
    </form>
  );
}
