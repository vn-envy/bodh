import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, renameSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { after, before } from "node:test";
import { fileURLToPath } from "node:url";
import { unstable_startWorker as startWorker } from "wrangler";
import { IDEA_IDS } from "../lib/path.ts";
import { atTheDoor } from "../worker/invite.ts";

const SITE = "https://bodh.example";
const ENV = { BODH_OPEN_TO: "invited", BODH_INVITES: "BCDF-2345 GHJK-6789\nMNPQ-2222\n", BODH_WITHDRAWN: "MNPQ-2222" };
const COOKIE = "__Host-bodh-invite";
const at = (path, { cookie, site = SITE, ...init } = {}, env = ENV) => atTheDoor(new Request(`${site}${path}`, { ...init, headers: { ...init.headers, ...(cookie ? { cookie } : {}) } }), env);
/** Sends the form and, when it is refused, follows it to the page that says so. */
const refusedPage = async (fields, init) => {
  const answer = await send(fields, init);
  assert.equal(answer.status, 303);
  assert.equal(answer.headers.get("set-cookie"), null);
  assert.match(answer.headers.get("location"), /^\/invite\/[A-Z0-9-]{1,40}\?to=\//);
  return at(answer.headers.get("location"));
};
const send = (fields, init = {}) => {
  const body = new URLSearchParams(fields).toString();
  return at("/invite", { method: "POST", body, ...init, headers: { "content-type": "application/x-www-form-urlencoded", "content-length": String(body.length), ...init.headers } });
};
const PAGES = ["/", "/ask", "/review", "/parents", ...IDEA_IDS.map((id) => `/learn/${id}`)];

test("invite: without one, every page leads to the invite page and remembers where to go", async () => {
  for (const path of PAGES) {
    const answer = await at(path);
    assert.equal(answer.status, 302, path);
    assert.equal(answer.headers.get("location"), path === "/" ? "/invite" : `/invite?to=${path}`);
    assert.equal(answer.headers.get("cache-control"), "no-store");
  }
  for (const path of ["/nowhere", "/index.html", "/learn/half.html", "//evil.example", "/404"]) assert.equal((await at(path)).headers.get("location"), "/invite", path);
});

test("invite: without one, no data and no route answers", async () => {
  for (const path of ["/.rsc", "/index.rsc", "/learn/half.rsc?_rsc=1", "/api/read", "/api/voice/hi/half/0.mp3"]) {
    const answer = await at(path);
    assert.equal(answer.status, 403, path);
    assert.equal(await answer.text(), "");
  }
  for (const method of ["POST", "PUT", "DELETE"]) assert.equal((await at("/", { method })).status, 403, method);
});

test("invite: the link and the typed code both open Bodh, once and for all", async () => {
  for (const path of ["/invite/BCDF-2345", "/invite/bcdf2345", "/invite/BCDF%202345", "/invite/BCDF-2345.", "/invite/BCDF-2345/", "/invite/BCDF-2345?fbclid=x"]) {
    const answer = await at(path);
    assert.equal(answer.status, 302, path);
    assert.equal(answer.headers.get("location"), "/", path);
    assert.match(answer.headers.get("set-cookie"), new RegExp(`^${COOKIE}=BCDF2345; Path=/; Max-Age=\\d+; HttpOnly; Secure; SameSite=Lax$`), path);
  }
  const answer = await send({ code: " ghjk 6789 ", to: "/learn/how-many-fit" });
  assert.equal(answer.status, 303);
  assert.equal(answer.headers.get("location"), "/learn/how-many-fit");
  const cookie = answer.headers.get("set-cookie").split(";")[0];
  for (const path of [...PAGES, "/learn/half.rsc", "/api/read"]) assert.equal(await at(path, { cookie: `other=1; ${cookie}` }), null, path);
  assert.equal((await at("/invite", { cookie })).headers.get("location"), "/", "no need to see the invite page again");
  for (const code of [`${SITE}/invite/BCDF-2345`, "bodh.example/invite/bcdf-2345?x=1", "Your link: https://bodh.example/invite/BCDF-2345 see you there", "BCDF-२३४५", "ＢＣＤＦ－２３４５", "bcdf–2345"]) {
    assert.match((await send({ code })).headers.get("set-cookie") ?? "", /=BCDF2345;/, code);
  }
});

test("invite: a wrong, short or withdrawn code opens nothing and says so in both languages", async () => {
  for (const code of ["BCDF-2346", "MNPQ-2222", "BCDF", "", " ", "BCDF-2345 GHJK-6789", "undefined", "__proto__"]) {
    const answer = await refusedPage({ code });
    assert.equal(answer.status, 403, code);
    assert.equal(answer.headers.get("set-cookie"), null, code);
    assert.match(await answer.text(), /This invite does not open Bodh[^]*इस निमंत्रण से Bodh नहीं खुला/, code);
  }
  for (const path of ["/invite/BCDF-2346", "/invite/%", "/invite/MNPQ-2222"]) assert.equal((await at(path)).headers.get("set-cookie"), null, path);
  for (const value of ["MNPQ2222", "x", "", "BCDF2345x"]) assert.equal((await at("/", { cookie: `${COOKIE}=${value}` })).status, 302, value);
  assert.equal((await at("/", { cookie: `x${COOKIE}=BCDF2345` })).status, 302, "another cookie");
  const lapsed = await at("/invite", { cookie: `${COOKIE}=MNPQ2222` });
  assert.match(await lapsed.text(), /This invite does not open Bodh/, "a family whose invite was withdrawn is told");
  assert.doesNotMatch(await (await at("/invite")).text(), /does not open/, "a first visit is not told off");
});

test("invite: it leads only to pages of Bodh and never shows what was sent", async () => {
  for (const to of ["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "/learn/../../x", "/invite", "/learn/half\"><script>", "/ask\r\nset-cookie: a=b"]) {
    assert.equal((await send({ code: "BCDF-2345", to })).headers.get("location"), "/", to);
    const page = await (await at(`/invite?to=${encodeURIComponent(to)}`)).text();
    assert.match(page, /name="to" value="\/"/, to);
  }
  const page = await (await refusedPage({ code: "\"><script>alert(1)</script>" })).text();
  assert.doesNotMatch(page, /<script|alert/i);
  assert.match(await (await refusedPage({ code: "BCDF-9999", to: "/learn/half" })).text(), /name="to" value="\/learn\/half"/, "one wrong try does not lose the lesson");
});

test("invite: odd requests are refused quietly", async () => {
  assert.equal((await refusedPage({ code: `BCDF-2345${" ".repeat(2_000)}` })).status, 403, "too large");
  assert.equal((await refusedPage({ code: "BCDF-2345" }, { headers: { "content-type": "text/plain" } })).status, 403, "not a form");
  assert.equal((await at("/invite", { method: "DELETE" })).status, 405);
  const head = await at("/invite", { method: "HEAD" });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), "");
});

