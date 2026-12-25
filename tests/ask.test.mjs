import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { TROUBLE, numbersIn, readQuestion } from "../lib/ask.ts";
import { ON_TRAY, bar, tray } from "../lib/blocks.ts";
import { describe } from "../lib/describe.ts";
import { explain } from "../lib/explain.ts";
import { numberLineOf, onLine } from "../lib/ideas/number-line.ts";
import { mark } from "../lib/lesson.ts";
import { questionFrom } from "../lib/own-question.ts";
import { ideaFor, solve, written } from "../lib/problem.ts";
import { spoken } from "../lib/spoken.ts";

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
  ["divide 6 by 1/2", { kind: "divide", a: f(6), b: f(1, 2) }, "how-many-fit"],
  ["6 divided by 1 by 2", { kind: "divide", a: f(6), b: f(1, 2) }, "how-many-fit"],
  ["multiply 2 by 3/4", { kind: "multiply", a: f(2), b: f(3, 4) }, "times"],
  ["1/2 + 1/3 = ?/6", { kind: "add", a: f(1, 2), b: f(1, 3) }, "add-different"],
  ["Q1. 3/4 = ?/8", { kind: "rename", a: f(3, 4), d: 8 }, "same-amount"],
  ["?/8 = 3/4", { kind: "rename", a: f(3, 4), d: 8 }, "same-amount"],
  ["What is the sum of 2/5 and 1/5?", { kind: "add", a: f(2, 5), b: f(1, 5) }, "add-same"],
  ["1/2 of cake + 1/4 of cake", { kind: "add", a: f(1, 2), b: f(1, 4) }, "add-different"],
  ["product of 1/2 and 1/3", { kind: "multiply", a: f(1, 2), b: f(1, 3) }, "part-of-a-part"],
  ["3/4 of the 20 laddoos", { kind: "of", a: f(3, 4), n: 20 }, "part-of-a-group"],
  ["difference between 1/4 and 3/4", { kind: "subtract", a: f(3, 4), b: f(1, 4) }, "add-same"],
  ["subtract 1/4 from 3/4", { kind: "subtract", a: f(3, 4), b: f(1, 4) }, "add-same"],
  ["1/4 को 3/4 में से घटाओ", { kind: "subtract", a: f(3, 4), b: f(1, 4) }, "add-same"],
  ["3/4 भाग में से 1/4 भाग घटाओ", { kind: "subtract", a: f(3, 4), b: f(1, 4) }, "add-same"],
  ["जोड़ो: 1/2 और 1/3", { kind: "add", a: f(1, 2), b: f(1, 3) }, "add-different"],
  ["1/2 भाग और 1/3 भाग जोड़ो", { kind: "add", a: f(1, 2), b: f(1, 3) }, "add-different"],
  ["Compare: 1/2, 1/3", { kind: "compare", a: f(1, 2), b: f(1, 3) }, "compare"],
  ["1/2 और 1/3 में कौन छोटा है?", { kind: "compare", a: f(1, 2), b: f(1, 3), less: true }, "compare"],
  ["3/4 में 1/8 का भाग दीजिए", { kind: "divide", a: f(3, 4), b: f(1, 8) }, "divide"],
  ["3 quarters of 12", { kind: "of", a: f(3, 4), n: 12 }, "part-of-a-group"],
  ["बारह का आधा", { kind: "of", a: f(1, 2), n: 12 }, "part-of-a-group"],
  ["पौने दो + 1/4", { kind: "add", a: f(7, 4), b: f(1, 4) }, "add-same"],
  ["सवा तीन", { kind: "name", a: f(13, 4) }, "more-than-one"],
  ["one and a half + 1/4", { kind: "add", a: f(3, 2), b: f(1, 4) }, "add-different"],
  ["Share 3 rotis equally among 4 children", { kind: "divide", a: f(3), b: f(4) }, "fair-share"],
  ["3 रोटी 4 बच्चों में बराबर बाँटो", { kind: "divide", a: f(3), b: f(4) }, "fair-share"],
  ["4 बच्चों में 3 रोटी बाँटो", { kind: "divide", a: f(3), b: f(4) }, "fair-share"],
  ["How many times does 1/8 fit into 3/4?", { kind: "divide", a: f(3, 4), b: f(1, 8) }, "divide"],
  ["divide 1/2 into 3 parts", { kind: "divide", a: f(1, 2), b: f(3) }, "share-a-part"],
  ["1/2 के 3 बराबर हिस्से करो", { kind: "divide", a: f(1, 2), b: f(3) }, "share-a-part"],
  ["Share 3 rotis among 4", { kind: "divide", a: f(3), b: f(4) }, "fair-share"],
  ["4 friends share 3 rotis", { kind: "divide", a: f(3), b: f(4) }, "fair-share"],
  ["divide 6 by 1 by 2", { kind: "divide", a: f(6), b: f(1, 2) }, "how-many-fit"],
  ["1/8 का भाग 3/4 में दीजिए", { kind: "divide", a: f(3, 4), b: f(1, 8) }, "divide"],
  ["6/8 को सरलतम रूप में लिखिए", { kind: "rename", a: f(6, 8) }, "same-amount"],
  ["write 6/8 in its simplest form", { kind: "rename", a: f(6, 8) }, "same-amount"],
  ["1/4 घटाओ 3/4 में से", { kind: "subtract", a: f(3, 4), b: f(1, 4) }, "add-same"],
  ["2/3 में 5 से गुणा करो", { kind: "multiply", a: f(2, 3), b: f(5) }, "times"],
  ["3/4, 1/2 से कितना ज़्यादा है?", { kind: "subtract", a: f(3, 4), b: f(1, 2) }, "add-different"],
  ["(1) 1/2 + 1/3", { kind: "add", a: f(1, 2), b: f(1, 3) }, "add-different"],
  ["Which is the bigger one, 2/3 or 3/4?", { kind: "compare", a: f(2, 3), b: f(3, 4) }, "compare"],
  ["1/2 + 1/3 = ___", { kind: "add", a: f(1, 2), b: f(1, 3) }, "add-different"],
  ["20 का 3/4 कितना होता है", { kind: "of", a: f(3, 4), n: 20 }, "part-of-a-group"],
  ["1/2 aur 1/3 jod do", { kind: "add", a: f(1, 2), b: f(1, 3) }, "add-different"],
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
  for (const typed of ["", "hello", "3/0 + 1/2", "1/2 ÷ 0", "1/4 - 3/4", "1/2 = ?/3", "12345/7 + 1", "Riya has 3/4 kg and buys 1/2 kg",
    "0.5 + 1/2", "0/5 + 1/5", "2 1/3 = ?/3", "1/2 + ? = 3/4", "3/4 = 6/?", "1/2 + 1/3 = 5/6", "1/2 less 1/4", "1/2 से 1/4 ज़्यादा", "1/2 m + 1/4 km", "multiply 3 by 4 and 1/2",
    "3/4 of a number is 12", "1/2 plus what is 3/4", "1/2 में कितना जोड़ें कि 1 हो जाए", "1 1/2 को भिन्न में लिखो", "2 kg 1/2", "1/2 : 1/3 : 1/4", "एक बटा दो जोड़ दो", "मैंने 1/4 खाया और 2/4 दिया, कुल कितना", "<script>alert(1)</script>"]) {
    const read = readQuestion(typed);
    assert.equal(read.problem, null, typed);
    assert.ok(TROUBLE[read.trouble]?.hi && TROUBLE[read.trouble]?.en, `${typed}: ${read.trouble}`);
  }
  for (const typed of ["2/4 = ?/6", "6/9 = ?/6", "1 1/2 = ?/4", "2 = ?/4"]) assert.equal(readQuestion(typed).trouble, "no-name", typed);
});

