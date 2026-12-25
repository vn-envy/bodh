/** During the private preview Bodh opens only for invited families. An invite is a code; there are no accounts. */
import { CONTACT, SITE } from "../lib/site.ts";

export type InviteEnv = Readonly<{
  /** "everyone" opens Bodh to all. Anything else, or nothing, means invited families only. */
  BODH_OPEN_TO?: string;
  /** Every code that was made, with a space or a new line between them. */
  BODH_INVITES?: string;
  /** Codes that no longer work. */
  BODH_WITHDRAWN?: string;
}>;

const COOKIE = "__Host-bodh-invite";
/** The longest a browser keeps a cookie. A withdrawn code stops at once all the same, because every page asks again. */
const KEEP = 400 * 24 * 60 * 60;
const SHORTEST = 8;
const LARGEST_FORM = 1_000;
const PAGE = /^\/(?:ask|review|parents|learn\/[a-z-]+)$/;

const headers = {
  "cache-control": "no-store",
  "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; font-src 'self'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  "referrer-policy": "no-referrer",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex",
};

/** People paste the whole link, type small letters or हिंदी digits, leave out the hyphen or add a space. */
function plain(code: string) {
  const own = /\/invite\/([^/?#\s]+)/i.exec(code)?.[1] ?? code;
  return own.normalize("NFKC").replace(/[०-९]/g, (digit) => String(digit.charCodeAt(0) - 0x966)).toUpperCase().replace(/[^A-Z0-9]/g, "");
}
const codesIn = (list = "") => new Set(list.split(/[\s,]+/).map(plain));

function works(code: string | null, env: InviteEnv) {
  const mine = plain(code ?? "");
  return mine.length >= SHORTEST && codesIn(env.BODH_INVITES).has(mine) && !codesIn(env.BODH_WITHDRAWN).has(mine);
}

/** A copy on one's own computer is open until it is given codes. */
function isOpen(url: URL, env: InviteEnv) {
  return env.BODH_OPEN_TO === "everyone" || (!env.BODH_INVITES && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname));
}

function carried(request: Request) {
  const cookie = (request.headers.get("cookie") ?? "").split(";").map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE}=`));
  return cookie?.slice(COOKIE.length + 1) ?? null;
}

async function typed(request: Request) {
  const nothing = { code: null, to: null };
  const size = Number(request.headers.get("content-length"));
  if (!(size > 0 && size <= LARGEST_FORM)) return nothing;
  try {
    const form = await request.formData();
    const [code, to] = [form.get("code"), form.get("to")];
    return { code: typeof code === "string" ? code : null, to: typeof to === "string" ? to : null };
  } catch {
    return nothing;
  }
}

function inLink(part: string | undefined) {
  try {
    return part ? decodeURIComponent(part) : null;
  } catch {
    return null;
  }
}

/** Only ever a page of Bodh, whatever the address asked for. */
const pageOf = (to: string | null) => to && PAGE.test(to) ? to : "/";

function go(request: Request, to: string, code?: string | null) {
  const answer = new Headers({ ...headers, location: to });
  if (code) answer.set("set-cookie", `${COOKIE}=${plain(code)}; Path=/; Max-Age=${KEEP}; HttpOnly; Secure; SameSite=Lax`);
  return new Response(null, { status: request.method === "POST" ? 303 : 302, headers: answer });
}

/** Answers for the invite page, and for anyone without an invite. Null lets the request through. */
export async function atTheDoor(request: Request, env: InviteEnv): Promise<Response | null> {
  const url = new URL(request.url);
  const door = /^\/invite(?:\/([^/]*))?\/?$/.exec(url.pathname);
  const known = carried(request);
  const inside = isOpen(url, env) || works(known, env);
  const looking = request.method === "GET" || request.method === "HEAD";

  if (!door) {
    if (inside) return null;
    if (!looking || url.pathname.startsWith("/api/") || url.pathname.endsWith(".rsc")) return new Response(null, { status: 403, headers });
    const to = pageOf(url.pathname);
    return go(request, to === "/" ? "/invite" : `/invite?to=${to}`);
  }

  if (!looking && request.method !== "POST") return new Response(null, { status: 405, headers: { ...headers, allow: "GET, HEAD, POST" } });
  const { code, to } = looking ? { code: inLink(door[1]), to: url.searchParams.get("to") } : await typed(request);
  if (works(code, env)) return go(request, pageOf(to), code);
  if (inside) return go(request, pageOf(to));
  // Shown at an address of its own, because a browser cannot go back to the answer to a form.
  if (!looking) return go(request, `/invite/${plain(code ?? "").slice(0, 40) || "-"}?to=${pageOf(to)}`);
  const refused = Boolean(code) || Boolean(known);
  return new Response(request.method === "HEAD" ? null : invitePage(pageOf(to), refused), { status: refused ? 403 : 200, headers: { ...headers, "content-type": "text/html; charset=utf-8" } });
}

/** One finished page without scripts. It is in both languages because it cannot know yet which one a family reads. */
const invitePage = (to: string, refused: boolean) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#fdf7ec">
<title>Bodh: private preview</title>
<meta name="description" content="Children build fractions out of blocks and see why they work. Open to invited families.">
<meta property="og:type" content="website">
<meta property="og:title" content="Bodh: fractions, one idea at a time">
<meta property="og:description" content="Children build fractions out of blocks and see why they work. Open to invited families.">
<meta property="og:image" content="${SITE}/og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icon.png">
<style>
@font-face { font-family: "Baloo 2"; font-weight: 400 800; font-display: swap; src: url("/fonts/baloo-2-devanagari.woff2") format("woff2"); unicode-range: U+0900-097F, U+200C-200D, U+25CC; }
@font-face { font-family: "Baloo 2"; font-weight: 400 800; font-display: swap; src: url("/fonts/baloo-2-latin.woff2") format("woff2"); unicode-range: U+0000-00FF, U+2000-206F; }
@font-face { font-family: "Mukta"; font-weight: 400; font-display: swap; src: url("/fonts/mukta-400-devanagari.woff2") format("woff2"); unicode-range: U+0900-097F, U+200C-200D, U+25CC; }
@font-face { font-family: "Mukta"; font-weight: 400; font-display: swap; src: url("/fonts/mukta-400-latin.woff2") format("woff2"); unicode-range: U+0000-00FF, U+2000-206F; }
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; background: #fdf7ec; color-scheme: light; }
body { margin: 0; min-height: 100svh; display: grid; align-items: center; color: #33292f; font: 400 1.125rem/1.55 "Mukta", "Noto Sans Devanagari", system-ui, sans-serif; }
main { display: grid; gap: 20px; width: 100%; max-width: 560px; margin: 0 auto; padding: 24px 20px 48px; }
h1, label, input, button { font-family: "Baloo 2", "Mukta", "Noto Sans Devanagari", system-ui, sans-serif; font-weight: 700; line-height: 1.25; }
h1 { margin: 0; font-size: clamp(1.8rem, 7vw, 2.5rem); text-wrap: balance; }
p { margin: 0; }
img { display: block; }
[lang="hi"] { display: block; color: #675a61; }
h1 [lang="hi"] { font-size: 0.68em; }
form { display: grid; gap: 10px; padding: 20px; border-radius: 24px; background: #f7ead3; }
label { font-size: 1.15rem; }
label [lang="hi"], button [lang="hi"] { display: inline; }
input { width: 100%; min-height: 56px; padding: 8px 18px; border: 2px solid #33292f; border-radius: 18px; background: #fffdf8; color: inherit; font-size: 1.4rem; letter-spacing: 0.08em; text-transform: uppercase; }
button { min-height: 56px; padding: 10px 28px; border: 2px solid #33292f; border-bottom-width: 5px; border-radius: 18px; background: #b23560; color: #fff; font-size: 1.2rem; cursor: pointer; }
button [lang="hi"] { color: inherit; }
button:active { border-bottom-width: 2px; transform: translateY(3px); }
.trouble, .trouble [lang="hi"] { color: #842445; font-weight: 700; }
a { color: #b23560; font-weight: 700; overflow-wrap: anywhere; }
:focus-visible { outline: 3px solid #33292f; outline-offset: 3px; }
</style>
</head>
<body>
<main id="main">
<img src="/art/bodh/bodh-welcome-512.webp" alt="" width="132" height="132">
<h1>Bodh is open to invited families <span lang="hi">Bodh अभी निमंत्रण से खुलता है</span></h1>
<p>Children build fractions out of blocks and see why they work. Our private preview is free, for 100 children, from 7 January. <span lang="hi">यहाँ टुकड़े जोड़कर भिन्न (fractions) बनते हैं, और दिखता है कि हर नियम क्यों काम करता है। 7 जनवरी से 100 बच्चों के लिए हमारा प्रीव्यू मुफ़्त है।</span></p>
<form method="post" action="/invite">
<label for="code">Your invite code or link · <span lang="hi">आपका निमंत्रण कोड या लिंक</span></label>
<input id="code" name="code" type="text" required maxlength="200" autocomplete="off" autocapitalize="characters" spellcheck="false"${refused ? ` aria-invalid="true" aria-describedby="trouble" autofocus` : ""}>
${refused ? `<p class="trouble" id="trouble">This invite does not open Bodh. Check the code, or write to us. <span lang="hi">इस निमंत्रण से Bodh नहीं खुला। कोड फिर से देखें, या हमें लिखें।</span></p>\n` : ""}<input type="hidden" name="to" value="${to}">
<button type="submit">Open Bodh · <span lang="hi">Bodh खोलें</span></button>
</form>
<p>No invite yet? Write to <a href="mailto:${CONTACT}?subject=Bodh%20private%20preview">${CONTACT}</a> <span lang="hi">निमंत्रण नहीं है? ऊपर दिए पते पर हमें लिखें।</span></p>
</main>
</body>
</html>
`;