test("invite: when a setting is missing online, the door stays shut", async () => {
  for (const env of [{}, { BODH_INVITES: "" }, { BODH_INVITES: " , " }, { BODH_OPEN_TO: "yes" }, { BODH_OPEN_TO: "" }]) {
    assert.equal((await at("/", {}, env)).status, 302, JSON.stringify(env));
    assert.equal((await at("/", { cookie: `${COOKIE}=` }, env)).status, 302, JSON.stringify(env));
    assert.equal((await at("/invite/BCDF-2345", {}, env)).status, 403, JSON.stringify(env));
  }
});

test("invite: Bodh can be opened to everyone, and is open on one's own computer", async () => {
  assert.equal(await at("/learn/half", {}, { ...ENV, BODH_OPEN_TO: "everyone" }), null);
  assert.equal((await at("/invite/anything", {}, { ...ENV, BODH_OPEN_TO: "everyone" })).headers.get("location"), "/", "old invites still lead in");
  assert.equal(await at("/", { site: "http://localhost:3000" }, { BODH_OPEN_TO: "invited" }), null);
  assert.equal((await at("/", { site: "http://localhost:3000" })).status, 302, "unless it was given codes");
});

test("invite: the page asks for nothing from elsewhere and runs no script", async () => {
  const answer = await at("/invite");
  assert.match(answer.headers.get("content-security-policy"), /^default-src 'none'/);
  const page = await answer.text();
  assert.doesNotMatch(page, /<script/);
  for (const [, address] of page.matchAll(/(?:src|href|url)[=(]"([^"]+)"/g)) assert.match(address, /^(?:\/(?:art|fonts|icon)|mailto:)/, address);
});

test("invite: the maker writes different codes that all work, and never writes over a list", () => {
  const folder = mkdtempSync(join(tmpdir(), "bodh-invites-"));
  const make = () => execFileSync(process.execPath, [fileURLToPath(new URL("../scripts/make-invites.mjs", import.meta.url)), "100"], { cwd: folder, stdio: "pipe" });
  try {
    make();
    const all = () => readFileSync(join(folder, "outputs/invites.txt"), "utf8").trim().split(/\s+/);
    const list = readFileSync(join(folder, "outputs/invites.csv"), "utf8");
    const codes = all();
    assert.equal(new Set(codes).size, 101);
    assert.ok(codes.every((code) => /^[2-9B-DF-HJKMNP-TV-Z]{4}-[2-9B-DF-HJKMNP-TV-Z]{4}$/.test(code) && list.includes(`/invite/${code},${code},`)));
    assert.ok(codes.join(" ").length < 5_000, "Cloudflare's limit for one secret");
    assert.throws(make, /is there already/);
    assert.equal(readFileSync(join(folder, "outputs/invites.csv"), "utf8"), list);
    assert.deepEqual(all(), codes);
    renameSync(join(folder, "outputs/invites.csv"), join(folder, "outputs/first.csv"));
    make();
    assert.equal(new Set(all()).size, 202);
    assert.deepEqual(all().slice(0, 101), codes, "earlier invites stay in the list");
  } finally {
    rmSync(folder, { recursive: true });
  }
});

// The finished site in Cloudflare's own runtime, with codes. npm test builds it first.
let site;
before(async () => {
  site = await startWorker({
    config: fileURLToPath(new URL("../dist/server/wrangler.json", import.meta.url)),
    envFiles: ["none"],
    bindings: Object.fromEntries(Object.entries(ENV).map(([key, value]) => [key, { type: "plain_text", value }])),
    dev: { server: { hostname: "127.0.0.1", port: 0 }, inspector: false, logLevel: "error", persist: false, watch: false },
  });
  await site.ready;
});
after(() => site?.dispose());
const get = (path, headers = {}) => site.fetch(`http://localhost${path}`, { redirect: "manual", headers });

test("invite: on the real site nothing of a lesson gets out without one", async () => {
  for (const path of [...PAGES, "/index.html", "/learn/half.html", "/learn/half/", "/learn", "/climb", "/404", "/%6cearn/half", "/art/../learn/half", "/art/%2e%2e/learn/half", "//learn/half", "/assets/..%2flearn/half", "/LEARN/HALF"]) {
    for (const suffix of ["", ".rsc"]) {
      const answer = await get(path + suffix, { "sec-fetch-mode": "navigate", accept: "text/html" });
      assert.notEqual(answer.status, 200, path + suffix);
      assert.doesNotMatch(await answer.text(), /flat-stage|class="hero"/, path + suffix);
    }
  }
  for (const path of ["/api/read", "/api/voice/hi/half/0.mp3"]) assert.equal((await get(path)).status, 403, path);
});

test("invite: on the real site one opens every page, and the pictures of the invite page need none", async () => {
  const cookie = (await get("/invite/GHJK-6789")).headers.get("set-cookie").split(";")[0];
  await Promise.all(PAGES.map(async (path) => {
    assert.equal((await get(path, { cookie, "sec-fetch-mode": "navigate" })).status, 200, path);
    assert.equal((await get(`${path}.rsc`, { cookie })).status, 200, `${path}.rsc`);
  }));
  const page = await (await get("/invite")).text();
  for (const [, address] of page.matchAll(/(?:src|href|url)[=(]"(\/[^"]+)"/g)) assert.equal((await get(address)).status, 200, address);
  assert.equal((await get("/og.jpg")).status, 200);
});
