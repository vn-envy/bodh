import { add, compare, divide, equals, formatAsIs, formatMixed, fraction, isWhole, multiply, simplify, subtract, type Fraction } from "./fraction.ts";
import { t, type Text } from "./text.ts";
import type { IdeaId } from "./path.ts";

/** Everything Bodh can answer, as data. Exercises and children's own questions share it. */
export type Problem =
  | Readonly<{ kind: "add" | "subtract" | "multiply" | "divide"; a: Fraction; b: Fraction }>
  /** Which is more, or with `less`, which is less. */
  | Readonly<{ kind: "compare"; a: Fraction; b: Fraction; less?: boolean }>
  /** a of n things, e.g. 3/4 of 12 laddoos. */
  | Readonly<{ kind: "of"; a: Fraction; n: number }>
  /** a written with `d` equal parts; without `d`, with the fewest parts. */
  | Readonly<{ kind: "rename"; a: Fraction; d?: number }>
  /** What a itself means; an amount past one whole is also written as a mixed number. */
  | Readonly<{ kind: "name"; a: Fraction }>;

export type Verdict = "a" | "b" | "same";

/** The exact answer: an amount, or for `compare` the side that was asked for. */
export function solve(problem: Problem): Fraction | Verdict {
  switch (problem.kind) {
    case "add": return add(problem.a, problem.b);
    case "subtract": return subtract(problem.a, problem.b);
    case "multiply": return multiply(problem.a, problem.b);
    case "divide": return divide(problem.a, problem.b);
    case "of": return multiply(problem.a, fraction(problem.n));
    case "compare": {
      const order = compare(problem.a, problem.b) * (problem.less ? -1 : 1);
      return order === 0 ? "same" : order > 0 ? "a" : "b";
    }
    case "rename": return problem.d ? fraction(problem.a.n * (problem.d / problem.a.d), problem.d) : simplify(problem.a);
    case "name": return problem.a;
  }
}

/** The idea on the path that teaches this kind of problem. */
export function ideaFor(problem: Problem): IdeaId {
  switch (problem.kind) {
    case "add":
    case "subtract": return problem.a.d === problem.b.d ? "add-same" : "add-different";
    case "multiply": return isWhole(problem.a) || isWhole(problem.b) ? "times" : "part-of-a-part";
    case "divide":
      if (isWhole(problem.a) && isWhole(problem.b)) return "fair-share";
      if (isWhole(problem.b)) return "share-a-part";
      return isWhole(problem.a) && simplify(problem.b).n === 1 ? "how-many-fit" : "divide";
    case "compare": return "compare";
    case "of": return "part-of-a-group";
    case "rename": return "same-amount";
    case "name": return problem.a.n > problem.a.d ? "more-than-one" : "name-a-part";
  }
}

const SIGN = { add: "+", subtract: "−", multiply: "×", divide: "÷" } as const;

/** The two sides of a comparison. 9/4 and 2 1/4 are kept as the same fraction, so one of them is written the other way. */
export const sidesOf = ({ a, b }: Readonly<{ a: Fraction; b: Fraction }>): readonly [string, string] =>
  [formatAsIs(a), a.n === b.n && a.d === b.d ? formatMixed(b) : formatAsIs(b)];

/** The problem in school notation, the same in every language. */
export function notation(problem: Problem): string {
  switch (problem.kind) {
    case "compare": return sidesOf(problem).join(" ? ");
    case "of": return `${formatAsIs(problem.a)} × ${problem.n}`;
    case "rename": return problem.d ? `${formatAsIs(problem.a)} = ?/${problem.d}` : `${formatAsIs(problem.a)} = ?`;
    case "name": return formatAsIs(problem.a);
    default: return `${formatAsIs(problem.a)} ${SIGN[problem.kind]} ${formatAsIs(problem.b)}`;
  }
}

/** The problem as a child could have typed it; reading it back gives the same problem. */
export function written(problem: Problem): string {
  switch (problem.kind) {
    case "of": return `${formatAsIs(problem.a)} of ${problem.n}`;
    case "compare": return `${problem.less ? "less: " : ""}${formatAsIs(problem.a)} vs ${formatAsIs(problem.b)}`;
    case "rename": return problem.d ? notation(problem) : `simplify ${formatAsIs(problem.a)}`;
    default: return notation(problem);
  }
}

/** The problem as a question. */
export function asked(problem: Problem): Text {
  switch (problem.kind) {
    case "compare": {
      const [one, other] = sidesOf(problem);
      return t(`${one} और ${other} में कौन ${problem.less ? "कम" : "ज़्यादा"} है?`, `Which is ${problem.less ? "less" : "more"}, ${one} or ${other}?`);
    }
    case "of": return t(`${problem.n} का ${formatAsIs(problem.a)} कितना है?`, `How much is ${formatAsIs(problem.a)} of ${problem.n}?`);
    case "rename": return problem.d
      ? t(`${formatAsIs(problem.a)} = ?/${problem.d}`, `${formatAsIs(problem.a)} = ?/${problem.d}`)
      : t(`${formatAsIs(problem.a)} को सबसे छोटी संख्याओं में लिखो।`, `Write ${formatAsIs(problem.a)} with the smallest numbers.`);
    case "name": return problem.a.n > problem.a.d
      ? t(`${formatAsIs(problem.a)} में कितने पूरे और कितने हिस्से हैं?`, `How many wholes and parts are in ${formatAsIs(problem.a)}?`)
      : t(`${formatAsIs(problem.a)} का क्या मतलब है?`, `What does ${formatAsIs(problem.a)} mean?`);
    default: return t(`${notation(problem)} = ?`, `${notation(problem)} = ?`);
  }
}

/** `6/4 = 1 1/2`: an amount with its friendlier names, without repeating itself. */
export function spelled(value: Fraction): string {
  const names = [formatAsIs(value), formatAsIs(simplify(value)), formatMixed(value)];
  return names.filter((name, index) => names.indexOf(name) === index).join(" = ");
}

export function sameProblem(left: Problem, right: Problem) {
  if (left.kind !== right.kind || !equals(left.a, right.a) || left.a.d !== right.a.d) return false;
  if (left.kind === "compare" && right.kind === "compare" && Boolean(left.less) !== Boolean(right.less)) return false;
  if ("b" in left && "b" in right) return equals(left.b, right.b) && left.b.d === right.b.d;
  if (left.kind === "of" && right.kind === "of") return left.n === right.n;
  return !(left.kind === "rename" && right.kind === "rename") || left.d === right.d;
}
