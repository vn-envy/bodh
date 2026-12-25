import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test, { after, before } from "node:test";
import { fileURLToPath } from "node:url";
import { unstable_startWorker as startWorker } from "wrangler";
import { IDEA_IDS } from "../lib/path.ts";

// Runs the finished site in Cloudflare's own runtime, on this computer. npm test builds it first.
const DIST = new URL("../dist/", import.meta.url);
let site;
before(async () => {
  site = await startWorker({
    config: fileURLToPath(new URL("server/wrangler.json", DIST)),
    // A file that is not there, so that this machine's own keys switch nothing on. An empty list would read them.
    envFiles: ["none"],
    dev: { server: { hostname: "127.0.0.1", port: 0 }, inspector: false, logLevel: "error", persist: false, watch: false },
  });
  await site.ready;
});
after(() => site?.dispose());

const get = (path, init) => site.fetch(`http://localhost${path}`, { redirect: "manual", ...init });
const visit = (path) => get(path, { headers: { accept: "text/html", "sec-fetch-mode": "navigate" } });
const PAGES = ["/", "/ask", "/review", "/parents", ...IDEA_IDS.map((id) => `/learn/${id}`)];
const fileOf = (path, type) => new URL(`client${path === "/" ? "/index" : path}.${type}`, DIST);

test("every page is a finished file, has one heading area and links only to pages that exist", async () => {
  const links = new Set();
  await Promise.all(PAGES.map(async (path) => {
    const response = await visit(path);
    assert.equal(response.status, 200, path);
    const html = await response.text();
    assert.equal(html, await readFile(fileOf(path, "html"), "utf8"), `${path}: drawn at build time`);
    assert.match(html, /<html lang="hi"/, path);
    assert.equal(html.match(/<h1[ >]/g)?.length, 1, `${path}: one h1`);
    assert.equal(html.match(/id="main"/g)?.length, 1, `${path}: one main`);
    assert.match(html, /<title>[^<]*Bodh/, path);
    for (const [, href] of html.matchAll(/<a[^>]*href="(\/[^"#]*)"/g)) links.add(href);
  }));
  for (const link of links) assert.ok(PAGES.includes(link), `${link} leads nowhere`);
  assert.ok(links.has("/learn/divide"), "home links to the whole path");
});

test("moving between pages needs no reload", async () => {
  await Promise.all(PAGES.map(async (path) => {
    // The home page asks for "/.rsc". Any other type makes the browser load the whole page again.
    const response = await get(`${path}.rsc?_rsc=1`);
    assert.equal(response.status, 200, path);
    assert.match(response.headers.get("content-type"), /^text\/x-component/, path);
    assert.equal(await response.text(), await readFile(fileOf(path, "rsc"), "utf8"), path);
  }));
});

test("a page can only load from this site and send to it", async () => {
  for (const path of [...PAGES, "/nowhere", "/api/nope"]) {
    const response = await visit(path);
    const policy = response.headers.get("content-security-policy") ?? "";
    assert.match(policy, /default-src 'self'/, path);
    assert.doesNotMatch(policy, /https?:|\*/, path);
    assert.equal(response.headers.get("x-content-type-options"), "nosniff", path);
    for (const [tag] of (await response.text()).matchAll(/<(?:script|link|img|iframe)\b[^>]*>/g)) {
      assert.doesNotMatch(tag, /(?:src|href)="(?:https?:)?\/\//, path);
    }
  }
});

test("a lesson is readable before any script runs", async () => {
  const html = await (await visit("/learn/half")).text();
  assert.match(html, /<svg[^>]*class="flat-stage"/);
  assert.match(html, /पट्टी/);
});

test("an address that does not exist gets a page that leads home", async () => {
  for (const path of ["/learn/nope", "/learn/constructor", "/nowhere", "/api/nope", "/wrangler.json", "/.vite/manifest.json", "/_headers"]) {
    for (const response of [await visit(path), await get(path)]) {
      assert.equal(response.status, 404, path);
      assert.match(await response.text(), /<a (?=[^>]*class="main-button")(?=[^>]*href="\/")/, path);
    }
  }
});

test("a script that is missing for a moment is not remembered as missing", async () => {
  for (const path of ["/assets/gone.js", "/learn/half"]) assert.match((await get(path)).headers.get("cache-control"), /max-age=0, must-revalidate/, path);
});

test("old links lead somewhere useful", async () => {
  const kept = ["/diagnose", "/how-it-works", "/learn", "/demo", "/climb", "/judge-tour"];
  for (const path of [...kept, ...kept.map((link) => `${link}/`), "/judge-tour/seed-01", "/science/evaporation"]) {
    const response = await visit(path);
    assert.equal(response.status, 308, path);
    assert.ok(PAGES.includes(new URL(response.headers.get("location"), "http://localhost").pathname), path);
  }
});

test("without keys the api is quietly off", async () => {
  assert.deepEqual(await (await get("/api/read")).json(), { on: false });
  // No body: the local runtime can hang on one that is never read. worker.test.mjs sends real ones.
  assert.equal((await get("/api/read", { method: "POST" })).status, 503);
  assert.equal((await get("/api/voice/hi/half/0.mp3")).status, 503);
  assert.equal((await get("/api/voice/hi/nope/0.mp3")).status, 404);
});

test("three.js is loaded only when a lesson needs it", async () => {
  const files = await readdir(new URL("client/assets/", DIST));
  const stage = files.find((file) => /^stage3d-.*\.js$/.test(file));
  assert.ok(stage, "the 3D stage is its own file");
  for (const path of ["/", "/learn/half"]) assert.doesNotMatch(await (await visit(path)).text(), new RegExp(`(src|href)="[^"]*${stage}`), path);
});

test("the picture on a shared link exists and is small enough for WhatsApp", async () => {
  const [, picture] = /property="og:image" content="([^"]+)"/.exec(await (await visit("/")).text());
  assert.match(picture, /^https:\/\//);
  const response = await get(new URL(picture).pathname);
  assert.match(response.headers.get("content-type"), /^image\//);
  assert.ok((await response.arrayBuffer()).byteLength < 300_000);
});