test("a question is never read as a different question", () => {
  const amount = (text) => { const [n, d = 1] = text.split("/").map(Number); return n / d; };
  const value = (problem) => (problem.kind === "of" ? { n: problem.a.n * problem.n, d: problem.a.d } : solve(problem));
  const lines = readFileSync(new URL("./questions.txt", import.meta.url), "utf8").split("\n").filter((line) => line && !line.startsWith("#"));
  let read = 0;
  for (const line of lines) {
    const cut = line.indexOf(" | ");
    const [meaning, x, y] = line.slice(0, cut).split(" ");
    const { problem } = readQuestion(line.slice(cut + 3));
    if (!problem) continue;
    read += 1;
    const { kind, a, b, d } = problem;
    assert.notEqual(meaning, "-", line);
    if (meaning === "cmp" || meaning === "less") {
      assert.equal(kind, "compare", line);
      assert.equal(problem.less === true, meaning === "less", line);
      assert.deepEqual([a, b].map(({ n, d: under }) => n / under).toSorted(), [x, y].map(amount).toSorted(), line);
    } else if (meaning === "ren" || meaning === "name") {
      assert.equal(kind, meaning === "ren" ? "rename" : "name", line);
      assert.equal(a.n / a.d, amount(x), line);
      if (y) assert.equal(d, Number(y), line);
    } else {
      const right = { add: amount(x) + amount(y), sub: amount(x) - amount(y), mul: amount(x) * amount(y), of: amount(x) * amount(y), div: amount(x) / amount(y) }[meaning];
      const kinds = { add: ["add"], sub: ["subtract"], mul: ["multiply", "of"], of: ["multiply", "of"], div: ["divide"] }[meaning];
      assert.ok(kinds.includes(kind), `${line} => ${kind}`);
      assert.ok(Math.abs(value(problem).n / value(problem).d - right) < 1e-9, `${line} => ${JSON.stringify(problem)}`);
    }
  }
  assert.ok(read >= 1800, `only ${read} of ${lines.length} are read`);
});

