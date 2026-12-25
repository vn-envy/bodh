import { IDEAS } from "./ideas/index.ts";
import type { Question } from "./lesson.ts";
import type { IdeaId } from "./path.ts";

/** No question comes back while this many others have not been asked in between. */
export const APART = 10;
/** Sorts of question take turns with the seed; a jump of this many lands on the same sort with other numbers. */
const SAME_SORT = 120;
const TRIES = 40;

/** What a child would call the same question: the same sentence, blocks and choices, in any order. */
export const sameness = ({ ask, scene, answer }: Question) => JSON.stringify([
  ask.en,
  scene?.blocks.map(({ at, size, tone }) => [at, size, tone]).map(String).sort(),
  answer.kind === "choice" ? answer.options.map(({ id }) => id).sort() : 0,
]);

const asked = new Map<IdeaId, { question: Question; same: string }[]>();

/** The question for a child's `turn`-th go at an idea: always the same one for that turn, and never one they just had. */
export function practice(id: IdeaId, turn: number): Question {
  const list = asked.get(id) ?? [];
  asked.set(id, list);
  while (list.length <= turn) {
    const recent = list.slice(-APART).map(({ same }) => same);
    const fresh = (tries: number): { question: Question; same: string } => {
      const question = IDEAS[id].question(list.length + tries * SAME_SORT);
      const same = sameness(question);
      return tries < TRIES && recent.includes(same) ? fresh(tries + 1) : { question, same };
    };
    list.push(fresh(0));
  }
  return list[turn].question;
}
