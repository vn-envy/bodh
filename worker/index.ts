/** Cloudflare Worker entry point. The pages are files; only the two optional API routes run code. */
import pages from "vinext/server/app-router-entry";
import { handleRead, type ReadEnv } from "./read";
import { handleVoice, type VoiceEnv } from "./voice";

const worker = {
  async fetch(request: Request, env: ReadEnv & VoiceEnv, ctx: ExecutionContext): Promise<Response> {
    const { pathname } = new URL(request.url);
    // A plain local server starts without any bindings.
    const settings = env ?? {};

    if (pathname === "/api/read") return handleRead(request, settings);

    const voice = /^\/api\/voice\/(hi|en)\/([a-z-]+)\/(\d)\.mp3$/.exec(pathname);
    if (voice) return handleVoice(request, settings, voice[1], voice[2], Number(voice[3]));

    // Draws the pages while developing and while the build writes them out. Online it only answers for what does not exist.
    return pages.fetch(request, undefined, ctx);
  },
};

export default worker;
