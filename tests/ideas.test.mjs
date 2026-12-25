import assert from "node:assert/strict";
import test from "node:test";
import { describe } from "../lib/describe.ts";
import { IDEAS } from "../lib/ideas/index.ts";
import { mark } from "../lib/lesson.ts";
import { IDEA_IDS } from "../lib/path.ts";
import { APART, practice, sameness } from "../lib/practice.ts";
import { finishable, offers, walk } from "./walk.mjs";

// IDEA=half node --test tests/ideas.test.mjs checks one idea.
const ids = process.env.IDEA ? process.env.IDEA.split(",") : IDEA_IDS;
const SEEDS = Array.from({ length: 200 }, (_, seed) => seed);

const DEVANAGARI = /[\u0900-\u097f]/;
/** Second-person verbs that decide whether the child is a boy or a girl. */
const GENDERED = /[\u0900-\u097f]*(ोगे|ोगी)(?![\u0900-\u097f])|(ते|ती|चुके|चुकी|रहे|रही|सके|सकी|के|गए|गई) हो(?![\u0900-\u097f])|(ते|ती) (रहो|जाओ)/;

function goodText(text, where) {
  assert.ok(text?.hi?.trim() && text?.en?.trim(), `${where}: needs Hindi and English`);
  assert.ok(!DEVANAGARI.test(text.en), `${where}: Hindi letters in the English: ${text.en}`);
  assert.doesNotMatch(text.hi, GENDERED, `${where}: this Hindi decides the child's gender: ${text.hi}`);
  assert.doesNotMatch(text.hi + text.en, /undefined|NaN|\[object|—/, `${where}: ${text.en}`);
  assert.doesNotMatch(text.hi, /[०-९]/, `${where}: use the digits 1, 2, 3`);
  assert.deepEqual((text.hi.match(/\d+/g) ?? []).toSorted(), (text.en.match(/\d+/g) ?? []).toSorted(), `${where}: the two languages show different numbers: ${text.hi} | ${text.en}`);
}

function goodSentence(text, where) {
  goodText(text, where);
  for (const words of [text.hi, text.en]) assert.ok(words.split(/\s+/).length <= 26, `${where}: too long for a child: ${words}`);
}

const reach = ({ at, size }, axis) => [at[axis] - size[axis] / 2, at[axis] + size[axis] / 2];

function goodScene(scene, where) {
  const { blocks, labels = [] } = scene;
  assert.ok(blocks.length > 0 && blocks.length <= 140, `${where}: ${blocks.length} blocks`);
  assert.equal(new Set(blocks.map(({ id }) => id)).size, blocks.length, `${where}: two blocks share an id: ${blocks.map(({ id }) => id).toSorted().find((id, index, all) => id === all[index + 1])}`);
  assert.equal(new Set(labels.map(({ id }) => id)).size, labels.length, `${where}: two labels share an id`);
  for (const block of blocks) {
    assert.ok([...block.at, ...block.size].every(Number.isFinite) && block.size.every((side) => side > 0.04), `${where}: ${block.id} has a bad size or place`);
    assert.ok(reach(block, 1)[0] >= -0.01, `${where}: ${block.id} is under the table`);
    assert.ok((block.tag ?? "").length <= 7, `${where}: tag too long: ${block.tag}`);
  }
  const described = describe(scene);
  goodText(described, `${where}, described`);
  assert.doesNotMatch(described.hi, /(?<!\d)1 (चुने हुए|उठे हुए|अलग रंग के)/, `${where}: ${described.hi}`);
  const wide = [0, 2].map((axis) => Math.max(...blocks.map((block) => reach(block, axis)[1])) - Math.min(...blocks.map((block) => reach(block, axis)[0])));
  assert.ok(wide[0] <= 44 && wide[1] <= 32, `${where}: ${wide.map(Math.round)} is too big for a phone`);
  const bodies = blocks.filter(({ look, tone }) => look !== "ghost" && tone !== "mark");
  for (const [index, one] of bodies.entries()) {
    for (const other of bodies.slice(index + 1)) {
      const overlap = Math.min(...[0, 1, 2].map((axis) => Math.min(reach(one, axis)[1], reach(other, axis)[1]) - Math.max(reach(one, axis)[0], reach(other, axis)[0])));
      assert.ok(overlap < 0.06, `${where}: ${one.id} is inside ${other.id}`);
    }
  }
}

/* The answer key, worked out here on purpose without lib/fraction or lib/problem. */
const cut = (n, d) => { let [a, b] = [Math.abs(n), Math.abs(d)]; while (b) [a, b] = [b, a % b]; return `${n / (a || 1)}/${d / (a || 1)}`; };
const KEY = {
  add: ({ a, b }) => cut(a.n * b.d + b.n * a.d, a.d * b.d),
  subtract: ({ a, b }) => cut(a.n * b.d - b.n * a.d, a.d * b.d),
  multiply: ({ a, b }) => cut(a.n * b.n, a.d * b.d),
  divide: ({ a, b }) => cut(a.n * b.d, a.d * b.n),
  of: ({ a, n }) => cut(a.n * n, a.d),
  name: ({ a }) => cut(a.n, a.d),
  rename: ({ a, d }) => (d ? cut((a.n * d) / a.d, 1) : cut(a.n, a.d)),
  compare: ({ a, b }) => (a.n * b.d === b.n * a.d ? "same" : a.n * b.d > b.n * a.d ? "a" : "b"),
};

function goodQuestion(question, where) {
  const { ask, scene, answer, slips = [], show, problem } = question;
  goodSentence(ask, `${where} ask`);
  if (scene) goodScene(scene, `${where} scene`);
  assert.ok(show.length >= 1 && show.length <= 4, `${where}: ${show.length} frames to show`);
  show.forEach((frame, index) => { goodSentence(frame.say, `${where} show ${index}`); goodScene(frame.scene, `${where} show ${index}`); });
  const taps = scene?.blocks.flatMap(({ tap }) => (tap ? [tap] : [])) ?? [];
  let right;
  if (answer.kind === "amount") {
    right = answer.value;
    assert.ok(Number.isInteger(right.n) && Number.isInteger(right.d) && right.d > 0 && right.n >= 0, `${where}: bad answer`);
    assert.ok(right.n < 1000 && right.d <= 100, `${where}: answer too big to type`);
    if (answer.boxes === "whole") assert.equal(right.n % right.d, 0, `${where}: whole box, fraction answer`);
    if (problem && KEY[problem.kind]) assert.equal(cut(right.n, right.d), KEY[problem.kind](problem), `${where}: wrong key for ${JSON.stringify(problem)}`);
  } else if (answer.kind === "choice") {
    right = answer.right;
    const options = answer.options.map(({ id }) => id);
    assert.ok(options.length >= 2 && options.length <= 4 && new Set(options).size === options.length && options.includes(right), `${where}: bad options`);
    answer.options.forEach(({ label }) => goodText(label, `${where} option`));
    assert.equal(new Set(answer.options.map(({ label }) => label.en)).size, options.length, `${where}: two options look the same`);
    for (const { value } of slips) assert.ok(options.includes(value), `${where}: slip ${value} is not an option`);
  } else if (answer.kind === "take") {
    right = answer.count;
    assert.ok(taps.every((tap) => /^take:\d+$/.test(tap)), `${where}: take blocks need tap take:<n>`);
    assert.ok(right >= 1 && right < new Set(taps).size + 1, `${where}: cannot take ${right} of ${taps.length}`);
  } else {
    right = answer.right;
    assert.ok(taps.includes(right) && new Set(taps).size > 1, `${where}: nothing to choose between`);
    for (const { value } of slips) assert.ok(taps.includes(value), `${where}: slip ${value} is not a block`);
  }
  if (answer.kind === "amount" || answer.kind === "choice") assert.equal(taps.length, 0, `${where}: blocks look tappable but do nothing`);
  assert.equal(mark(question, right).right, true, `${where}: the right answer is refused`);
  for (const { value, say } of slips) {
    goodSentence(say, `${where} slip`);
    assert.ok(!mark(question, value).right, `${where}: slip ${JSON.stringify(value)} is a right answer`);
    assert.ok(mark(question, value).say || mark(question, value).almost, `${where}: a slip that says nothing`);
  }
}

for (const id of ids) {
  const idea = IDEAS[id];

  test(`${id}: titles, gist, cover and why`, () => {
    assert.equal(idea.id, id);
    goodText(idea.title, "title");
    goodSentence(idea.gist, "gist");
    goodScene(idea.cover, "cover");
    assert.ok(idea.why.length >= 2 && idea.why.length <= 4, "2 to 4 why frames");
    idea.why.forEach((frame, index) => {
      goodSentence(frame.say, `why ${index}`);
      goodScene(frame.scene, `why ${index}`);
      assert.ok(frame.scene.blocks.every(({ tap }) => !tap), `why ${index}: nothing to tap here`);
    });
  });

  test(`${id}: the build can always be finished`, () => {
    const states = walk(idea.build);
    const good = finishable(states);
    for (const [key, { view, path }] of states) {
      const where = `build after [${path.join(", ")}]`;
      goodSentence(view.say, where);
      goodScene(view.scene, where);
      (view.actions ?? []).forEach(({ label }) => goodText(label, where));
      assert.ok(good.has(key), `${where}: stuck`);
      if (!view.done) assert.ok(offers(view).length > 0, `${where}: nothing to do`);
      assert.equal(idea.build.act(states.get(key).state, "no such action"), states.get(key).state, `${where}: reacts to nothing`);
    }
    const shortest = Math.min(...[...states.values()].filter(({ view }) => view.done).map(({ path }) => path.length));
    assert.ok(shortest >= 2 && shortest <= 16, `finished in ${shortest} actions`);
  });

  test(`${id}: ${SEEDS.length} practice questions`, () => {
    const seen = SEEDS.map((seed) => {
      const question = idea.question(seed);
      goodQuestion(question, `question ${seed}`);
      assert.deepEqual(idea.question(seed), question, `question ${seed} changes when asked again`);
      return JSON.stringify([question.ask, question.scene, question.answer]);
    });
    assert.ok(new Set(seen).size >= 12, `only ${new Set(seen).size} different questions`);
    const repeats = seen.filter((question, index) => index > 0 && question === seen[index - 1]).length;
    assert.ok(repeats <= 4, `${repeats} questions come twice in a row`);
    assert.ok(new Set(SEEDS.slice(0, 8).map((seed) => idea.question(seed).answer.kind + idea.question(seed).ask.en.replace(/\d+/g, "#"))).size >= 2, "only one sort of question");
  });

  test(`${id}: practice never repeats a question a child just had`, () => {
    const had = SEEDS.map((turn) => {
      const question = practice(id, turn);
      goodQuestion(question, `turn ${turn}`);
      return sameness(question);
    });
    had.forEach((same, turn) => assert.ok(!had.slice(Math.max(0, turn - APART), turn).includes(same), `turn ${turn} asks again: ${practice(id, turn).ask.en}`));
  });
}
