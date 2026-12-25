import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";
import { IDEA_IDS, MARBLE, PATH, routeTo, stepOf } from "../lib/path.ts";

test("every idea is built only from ideas that come before it", () => {
  assert.deepEqual(PATH.map(({ id }) => id), [...IDEA_IDS]);
  for (const [index, { id, buildsOn, topics }] of PATH.entries()) {
    assert.ok(topics.length > 0, id);
    assert.equal(buildsOn.length === 0, index === 0, `${id}: only the first idea stands on nothing`);
    for (const base of buildsOn) assert.ok(IDEA_IDS.indexOf(base) < index, `${id} needs ${base}`);
  }
  assert.match(MARBLE.commit, /^[0-9a-f]{40}$/);
});

test("a route starts with half, ends with the goal and holds everything between", () => {
  for (const id of IDEA_IDS) {
    const route = routeTo(id);
    assert.equal(route[0], "half");
    assert.equal(route.at(-1), id);
    for (const step of route) for (const base of stepOf(step).buildsOn) assert.ok(route.indexOf(base) < route.indexOf(step));
  }
  assert.deepEqual(routeTo("compare"), ["half", "equal-parts", "part-of-a-group", "name-a-part", "compare"]);
});

test("no code needs a browser newer than the phones children are given", async () => {
  // Safari before 16 and Chrome before 110 have none of these, and a lesson that uses one is a blank page there.
  const tooNew = /\(\?<[=!]|\.(toSorted|toReversed|toSpliced|findLast|findLastIndex)\(|\b(structuredClone|Object\.groupBy|Array\.fromAsync|Promise\.withResolvers)\b/;
  for (const folder of ["../lib/", "../app/"]) {
    for (const name of await readdir(new URL(folder, import.meta.url), { recursive: true })) {
      if (!/\.tsx?$/.test(name)) continue;
      assert.doesNotMatch(await readFile(new URL(name, new URL(folder, import.meta.url)), "utf8"), tooNew, name);
    }
  }
});