test("finds numbers however they are written", () => {
  assert.deepEqual([...numbersIn("३/४ kg and 12")].toSorted(), ["12", "3", "4"]);
  assert.deepEqual([...numbersIn("Share three rotis among four children")].toSorted(), ["3", "4"]);
  assert.deepEqual([...numbersIn("तीन रोटी चार बच्चों में")].toSorted(), ["3", "4"]);
});

test("the answer pad fits the answer", () => {
  const eight = questionFrom({ kind: "rename", a: f(8, 4) });
  assert.equal(mark(eight, f(2)).right, true);
  assert.equal(eight.answer.boxes, "mixed");
  assert.equal(questionFrom({ kind: "name", a: f(3, 4) }).answer.kind, "take");
  assert.equal(questionFrom({ kind: "name", a: f(25, 100) }).answer.kind, "amount");
  assert.equal(questionFrom({ kind: "compare", a: f(1, 2), b: f(1, 3), less: true }).answer.right, "b");
});

test("a picture that cannot hold every bar says so", () => {
  for (const [typed, cut] of [["5 ÷ 6", false], ["5 × 2/3", false], ["12 ÷ 5", true], ["40 × 1/2", true], ["100/7 + 200/3", true]]) {
    const frames = explain(readQuestion(typed).problem);
    assert.equal(frames.some(({ say }) => /only the first/.test(say.en)), cut, typed);
    for (const { scene } of frames) assert.ok(scene.blocks.filter(({ tone }) => tone === "tray").length <= 9 && scene.blocks.length <= 230, `${typed}: ${scene.blocks.length} blocks`);
  }
});

test("a picture whose parts are too small to draw says so", () => {
  const note = /too small|this small/;
  for (const [typed, fine] of [["1/2 + 1/3", false], ["7/8 + 5/12", false], ["1/7 + 1/9", true], ["2/5 - 3/8", true], ["3/25 - 3/25", false]]) {
    assert.equal(explain(readQuestion(typed).problem).some(({ say }) => note.test(say.en)), fine, typed);
  }
  assert.ok(explain(readQuestion("3/25 - 3/25").problem).at(-1).scene.blocks.every(({ tone }) => tone === "tray"), "nothing is left");
});

