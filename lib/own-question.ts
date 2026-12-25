import { bar, tray, ON_TRAY } from "./blocks.ts";
import { formatAsIs, fraction, isWhole } from "./fraction.ts";
import { explain } from "./explain.ts";
import type { Question, Slip } from "./lesson.ts";
import { asked, sidesOf, solve, type Problem } from "./problem.ts";
import { t } from "./text.ts";

export const ONLY_ONE = t("यह तो एक ही है। दूसरे को भी जोड़ो।", "That is only one of the two. Add the other one too.");

/** The wrong turns children most often take with each kind of problem. */
export function slipsFor(problem: Problem): Slip[] {
  const slips: Slip[] = [];
  if (problem.kind === "add") {
    slips.push({ value: { n: problem.a.n + problem.b.n, d: problem.a.d + problem.b.d }, say: t("ऊपर-नीचे दोनों जोड़ दिए। नीचे की संख्या हिस्से की नाप है, वह जोड़ी नहीं जाती।", "You added tops and bottoms. The bottom number is the size of a part, so it is not added.") });
    for (const value of [problem.a, problem.b]) slips.push({ value, say: ONLY_ONE });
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
    // Dividing by a whole number is shown as sharing, and by a part as fitting.
    const [multiplied, turned] = isWhole(b)
      ? [t("यह गुणा है। यहाँ बराबर बाँटना है।", "That multiplies them. Here we share equally."), t("यह उल्टा है। देखो, क्या बाँटना है और कितनों में।", "That is the other way round. Look at what is shared, and into how many.")]
      : [t("यह गुणा है। भाग पूछता है: इसमें वह कितनी बार आता है?", "That multiplies them. Dividing asks how many times one fits in the other."), t("यह उल्टा है। किसमें कौन आता है, फिर से देखो।", "That is the other way round. Look again at which one fits in which.")];
    slips.push({ value: { n: a.n * b.n, d: a.d * b.d }, say: multiplied }, { value: { n: a.d * b.n, d: a.n * b.d }, say: turned });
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
    const [name, other] = sidesOf(problem);
    return { problem, ask, show, answer: { kind: "choice", right: answer as string, options: [{ id: "a", label: t(name, name) }, ...(name === other ? [] : [{ id: "b", label: t(other, other) }]), { id: "same", label: t("दोनों बराबर", "The same") }] } };
  }
  if (problem.kind === "name" && a.n <= a.d && a.d > 12) {
    return {
      ask: t(`एक पूरे को ${a.d} बराबर हिस्सों में काटा। ${formatAsIs(a)} में ऐसे कितने हिस्से हैं?`, `A whole is cut into ${a.d} equal parts. How many of them are in ${formatAsIs(a)}?`),
      show, answer: { kind: "amount", value: fraction(a.n), boxes: "whole" },
    };
  }
  if (problem.kind === "name" && a.n <= a.d) {
    return {
      ask: a.d === 1 ? t("यह पूरी पट्टी उठाओ।", "Take this whole bar.") : t(`इस पट्टी का ${formatAsIs(a)} उठाओ।`, `Take ${formatAsIs(a)} of this bar.`), show,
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
    answer: { kind: "amount", value, boxes: problem.kind === "of" ? "whole" : problem.kind === "rename" && value.d > 1 ? "fraction" : "mixed", simplest: problem.kind === "rename" },
  };
}
