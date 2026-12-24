import { IDEAS } from "../lib/ideas/index.ts";
import { isIdeaId } from "../lib/path.ts";
import { spoken } from "../lib/spoken.ts";
import { SPEECH_LOCALE, isLanguage, type Language } from "../lib/text.ts";
import { mayCall, type LimitEnv } from "./limit.ts";

export type VoiceEnv = LimitEnv & Readonly<{ OPENAI_API_KEY?: string; BODH_TTS_MODEL?: string; BODH_TTS_VOICE?: string; BODH_TTS_RUNTIME_ENABLED?: string }>;

const LARGEST = 4 * 1024 * 1024;
const MANNER: Record<Language, string> = {
  hi: "Speak in natural Indian Hindi, like a calm, warm primary-school teacher. Moderate-slow pace, a short pause around each number. Never sing-song or theatrical. Say exactly the words given and nothing else.",
  en: "Speak in clear Indian English, like a calm, warm primary-school teacher. Moderate-slow pace, a short pause around each number. Never sing-song or theatrical. Say exactly the words given and nothing else.",
};

/** Two children asking for the same line at once share one recording. */
const making = new Map<string, Promise<ArrayBuffer | null>>();

async function record(line: string, language: Language, env: VoiceEnv) {
  try {
    const response = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: { authorization: `Bearer ${env.OPENAI_API_KEY}`, "content-type": "application/json" },
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({ model: env.BODH_TTS_MODEL || "gpt-4o-mini-tts-2025-12-15", voice: env.BODH_TTS_VOICE || "marin", input: line, instructions: MANNER[language], response_format: "mp3", speed: 0.9 }),
    });
    if (!response.ok || !/^audio\//i.test(response.headers.get("content-type") ?? "")) return null;
    const bytes = await response.arrayBuffer();
    return bytes.byteLength > 0 && bytes.byteLength <= LARGEST ? bytes : null;
  } catch {
    return null;
  }
}

const silent = (status: number) => new Response(null, { status, headers: { "cache-control": "no-store" } });

/**
 * Bodh's voice for the Why sentences: GET /api/voice/hi/half/0.mp3. It can only
 * say lines that are part of a lesson, so nothing a child writes ever reaches it.
 * Without it the page uses the device's own voice.
 */
export async function handleVoice(request: Request, env: VoiceEnv, language: string, idea: string, frame: number): Promise<Response> {
  if (request.method !== "GET") return silent(405);
  if (!isLanguage(language) || !isIdeaId(idea) || !IDEAS[idea].why[frame]) return silent(404);
  if (!env.OPENAI_API_KEY || env.BODH_TTS_RUNTIME_ENABLED?.toLowerCase() !== "true") return silent(503);

  const line = spoken(IDEAS[idea].why[frame].say[language], language);
  const url = new URL(request.url);
  // The words are part of the key, so a corrected sentence is recorded again.
  url.pathname = `/_bodh-voice/${language}/${env.BODH_TTS_MODEL ?? ""}/${env.BODH_TTS_VOICE ?? ""}/${encodeURIComponent(line)}`;
  url.search = "";
  const key = new Request(url);
  const cache = (globalThis as { caches?: { default?: Cache } }).caches?.default;
  const kept = await cache?.match(key).catch(() => undefined);
  if (kept) return kept;

  let recording = making.get(url.pathname);
  if (!recording) {
    if (!await mayCall(request, env, "voice")) return silent(503);
    recording = making.get(url.pathname) ?? record(line, language, env).finally(() => making.delete(url.pathname));
    making.set(url.pathname, recording);
  }
  const bytes = await recording;
  if (!bytes) return silent(503);
  const response = new Response(bytes, { headers: { "content-type": "audio/mpeg", "content-language": SPEECH_LOCALE[language], "cache-control": "public, max-age=604800", "x-content-type-options": "nosniff" } });
  await cache?.put(key, response.clone()).catch(() => undefined);
  return response;
}
