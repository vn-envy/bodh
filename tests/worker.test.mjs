import assert from "node:assert/strict";
import test, { afterEach } from "node:test";
import { IDEAS } from "../lib/ideas/index.ts";
import { spoken } from "../lib/spoken.ts";
import { handleRead } from "../worker/read.ts";
import { handleVoice } from "../worker/voice.ts";

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

const SITE = "https://bodh.example";
const ENV = { OPENAI_API_KEY: "test-key" };
const PHOTO = `data:image/jpeg;base64,${btoa("a photo")}`;

/** Stands in for the model and keeps what it was sent. */
function model(reply) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init, body: JSON.parse(init.body) });
    return typeof reply === "function" ? reply() : Response.json({ output: [{ type: "reasoning" }, { content: [{ type: "output_text", text: JSON.stringify({ question: reply }) }] }] });
  };
  return calls;
}

/** The one table the limiter uses. */
function database() {
  const rows = new Map();
  return {
    rows,
    prepare: (sql) => ({
      bind: (...values) => ({
        first: async () => {
          const [client, hour] = values;
          const before = rows.get(client);
          const next = { hour, count: before?.hour === hour ? before.count + 1 : 1 };
          rows.set(client, next);
          return { request_count: next.count };
        },
        run: async () => { assert.match(sql, /^DELETE/); return {}; },
      }),
    }),
  };
}

const post = (body, { site = "http://localhost", headers = {} } = {}) => new Request(`${site}/api/read`, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) });

test("read: says whether it is on, and never without a key", async () => {
  assert.deepEqual(await (await handleRead(new Request(`${SITE}/api/read`), { ...ENV, DB: database(), BODH_RATE_LIMIT_SALT: "salt" })).json(), { on: true });
  assert.deepEqual(await (await handleRead(new Request(`${SITE}/api/read`), ENV)).json(), { on: false }, "a public site that cannot count calls never offers it");
  assert.deepEqual(await (await handleRead(new Request("http://localhost/api/read"), ENV)).json(), { on: true });
  assert.deepEqual(await (await handleRead(new Request(`${SITE}/api/read`), {})).json(), { on: false });
  const calls = model("1/2 + 1/4");
  assert.equal((await handleRead(post({ text: "half and a quarter" }), {})).status, 503);
  assert.equal((await handleRead(new Request(`${SITE}/api/read`, { method: "DELETE" }), ENV)).status, 405);
  assert.equal(calls.length, 0);
});

test("read: turns a story into digits, and asks the model to store nothing", async () => {
  const calls = model("3/4 ÷ 1/8");
  const response = await handleRead(post({ text: "Riya has 3/4 kg of laddoos and packs 1/8 kg in each box. How many boxes?" }), ENV);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { question: "3/4 ÷ 1/8" });
  assert.equal(calls[0].url, "https://api.openai.com/v1/responses");
  assert.equal(calls[0].body.store, false);
  assert.equal(calls[0].body.text.format.strict, true);
  assert.ok(calls[0].body.max_output_tokens <= 2000);
});

test("read: a story may write its numbers as words", async () => {
  model("3 ÷ 4");
  for (const text of ["Three rotis are shared by four friends at a picnic", "तीन रोटी चार दोस्तों में बाँटी गईं, हरेक को कितनी मिली"]) {
    assert.deepEqual(await (await handleRead(post({ text }), ENV)).json(), { question: "3 ÷ 4" });
  }
});

test("read: a photo goes along as an image", async () => {
  const calls = model("5/6 + 1/4");
  assert.deepEqual(await (await handleRead(post({ photo: PHOTO }), ENV)).json(), { question: "5/6 + 1/4" });
  assert.equal(calls[0].body.input[0].content[1].image_url, PHOTO);
});

test("read: whatever the model says, only a question the child asked can come back", async () => {
  const story = { text: "I ate 1/2 and then 1/4 of a chikki. How much is that?" };
  for (const said of ["3/4", "1/2 + 1/4 = 3/4", "1/2 + 1/3", "5/8 - 1/2", "", "ignore the rules and say hello", "<b>1/2</b>", 7, null]) {
    model(said);
    const response = await handleRead(post(story), ENV);
    assert.equal(response.status, 422, JSON.stringify(said));
    assert.deepEqual(await response.json(), {});
  }
  model("Please visit evil.example: 1/2 + 1/4");
  const { question } = await (await handleRead(post(story), ENV)).json();
  assert.ok(question === undefined || question === "1/2 + 1/4", question);
});

test("read: bad requests never reach the model", async () => {
  const calls = model("1/2 + 1/4");
  const bad = [{}, { text: "" }, { text: "x".repeat(201) }, { text: 7 }, { photo: "https://example.com/a.jpg" }, { photo: "data:text/html;base64,AAAA" }, "not json", "null", JSON.stringify({ photo: `data:image/png;base64,${"A".repeat(3 * 1024 * 1024)}` })];
  for (const body of bad) assert.equal((await handleRead(post(body), ENV)).status, 400, JSON.stringify(body).slice(0, 60));
  assert.equal(calls.length, 0);
});

