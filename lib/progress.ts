import { IDEA_IDS, isIdeaId, routeTo, type IdeaId } from "./path.ts";

/**
 * What a child has learned, kept only on their own device: idea names, counts
 * and dates. Nothing they type is stored except the one question they asked to
 * keep, and none of it is sent anywhere.
 */
export const STORAGE_KEY = "bodh:progress:v1";
export const RIGHT_TO_LEARN = 4;
export const DAY = 86_400_000;
/** Days until an idea comes back, longer each time it is still remembered. */
export const GAPS = [1, 3, 7, 21] as const;
export const REVIEW_LENGTH = 5;

export type IdeaProgress = Readonly<{
  /** Right answers so far while learning, up to RIGHT_TO_LEARN. */
  right: number;
  /** Which gap comes next; null until the idea is learned. */
  gap: number | null;
  due: number | null;
  /** How many questions have been asked, so the next one is always new. */
  asked: number;
}>;

export type Progress = Readonly<{
  ideas: Readonly<Partial<Record<IdeaId, IdeaProgress>>>;
  /** The child's own question, as typed, until it is solved. */
  question: string | null;
}>;

export const NO_PROGRESS: Progress = { ideas: {}, question: null };
const FRESH: IdeaProgress = { right: 0, gap: null, due: null, asked: 0 };

export const of = (progress: Progress, id: IdeaId) => progress.ideas[id] ?? FRESH;
export const isLearned = (progress: Progress, id: IdeaId) => of(progress, id).gap !== null;
export const isDue = (progress: Progress, id: IdeaId, now: number) => {
  const { due } = of(progress, id);
  return due !== null && due <= now;
};

/** Midnight at the start of the day `gap` days on, so "tomorrow" is true at any hour. */
const dueAfter = (gap: number, now: number) => {
  const day = new Date(now);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() + GAPS[gap]).getTime();
};

const put = (progress: Progress, id: IdeaId, next: IdeaProgress): Progress => ({ ...progress, ideas: { ...progress.ideas, [id]: next } });

/** One answer while learning an idea. A miss never takes anything away. */
export function answered(progress: Progress, id: IdeaId, right: boolean, now: number): Progress {
  const before = of(progress, id);
  const next = { ...before, asked: before.asked + 1, right: right ? Math.min(RIGHT_TO_LEARN, before.right + 1) : before.right };
  const learnedNow = before.gap === null && next.right >= RIGHT_TO_LEARN;
  return put(progress, id, learnedNow ? { ...next, gap: 0, due: dueAfter(0, now) } : next);
}

/** One answer in a review. Remembering stretches the gap; forgetting brings the idea back tomorrow. */
export function reviewed(progress: Progress, id: IdeaId, right: boolean, now: number): Progress {
  const before = of(progress, id);
  if (before.gap === null) return progress;
  const gap = right ? Math.min(GAPS.length - 1, before.gap + 1) : 0;
  return put(progress, id, { ...before, asked: before.asked + 1, gap, due: dueAfter(gap, now) });
}

/** The simplest idea not yet learned; when a goal is given, only among what it stands on. */
export function nextIdea(progress: Progress, goal?: IdeaId): IdeaId | null {
  return (goal ? routeTo(goal) : IDEA_IDS).find((id) => !isLearned(progress, id)) ?? null;
}

/** Ideas ready to be remembered again, longest waiting first. */
export function reviewQueue(progress: Progress, now: number): IdeaId[] {
  return IDEA_IDS.filter((id) => isDue(progress, id, now))
    .sort((left, right) => of(progress, left).due! - of(progress, right).due!)
    .slice(0, REVIEW_LENGTH);
}

const isCount = (value: unknown, most: number): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= most;

/** Reads saved progress, quietly dropping anything that is not in the expected shape. */
export function parseProgress(raw: string | null): Progress {
  if (!raw || raw.length > 20_000) return NO_PROGRESS;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return NO_PROGRESS;
  }
  if (typeof value !== "object" || value === null) return NO_PROGRESS;
  const { ideas, question } = value as { ideas?: unknown; question?: unknown };
  const kept: Partial<Record<IdeaId, IdeaProgress>> = {};
  for (const [id, saved] of Object.entries(typeof ideas === "object" && ideas !== null ? ideas : {})) {
    if (!isIdeaId(id) || typeof saved !== "object" || saved === null) continue;
    const { right, gap, due, asked } = saved as Record<string, unknown>;
    const learned = isCount(gap, GAPS.length - 1) && isCount(due, Number.MAX_SAFE_INTEGER);
    if (!isCount(right, RIGHT_TO_LEARN) || !isCount(asked, 1_000_000) || (!learned && (gap !== null || due !== null))) continue;
    kept[id] = { right, asked, gap: learned ? gap : null, due: learned ? due as number : null };
  }
  return { ideas: kept, question: typeof question === "string" && question.length <= 200 ? question : null };
}
