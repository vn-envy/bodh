/// <reference types="vite/client" />
/** Cloudflare Worker entry point. The pages are files; this lets invited families in and runs the two optional API routes. */
import pages from "vinext/server/app-router-entry";
import { atTheDoor, type InviteEnv } from "./invite";
import { handleRead, type ReadEnv } from "./read";
import { handleVoice, type VoiceEnv } from "./voice";

const worker = {
  async fetch(request: Request, env: ReadEnv & VoiceEnv & InviteEnv & { ASSETS?: Fetcher }, ctx: ExecutionContext): Promise<Response> {
    const { pathname } = new URL(request.url);
    // The build draws the pages without any bindings; Cloudflare always gives some.
    const settings = env ?? {};
    const stopped = env ? await atTheDoor(request, env) : null;
    if (stopped) return stopped;

    if (pathname === "/api/read") return handleRead(request, settings);

    const voice = /^\/api\/voice\/(hi|en)\/([a-z-]+)\/(\d)\.mp3$/.exec(pathname);
    if (voice) return handleVoice(request, settings, voice[1], voice[2], Number(voice[3]));

    // Online every page is a file. The code below draws them while developing and while the build writes them out.
    if (settings.ASSETS && !import.meta.env.DEV) return settings.ASSETS.fetch(request);
    return pages.fetch(request, undefined, ctx);
  },
};

export default worker;