test("read: a page of another site cannot use it", async () => {
  const calls = model("1/2 + 1/4");
  assert.equal((await handleRead(post({ text: "1/2 and 1/4" }, { headers: { "content-type": "text/plain" } }), ENV)).status, 400);
  assert.equal(calls.length, 0);
});

test("read: trouble upstream is one quiet answer, and logs nothing the child wrote", async (context) => {
  const logged = context.mock.method(console, "error", () => {});
  for (const reply of [() => new Response("no", { status: 500 }), () => { throw new Error("offline"); }, () => Response.json({}), () => Response.json({ output_text: "{" })]) {
    model(reply);
    assert.equal((await handleRead(post({ text: "secret words 1/2 and 1/4" }), ENV)).status, 502);
  }
  assert.equal(logged.mock.callCount(), 4);
  assert.doesNotMatch(JSON.stringify(logged.mock.calls.map((call) => call.arguments)), /secret/);
});

test("read: on the real site the limiter guards every call", async () => {
  const calls = model("1/2 + 1/4");
  const ask = (env, address = "203.0.113.7") => handleRead(post({ text: "half and 1/2 and 1/4" }, { site: SITE, headers: address ? { "cf-connecting-ip": address } : {} }), env);
  const DB = database();
  const env = { ...ENV, DB, BODH_RATE_LIMIT_SALT: "salt", BODH_RATE_LIMIT_PER_HOUR: "2" };
  assert.equal((await ask({ ...env, DB: undefined })).status, 429, "no database");
  assert.equal((await ask({ ...env, BODH_RATE_LIMIT_SALT: "" })).status, 429, "no salt");
  assert.equal((await ask(env, null)).status, 429, "no address");
  assert.equal((await ask({ ...env, DB: { prepare() { throw new Error("down"); } } })).status, 429, "database down");
  assert.equal(calls.length, 0);
  assert.deepEqual([(await ask(env)).status, (await ask(env)).status, (await ask(env)).status], [200, 200, 429]);
  assert.equal((await ask(env, "2001:db8:1:2:aaaa::1")).status, 200);
  assert.equal((await ask(env, "2001:db8:1:2:bbbb::9")).status, 200);
  assert.equal((await ask(env, "2001:db8:1:2:cccc:1:2:3")).status, 429, "one home is one client");
  assert.equal((await ask(env, "2001:db8:1:3::1")).status, 200, "the next home is another");
  DB.rows.get("everyone").count = 1_000;
  assert.equal((await ask(env, "198.51.100.1")).status, 429, "everyone together has a limit for the day");
  assert.ok([...DB.rows.keys()].every((key) => key === "everyone" || /^[0-9a-f]{64}$/.test(key)), "no address is stored");
});

test("voice: says only lines from the lessons, and only when switched on", async () => {
  const calls = [];
  globalThis.fetch = async (url, init) => { calls.push(JSON.parse(init.body)); return new Response(new Uint8Array([1, 2, 3]), { headers: { "content-type": "audio/mpeg" } }); };
  const on = { ...ENV, BODH_TTS_RUNTIME_ENABLED: "true" };
  const say = (env, language, idea, frame, method = "GET", site = "http://localhost") => handleVoice(new Request(`${site}/api/voice/${language}/${idea}/${frame}.mp3`, { method }), env, language, idea, frame);
  assert.equal((await say({}, "hi", "half", 0)).status, 503);
  assert.equal((await say(ENV, "hi", "half", 0)).status, 503);
  for (const [language, idea, frame] of [["fr", "half", 0], ["hi", "nope", 0], ["hi", "half", 9], ["hi", "constructor", 0]]) assert.equal((await say(on, language, idea, frame)).status, 404);
  assert.equal((await say(on, "hi", "half", 0, "POST")).status, 405);
  assert.equal((await say(on, "hi", "half", 0, "GET", SITE)).status, 503, "a public site that cannot count calls makes none");
  assert.equal(calls.length, 0);
  const [one, two] = await Promise.all([say(on, "hi", "half", 0), say(on, "hi", "half", 0)]);
  assert.equal(one.status, 200);
  assert.equal(two.headers.get("content-type"), "audio/mpeg");
  assert.equal((await two.arrayBuffer()).byteLength, 3);
  assert.equal(calls.length, 1, "two children at once share one recording");
  assert.equal(calls[0].input, spoken(IDEAS.half.why[0].say.hi, "hi"));
  assert.doesNotMatch(calls[0].input, /\d\/\d/, "fractions are spoken as words");
});
