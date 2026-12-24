import marble from "../data/marble-fractions.json" with { type: "json" };

/**
 * The path: sixteen ideas, each built out of ones before it. The order and
 * `buildsOn` come from Marble's prerequisite graph (scripts/update-marble.mjs
 * refuses an order the graph contradicts), not from a chapter list.
 */
export const IDEA_IDS = [
  "half", "equal-parts", "part-of-a-group", "name-a-part",
  "more-than-one", "number-line", "same-amount", "compare",
  "add-same", "add-different", "times", "part-of-a-part",
  "fair-share", "how-many-fit", "share-a-part", "divide",
] as const;

export type IdeaId = (typeof IDEA_IDS)[number];

export type Step = Readonly<{ id: IdeaId; buildsOn: readonly IdeaId[]; topics: (typeof marble.ideas)[number]["topics"] }>;

export const PATH = marble.ideas as unknown as readonly Step[];
export const MARBLE = marble.source;

const byId = new Map(PATH.map((step) => [step.id, step]));

export function isIdeaId(value: unknown): value is IdeaId {
  return typeof value === "string" && byId.has(value as IdeaId);
}

export function stepOf(id: IdeaId) {
  return byId.get(id)!;
}

/** Everything an idea stands on, simplest first, ending with the idea itself. */
export function routeTo(id: IdeaId): IdeaId[] {
  const needed = new Set<IdeaId>();
  const visit = (current: IdeaId) => {
    if (needed.has(current)) return;
    needed.add(current);
    stepOf(current).buildsOn.forEach(visit);
  };
  visit(id);
  return IDEA_IDS.filter((idea) => needed.has(idea));
}
