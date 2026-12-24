/** Cloudflare Worker entry point: two small API routes in front of the app. */
import { DEFAULT_DEVICE_SIZES, DEFAULT_IMAGE_SIZES, handleImageOptimization } from "vinext/server/image-optimization";
import handler from "vinext/server/app-router-entry";
import { handleRead, type ReadEnv } from "./read";
import { handleVoice, type VoiceEnv } from "./voice";

type Env = ReadEnv & VoiceEnv & Readonly<{
  ASSETS: Fetcher;
  IMAGES: {
    input(stream: ReadableStream): {
      transform(options: Record<string, unknown>): {
        output(options: { format: string; quality: number }): Promise<{ response(): Response }>;
      };
    };
  };
}>;

/** Links people may have kept from Bodh's first version. */
const MOVED: Readonly<Record<string, string>> = {
  "/diagnose": "/ask",
  "/how-it-works": "/parents",
  "/learn": "/",
  "/demo": "/learn/divide",
  "/climb": "/",
  "/judge-tour": "/",
  "/judge-tour/seed-01": "/",
  "/science/evaporation": "/",
};

const worker = {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    // A plain local server starts without any bindings.
    const settings = env ?? {};

    if (url.pathname === "/api/read") return handleRead(request, settings);

    const voice = /^\/api\/voice\/(hi|en)\/([a-z-]+)\/(\d)\.mp3$/.exec(url.pathname);
    if (voice) return handleVoice(request, settings, voice[1], voice[2], Number(voice[3]));

    const moved = MOVED[url.pathname];
    if (moved) return Response.redirect(new URL(moved, url).href, 308);

    if (url.pathname === "/_vinext/image") {
      return handleImageOptimization(request, {
        fetchAsset: (path) => env.ASSETS.fetch(new Request(new URL(path, request.url))),
        transformImage: async (body, { width, format, quality }) => {
          const result = await env.IMAGES.input(body).transform(width > 0 ? { width } : {}).output({ format, quality });
          return result.response();
        },
      }, [...DEFAULT_DEVICE_SIZES, ...DEFAULT_IMAGE_SIZES]);
    }

    return handler.fetch(request, env, ctx);
  },
};

export default worker;
