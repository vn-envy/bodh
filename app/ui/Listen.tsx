"use client";

import { useEffect, useRef, useState } from "react";
import { spoken } from "../../lib/spoken";
import { SPEECH_LOCALE, t, type Text } from "../../lib/text";
import { useLanguage } from "./language";

/** Set once the server says it has no voice, so it is not asked again on this visit. */
let hostedVoice = true;

/** Reads the sentence on screen aloud: Bodh's AI voice when the site has one, the device's own otherwise. */
export function Listen({ text, clip }: { text: Text; clip?: string }) {
  const { language, say } = useLanguage();
  const [playing, setPlaying] = useState(false);
  const stopRef = useRef<() => void>(() => {});
  const sentence = say(text);

  useEffect(() => () => stopRef.current(), [sentence]);

  const withDevice = () => {
    if (!("speechSynthesis" in window)) return setPlaying(false);
    const line = new SpeechSynthesisUtterance(spoken(sentence, language));
    line.lang = SPEECH_LOCALE[language];
    line.rate = 0.9;
    line.onend = line.onerror = () => setPlaying(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(line);
    stopRef.current = () => { window.speechSynthesis.cancel(); setPlaying(false); };
  };

  const play = async () => {
    if (playing) return stopRef.current();
    setPlaying(true);
    if (!clip || !hostedVoice) return withDevice();
    // The words are in the address, so a corrected sentence is never played from an old copy.
    const audio = new Audio(`/api/voice/${language}/${clip}.mp3?${encodeURIComponent(sentence)}`);
    let stopped = false;
    stopRef.current = () => { stopped = true; audio.pause(); setPlaying(false); };
    audio.onended = () => setPlaying(false);
    try {
      await audio.play();
    } catch {
      // Stopping before the sound has loaded lands here too, and then nothing should speak.
      if (stopped) return;
      hostedVoice = false;
      withDevice();
    }
  };

  return (
    <button className="listen" type="button" onClick={play} aria-pressed={playing}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={playing ? "M7 6h3.5v12H7zM13.5 6H17v12h-3.5z" : "M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4zM15 8.5a5 5 0 0 1 0 7M17.5 6a8.5 8.5 0 0 1 0 12"} /></svg>
      <span className="unseen">{say(playing ? t("रोको", "Stop") : t("सुनो", "Listen"))}</span>
    </button>
  );
}
