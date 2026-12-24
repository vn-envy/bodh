import assert from "node:assert/strict";
import test from "node:test";
import { TROUBLE, numbersIn, readQuestion } from "../lib/ask.ts";
import { explain } from "../lib/explain.ts";
import { mark } from "../lib/lesson.ts";
import { questionFrom } from "../lib/own-question.ts";
import { ideaFor, solve, written } from "../lib/problem.ts";

const f = (n, d = 1) => ({ n, d });
const READS = [
  ["5/6 + 1/4", { kind: "add", a: f(5, 6), b: f(1, 4) }, "add-different"],
  ["2/7+3/7 = ?", { kind: "add", a: f(2, 7), b: f(3, 7) }, "add-same"],
  ["3/4 - 1/8", { kind: "subtract", a: f(3, 4), b: f(1, 8) }, "add-different"],
  ["3/4 ÷ 1/8", { kind: "divide", a: f(3, 4), b: f(1, 8) }, "divide"],
  ["What is 3/4 ÷ 1/8?", { kind: "divide", a: f(3, 4), b: f(1, 8) }, "divide"],
  ["३/४ ÷ १/८", { kind: "divide", a: f(3, 4), b: f(1, 8) }, "divide"],
  ["¾ ÷ ⅛", { kind: "divide", a: f(3, 4), b: f(1, 8) }, "divide"],
  ["3 ÷ 4", { kind: "divide", a: f(3), b: f(4) }, "fair-share"],
  ["2 ÷ 1/4", { kind: "divide", a: f(2), b: f(1, 4) }, "how-many-fit"],
  ["1/3 ÷ 4", { kind: "divide", a: f(1, 3), b: f(4) }, "share-a-part"],
  ["1 1/2 ÷ 1/4", { kind: "divide", a: f(3, 2), b: f(1, 4) }, "divide"],
  ["2/3 x 3/5", { kind: "multiply", a: f(2, 3), b: f(3, 5) }, "part-of-a-part"],
  ["5 × 2/3", { kind: "multiply", a: f(5), b: f(2, 3) }, "times"],
  ["3/4 of 20", { kind: "of", a: f(3, 4), n: 20 }, "part-of-a-group"],
  ["20 का 3/4", { kind: "of", a: f(3, 4), n: 20 }, "part-of-a-group"],
  ["3/4 = ?/8", { kind: "rename", a: f(3, 4), d: 8 }, "same-amount"],
  ["simplify 6/8", { kind: "rename", a: f(6, 8) }, "same-amount"],
  ["2/3 vs 3/5", { kind: "compare", a: f(2, 3), b: f(3, 5) }, "compare"],
  ["डेढ़ ÷ 1/4", { kind: "divide", a: f(3, 2), b: f(1, 4) }, "divide"],
  ["तीन बटा चार भाग एक बटा आठ", { kind: "divide", a: f(3, 4), b: f(1, 8) }, "divide"],
];

test("reads questions the way children write them, in Hindi, Hinglish and English", () => {
  for (const [typed, expected, idea] of READS) {
    const { problem } = readQuestion(typed);
    assert.deepEqual(problem, expected, typed);
    assert.equal(ideaFor(problem), idea, typed);
  }
});

test("a question written out by Bodh reads back as the same question", () => {
  for (const [typed] of READS) {
    const { problem } = readQuestion(typed);
    assert.deepEqual(readQuestion(written(problem)).problem, problem, written(problem));
  }
});

test("says what is the matter instead of guessing", () => {
  for (const typed of ["", "hello", "3/0 + 1/2", "1/2 ÷ 0", "1/4 - 3/4", "1/2 = ?/3", "12345/7 + 1", "Riya has 3/4 kg and buys 1/2 kg", "<script>alert(1)</script>"]) {
    const read = readQuestion(typed);
    assert.equal(read.problem, null, typed);
    assert.ok(TROUBLE[read.trouble]?.hi && TROUBLE[read.trouble]?.en, `${typed}: ${read.trouble}`);
  }
});

test("finds numbers however they are written", () => {
  assert.deepEqual([...numbersIn("३/४ kg and 12")].toSorted(), ["12", "3", "4"]);
});

test("every small question can be explained, asked and answered", () => {
  const amounts = [];
  for (let d = 1; d <= 6; d += 1) for (let n = 1; n <= 7; n += 1) amounts.push(f(n, d));
  let count = 0;
  for (const a of amounts) for (const b of amounts) for (const kind of ["add", "subtract", "multiply", "divide", "compare"]) {
    if (kind === "subtract" && a.n * b.d < b.n * a.d) continue;
    const problem = { kind, a, b };
    const frames = explain(problem);
    assert.ok(frames.length >= 1 && frames.length <= 4);
    for (const { say, scene } of frames) {
      assert.doesNotMatch(say.hi + say.en, /undefined|NaN/, JSON.stringify(problem));
      assert.equal(new Set(scene.blocks.map(({ id }) => id)).size, scene.blocks.length, `${JSON.stringify(problem)}: repeated block`);
      assert.ok(scene.blocks.every(({ at, size }) => [...at, ...size].every(Number.isFinite)));
    }
    const question = questionFrom(problem);
    const right = question.answer.kind === "amount" ? question.answer.value : question.answer.right;
    assert.equal(mark(question, right).right, true, JSON.stringify(problem));
    for (const { value } of question.slips ?? []) assert.equal(mark(question, value).right, false, `${JSON.stringify(problem)} slip ${JSON.stringify(value)}`);
    assert.ok(solve(problem) !== undefined);
    count += 1;
  }
  assert.ok(count > 7000, `${count}`);
});
