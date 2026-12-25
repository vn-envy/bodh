export type LimitEnv = Readonly<{ DB?: D1Database; BODH_RATE_LIMIT_SALT?: string; BODH_RATE_LIMIT_PER_HOUR?: string }>;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const PER_HOUR = 40;
/** For everyone together. The limit on the bill itself is set at OpenAI; see the README. */
const EVERYONE_PER_DAY = 1_000;

/** One home usually holds a whole IPv6 /64, so changing the rest of the address changes nothing. */
function addressOf(request: Request) {
  const address = request.headers.get("cf-connecting-ip")?.trim();
  if (!address || address.length > 128 || /[,\r\n]/.test(address)) return null;
  if (!address.includes(":")) return address;
  const [head, tail = ""] = address.toLowerCase().split("::");
  const front = head.split(":").filter(Boolean);
  const back = tail.split(":").filter(Boolean);
  const groups = address.includes("::") ? [...front, ...Array<string>(Math.max(0, 8 - front.length - back.length)).fill("0"), ...back] : front;
  return `${groups.slice(0, 4).map((group) => group.replace(/^0+(?=.)/, "")).join(":")}::/64`;
}

/** The address itself is never stored, only a keyed hash of it. */
async function hash(value: string, secret: string) {
  const text = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", text.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const digest = await crypto.subtle.sign("HMAC", key, text.encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function count(db: D1Database, client: string, since: number) {
  const row = await db.prepare(
    `INSERT INTO diagnosis_rate_limits (client_hash, window_start, request_count) VALUES (?, ?, 1)
     ON CONFLICT(client_hash) DO UPDATE SET window_start = excluded.window_start,
       request_count = CASE WHEN diagnosis_rate_limits.window_start = excluded.window_start THEN diagnosis_rate_limits.request_count + 1 ELSE 1 END
     RETURNING request_count`,
  ).bind(client, since).first<{ request_count: number }>();
  return Number(row?.request_count);
}

const isLocal = (request: Request) => ["localhost", "127.0.0.1", "[::1]"].includes(new URL(request.url).hostname);

/** Whether calls can be counted here at all; without that, no paid call is ever made. */
export const canCount = (request: Request, env: LimitEnv) => isLocal(request) || Boolean(env.DB && env.BODH_RATE_LIMIT_SALT?.trim());

/** Whether a paid call may go ahead; reading and voice are counted apart. When it cannot tell, the answer is no. */
export async function mayCall(request: Request, env: LimitEnv, what: "read" | "voice"): Promise<boolean> {
  if (isLocal(request)) return true;
  const address = addressOf(request);
  const secret = env.BODH_RATE_LIMIT_SALT?.trim();
  if (!address || !secret || !env.DB) return false;
  const wanted = Number(env.BODH_RATE_LIMIT_PER_HOUR);
  const limit = Number.isInteger(wanted) && wanted >= 1 && wanted <= 1_000 ? wanted : PER_HOUR;
  const hour = Math.floor(Date.now() / HOUR) * HOUR;
  try {
    const mine = await count(env.DB, await hash(`bodh:${what}:v1:${address}`, secret), hour);
    if (!(mine <= limit)) return false;
    if (mine === 1) await env.DB.prepare("DELETE FROM diagnosis_rate_limits WHERE window_start < ?").bind(hour - DAY).run().catch(() => undefined);
    return (await count(env.DB, what === "read" ? "everyone" : "everyone:voice", Math.floor(Date.now() / DAY) * DAY)) <= EVERYONE_PER_DAY;
  } catch {
    return false;
  }
}
