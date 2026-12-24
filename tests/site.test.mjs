import assert from "node:assert/strict";
import { readdir } from "node:fs/promises";
import test from "node:test";
import { IDEA_IDS } from "../lib/path.ts";

// Runs against the built worker: npm test builds it first.
const { default: worker } = await import("../dist/server/index.js");
const ctx = { waitUntil() {}, passThroughOnException() {} };
const env = { ASSETS: { fetch: async () => new Response(null, { status: 404 }) } };
const get = (path, init) => worker.fetch(new Request(`http://localhost${path}`, init), env, ctx);
const PAGES = ["/", "/ask", "/review", "/parents", ...IDEA_IDS.map((id) => `/learn/${id}`)];

test("every page is served, has one heading area and links only to pages that exist", async () => {
  const links = new Set();
  await Promise.all(PAGES.map(async (path) => {
    const response = await get(path, { headers: { accept: "text/html" } });
    assert.equal(response.status, 200, path);
    const html = await response.text();
    assert.match(html, /<html lang="hi"/, path);
    assert.equal(html.match(/<h1[ >]/g)?.length, 1, `${path}: one h1`);
    assert.equal(html.match(/id="main"/g)?.length, 1, `${path}: one main`);
    assert.match(html, /<title>[^<]*Bodh/, path);
    for (const [, href] of html.matchAll(/<a[^>]*href="(\/[^"#]*)"/g)) links.add(href);
  }));
  for (const link of links) assert.ok(PAGES.includes(link), `${link} leads nowhere`);
  assert.ok(links.has("/learn/divide"), "home links to the whole path");
});

test("a lesson is readable before any script runs", async () => {
  const html = await (await get("/learn/half")).text();
  assert.match(html, /<svg[^>]*class="flat-stage"/);
  assert.match(html, /पट्टी/);
});

test("unknown ideas are not found", async () => {
  for (const path of ["/learn/nope", "/learn/constructor", "/nowhere"]) assert.equal((await get(path)).status, 404, path);
});

test("old links lead somewhere useful", async () => {
  for (const path of ["/diagnose", "/how-it-works", "/learn", "/demo", "/climb", "/judge-tour", "/judge-tour/seed-01", "/science/evaporation"]) {
    const response = await get(path);
    assert.equal(response.status, 308, path);
    assert.ok(PAGES.includes(new URL(response.headers.get("location")).pathname), path);
  }
});

test("without keys the api is quietly off", async () => {
  assert.deepEqual(await (await get("/api/read")).json(), { on: false });
  assert.equal((await get("/api/voice/hi/half/0.mp3")).status, 503);
  assert.equal((await get("/api/voice/hi/nope/0.mp3")).status, 404);
});

test("three.js is loaded only when a lesson needs it", async () => {
  const files = await readdir(new URL("../dist/client/assets/", import.meta.url));
  const stage = files.find((file) => /^stage3d-.*\.js$/.test(file));
  assert.ok(stage, "the 3D stage is its own file");
  for (const path of ["/", "/learn/half"]) assert.doesNotMatch(await (await get(path)).text(), new RegExp(`(src|href)="[^"]*${stage}`), path);
});
