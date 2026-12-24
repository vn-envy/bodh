import { bar, tray, ON_TRAY } from "./blocks.ts";
import { formatAsIs, fraction, isWhole } from "./fraction.ts";
import { explain } from "./explain.ts";
import type { Question, Slip } from "./lesson.ts";
import { asked, solve, type Problem } from "./problem.ts";
import { t } from "./text.ts";

/** The wrong turns children most often take with each kind of problem. */
export function slipsFor(problem: Problem): Slip[] {
  const slips: Slip[] = [];
  if (problem.kind === "add") {
    slips.push({ value: { n: problem.a.n + problem.b.n, d: problem.a.d + problem.b.d }, say: t("ऊपर-नीचे दोनों जोड़ दिए। नीचे की संख्या हिस्से की नाप है, वह जोड़ी नहीं जाती।", "You added tops and bottoms. The bottom number is the size of a part, so it is not added.") });
    if (problem.a.d !== problem.b.d) for (const d of [problem.a.d, problem.b.d]) slips.push({ value: { n: problem.a.n + problem.b.n, d }, say: t("हिस्सों की नाप अलग है। पहले दोनों को एक ही नाप में काटो।", "The parts are different sizes. Cut both into the same size first.") });
  }
  if (problem.kind === "subtract" && problem.a.d !== problem.b.d) {
    const d = Math.abs(problem.a.d - problem.b.d);
    if (problem.a.n > problem.b.n) slips.push({ value: { n: problem.a.n - problem.b.n, d }, say: t("ऊपर-नीचे दोनों घटा दिए। पहले हिस्सों को एक ही नाप में काटो।", "You subtracted tops and bottoms. Cut both into the same size of part first.") });
  }
  if (problem.kind === "multiply") {
    const [times, part] = isWhole(problem.a) ? [problem.a, problem.b] : [problem.b, problem.a];
    if (isWhole(times)) slips.push({ value: { n: times.n * part.n, d: times.n * part.d }, say: t("नीचे की संख्या भी बढ़ा दी, तो हिस्से छोटे हो गए। हिस्से की नाप वही रहती है।", "You multiplied the bottom too, which makes the parts smaller. The size of a part stays the same.") });
  }
  if (problem.kind === "divide") {
    const { a, b } = problem;
    slips.push({ value: { n: a.n * b.n, d: a.d * b.d }, say: t("यह गुणा है। भाग पूछता है: इसमें वह कितनी बार समाता है?", "That multiplies them. Dividing asks how many times one fits into the other.") });
    slips.push({ value: { n: a.d * b.n, d: a.n * b.d }, say: t("यह उल्टा है: कौन किसमें समाता है, फिर से देखो।", "That is the wrong way round. Look again at which one fits into which.") });
  }
  const answer = solve(problem);
  return slips.filter(({ value }) => typeof value === "object" && value.d !== 0 && (typeof answer !== "object" || value.n * answer.d !== answer.n * value.d));
}

/** Turns any problem, including one a child typed, into a question they answer themselves. */
export function questionFrom(problem: Problem, ask = asked(problem)): Question {
  const answer = solve(problem);
  const show = explain(problem);
  const { a } = problem;
  if (problem.kind === "compare") {
    const name = formatAsIs(a);
    const other = formatAsIs(problem.b);
    return { problem, ask, show, answer: { kind: "choice", right: answer as string, options: [{ id: "a", label: t(name, name) }, { id: "b", label: t(other, other) }, { id: "same", label: t("दोनों बराबर", "The same") }] } };
  }
  if (problem.kind === "name" && a.n <= a.d) {
    return {
      ask: t(`इस पट्टी के ${formatAsIs(a)} हिस्से उठाओ।`, `Take ${formatAsIs(a)} of this bar.`), show,
      scene: { blocks: [tray("t"), ...bar({ id: "p", parts: a.d, y: ON_TRAY, tap: (index) => `take:${index}` })] },
      answer: { kind: "take", count: a.n },
    };
  }
  if (problem.kind === "name") {
    return { ask: t(`${formatAsIs(a)} से कितनी पट्टियाँ पूरी भरती हैं?`, `How many whole bars does ${formatAsIs(a)} fill?`), show, answer: { kind: "amount", value: fraction(Math.floor(a.n / a.d)), boxes: "whole" } };
  }
  const value = answer as Exclude<typeof answer, string>;
  if (problem.kind === "rename" && problem.d) {
    return { problem, ask, show, answer: { kind: "amount", value: fraction(value.n), boxes: "whole" } };
  }
  return {
    problem, ask, show, slips: slipsFor(problem),
    answer: { kind: "amount", value, boxes: problem.kind === "of" ? "whole" : problem.kind === "rename" ? "fraction" : "mixed", simplest: problem.kind === "rename" },
  };
}
