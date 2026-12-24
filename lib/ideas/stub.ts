import { fraction } from "../fraction.ts";
import { explain } from "../explain.ts";
import { tasks, type Idea } from "../lesson.ts";
import { questionFrom } from "../own-question.ts";
import type { Problem } from "../problem.ts";
import { t } from "../text.ts";
export const stub = (id: Idea["id"], hi: string, en: string, problem: Problem): Idea => {
  const show = explain(problem);
  return { id, title: t(hi, en), gist: t(hi, en), cover: show.at(-1)!.scene, build: tasks(show.slice(0, -1).map((f) => ({ say: f.say, scene: () => f.scene, button: t("आगे", "Go on") })), show.at(-1)!), why: show, question: () => questionFrom(problem) };
};
export const f = fraction;