test("a wrong answer is met with the hint that fits it", () => {
  const hint = (typed, reply) => mark(questionFrom(readQuestion(typed).problem), reply).say.en;
  assert.match(hint("1/5 + 1/5", f(1, 5)), /only one of the two/);
  assert.match(hint("1/5 + 1/5", f(2, 10)), /tops and bottoms/);
  assert.match(hint("1/2 ÷ 3", f(3, 2)), /share equally/);
  assert.match(hint("3/4 ÷ 1/8", f(3, 32)), /how many times/);
});

test("two ways of writing one amount stay two ways", () => {
  const question = questionFrom(readQuestion("2 1/4 or 9/4, which is more?").problem);
  assert.equal(question.ask.en, "Which is more, 9/4 or 2 1/4?");
  assert.deepEqual(question.answer.options.map(({ label }) => label.en), ["9/4", "2 1/4", "The same"]);
  assert.match(question.show.at(-1).say.en, /9\/4 = 2 1\/4/);
});

test("the last picture always shows what the sentence says", () => {
  const frames = (typed) => explain(readQuestion(typed).problem);
  const left = frames("12 - 8 3/4").at(-1).scene.blocks.filter(({ tone }) => tone !== "tray");
  assert.ok(left.length === 13 && left.every(({ look }) => look !== "ghost"));
  assert.match(frames("10 ÷ 2 1/2")[1].say.en, /^1 whole has 2 pieces of 1\/2, and one group needs 5\./);
  assert.match(frames("4/6 = ?/6").at(-1).say.en, /top number stays the same/);
  for (const typed of ["1/12 of 36", "1/10 of 40", "1/20 of 40", "1/40 of 40"]) for (const { scene } of frames(typed)) {
    const xs = scene.blocks.map(({ at }) => at[0]);
    assert.ok(Math.max(...xs) - Math.min(...xs) <= 34, `${typed}: too wide to count on a phone`);
  }
});

test("a picture in words says what is lifted, and where the flag stands", () => {
  const cut = { blocks: [tray("t"), ...bar({ id: "p", parts: 5, y: ON_TRAY }).map((block, index) => (index < 2 ? { ...block, at: [block.at[0], block.at[1] + 1.1, block.at[2]] } : block))] };
  assert.deepEqual(describe(cut), { hi: "5 बराबर टुकड़े, 2 उठे हुए", en: "5 equal pieces, 2 lifted" });
  const cuts = (...sizes) => ({ blocks: [tray("t"), ...sizes.map((size, index) => ({ ...bar({ id: "b", parts: size, take: 1, y: ON_TRAY })[0], id: `b${index}`, at: [index * 10 - 10, 1, 0] }))] });
  assert.match(describe(cuts(2, 4)).en, /lengths from the left 2, 1$/);
  assert.match(describe(cuts(3, 24)).en, /lengths from the left 8, 1$/);
  const line = numberLineOf(1);
  assert.equal(describe(onLine(line, line.marks(7), line.flag(f(5, 7), "?"))).en, "a line from 0 to 1, 6 marks between 0 and 1, a flag on mark 5 after 0");
});

test("the voice says every sign in words", () => {
  assert.equal(spoken("5/8 > 3/8।", "hi"), "5 बटा 8, 3 बटा 8 से ज़्यादा है।");
  assert.equal(spoken("So 2/5 < 1/2.", "en"), "So 2 fifths is less than 1 half.");
  assert.equal(spoken("1/5 + 1/5 = ? × 1/5", "en"), "1 fifth plus 1 fifth equals blank times 1 fifth");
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
      assert.doesNotMatch(say.hi + say.en, /undefined|NaN|हर |समा|\b1 parts|\b1 pieces|\b1 groups|(?<!\d)1 (हिस्से|टुकड़े)|ऐसे 1 /, JSON.stringify(problem));
      assert.deepEqual((say.hi.match(/\d+/g) ?? []).toSorted(), (say.en.match(/\d+/g) ?? []).toSorted(), `${say.hi} | ${say.en}`);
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
