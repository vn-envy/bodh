import assert from "node:assert/strict";
import test from "node:test";
import { IDEA_IDS } from "../lib/path.ts";
import { DAY, GAPS, NO_PROGRESS, REVIEW_LENGTH, RIGHT_TO_LEARN, answered, isDue, isLearned, nextIdea, of, parseProgress, reviewQueue, reviewed } from "../lib/progress.ts";

/** A child opens the app after school; "tomorrow" must be true from the next morning. */
const NOW = new Date(2026, 11, 24, 17, 20).getTime();
const dayAfter = (days) => new Date(2026, 11, 24 + days).getTime();
const learn = (progress, id, now = NOW) => Array.from({ length: RIGHT_TO_LEARN }).reduce((next) => answered(next, id, true, now), progress);

test("four right answers teach an idea, and a miss takes nothing away", () => {
  let progress = NO_PROGRESS;
  for (const right of [true, false, true, true, false]) progress = answered(progress, "half", right, NOW);
  assert.equal(of(progress, "half").right, 3);
  assert.equal(isLearned(progress, "half"), false);
  progress = answered(progress, "half", true, NOW);
  assert.equal(isLearned(progress, "half"), true);
  assert.equal(of(progress, "half").asked, 6);
  assert.deepEqual(NO_PROGRESS.ideas, {}, "the starting value is never changed");
});

test("the next idea is the simplest one not yet learned, on the way to the goal", () => {
  assert.equal(nextIdea(NO_PROGRESS), "half");
  let progress = NO_PROGRESS;
  for (const id of ["half", "equal-parts", "part-of-a-group", "name-a-part"]) progress = learn(progress, id);
  assert.equal(nextIdea(progress), "more-than-one");
  assert.equal(nextIdea(progress, "compare"), "compare");
  assert.equal(nextIdea(learn(progress, "compare"), "compare"), null);
  assert.equal(nextIdea(IDEA_IDS.reduce((all, id) => learn(all, id), NO_PROGRESS)), null);
});

test("a remembered idea comes back later each time, a forgotten one tomorrow", () => {
  let progress = learn(NO_PROGRESS, "half");
  assert.equal(isDue(progress, "half", dayAfter(1) - 1), false);
  assert.equal(isDue(progress, "half", dayAfter(1)), true);
  for (const gap of [GAPS[1], GAPS[2], GAPS[3], GAPS[3]]) {
    progress = reviewed(progress, "half", true, NOW);
    assert.equal(of(progress, "half").due, dayAfter(gap));
  }
  progress = reviewed(progress, "half", false, NOW);
  assert.equal(of(progress, "half").due, dayAfter(1));
  assert.equal(isLearned(progress, "half"), true, "forgetting does not unlearn");
  assert.equal(reviewed(NO_PROGRESS, "half", true, NOW), NO_PROGRESS);
});

test("a review is short and holds only what is due", () => {
  const all = IDEA_IDS.reduce((progress, id, index) => learn(progress, id, NOW + index), NO_PROGRESS);
  assert.deepEqual(reviewQueue(all, NOW), []);
  const queue = reviewQueue(all, NOW + 2 * DAY);
  assert.equal(queue.length, REVIEW_LENGTH);
  const one = reviewQueue(learn(NO_PROGRESS, "half"), NOW + 2 * DAY);
  assert.ok(one.length >= 1 && one.every((id) => id === "half"));
});

test("saved progress survives a round trip, and damage never crashes or invents", () => {
  const progress = { ...learn(NO_PROGRESS, "half"), question: "5/6 + 1/4" };
  assert.deepEqual(parseProgress(JSON.stringify(progress)), progress);
  for (const damage of [null, "", "{", "null", "[]", "7", '{"ideas":7}', '{"ideas":{"nope":{"right":4}}}', '{"ideas":{"half":{"right":"4"}},"question":9}']) {
    const parsed = parseProgress(damage);
    assert.equal(IDEA_IDS.some((id) => isLearned(parsed, id)), false, `${damage}`);
    assert.equal(parsed.question, null);
  }
});
