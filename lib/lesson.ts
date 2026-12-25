import { compare, equals, simplify, type Fraction } from "./fraction.ts";
import type { Scene } from "./blocks.ts";
import type { Problem } from "./problem.ts";
import type { IdeaId } from "./path.ts";
import { t, type Text } from "./text.ts";

/** One moment: one sentence, and the blocks it is about. */
export type Frame = Readonly<{ say: Text; scene: Scene }>;

export type Action = Readonly<{ act: string; label: Text }>;

/** What a build shows for a state. Tapping blocks and pressing buttons do the same actions. */
export type BuildView = Frame & Readonly<{ actions?: readonly Action[]; done?: boolean }>;

/** A build is a tiny state machine, so it can be played and checked without a screen. */
export type Build<State = unknown> = Readonly<{
  start: State;
  view(state: State): BuildView;
  /** Returns the same state when the action does nothing. */
  act(state: State, action: string): State;
}>;

/** Hides the state type so builds of every shape can sit in one list. */
export const build = <State>(definition: Build<State>) => definition as unknown as Build;

/** One thing for the child to do. */
export type Task = Readonly<{
  say: Text;
  /** The blocks, given what has been tapped so far in this task, in order. Tapping something twice does nothing. */
  scene(picked: readonly string[]): Scene;
  /** How many different taps finish the task; one unless said otherwise. */
  need?: number;
  /** Offers a button instead of blocks to tap. */
  button?: Text;
  /** What there is to notice when the taps do not work out. The child then tries again. */
  notice?(picked: readonly string[]): Text | null;
}>;

type AtTask = Readonly<{ task: number; picked: readonly string[]; noticed: Text | null }>;

/** A build made of tasks that follow one another, ending on a finished picture. */
export function tasks(list: readonly Task[], end: Frame): Build {
  return build<AtTask>({
    start: { task: 0, picked: [], noticed: null },
    view({ task, picked, noticed }) {
      if (task >= list.length) return { ...end, done: true };
      const { say, scene, button } = list[task];
      if (noticed) return { say: noticed, scene: withoutTaps(scene(picked)), actions: [{ act: "again", label: t("फिर से करो", "Try again") }] };
      return { say, scene: scene(picked), actions: button ? [{ act: "go", label: button }] : undefined };
    },
    act(state, action) {
      const { task, picked, noticed } = state;
      if (task >= list.length) return state;
      const { scene, need = 1, button, notice } = list[task];
      if (noticed) return action === "again" ? { task, picked: [], noticed: null } : state;
      const offered = button ? action === "go" : scene(picked).blocks.some((block) => block.tap === action);
      if (!offered || picked.includes(action)) return state;
      const next = [...picked, action];
      if (next.length < need) return { task, picked: next, noticed: null };
      const wrong = notice?.(next) ?? null;
      return wrong ? { task, picked: next, noticed: wrong } : { task: task + 1, picked: [], noticed: null };
    },
  });
}

const withoutTaps = (scene: Scene): Scene => ({ ...scene, blocks: scene.blocks.map((block) => ({ ...block, tap: undefined })) });

/** A known wrong answer and what to say about it; a number is how many blocks were taken. */
export type Slip = Readonly<{ value: Fraction | string | number; say: Text }>;

export type Question = Readonly<{
  /** Lets a test recompute the answer independently of the author. */
  problem?: Problem;
  ask: Text;
  scene?: Scene;
  answer:
    /** Typed. `boxes` is what the answer pad offers; any equal amount is right unless `simplest`. */
    | Readonly<{ kind: "amount"; value: Fraction; boxes: "whole" | "fraction" | "mixed"; simplest?: boolean }>
    | Readonly<{ kind: "choice"; options: readonly Readonly<{ id: string; label: Text }>[]; right: string }>
    /** Tap blocks to take them. Blocks to choose from have `tap: "take:<n>"`. */
    | Readonly<{ kind: "take"; count: number }>
    /** Tap the one right block. */
    | Readonly<{ kind: "spot"; right: string }>;
  slips?: readonly Slip[];
  /** The same numbers worked through with blocks, shown after a miss. */
  show: readonly Frame[];
}>;

export type Idea = Readonly<{
  id: IdeaId;
  title: Text;
  /** What the child can say once this idea is theirs. */
  gist: Text;
  /** The picture of the idea on the path. */
  cover: Scene;
  build: Build;
  why: readonly Frame[];
  /** Any whole-number seed gives a complete question; new seeds give new numbers. */
  question(seed: number): Question;
}>;

export type Reply = Fraction | string | number;
export type Mark = Readonly<{ right: boolean; say: Text | null; almost?: boolean }>;

const isFraction = (value: unknown): value is Fraction => typeof value === "object" && value !== null && "d" in value;

export function mark(question: Question, reply: Reply): Mark {
  const { answer, slips = [] } = question;
  const slip = slips.find(({ value }) => (isFraction(value) && isFraction(reply)
    ? value.n === reply.n && value.d === reply.d
    : value === reply))
    ?? slips.find(({ value }) => isFraction(value) && isFraction(reply) && equals(value, reply));
  const missed: Mark = { right: false, say: slip?.say ?? null };
  switch (answer.kind) {
    case "amount": {
      if (!isFraction(reply) || compare(reply, answer.value) !== 0) return missed;
      const lowest = simplify(reply);
      return answer.simplest && (lowest.n !== reply.n || lowest.d !== reply.d)
        ? { right: false, almost: true, say: null }
        : { right: true, say: null };
    }
    case "choice": return reply === answer.right ? { right: true, say: null } : missed;
    case "spot": return reply === answer.right ? { right: true, say: null } : missed;
    case "take": return reply === answer.count ? { right: true, say: null }
      : { right: false, say: slip?.say ?? t(`तुमने ${reply} ${reply === 1 ? "उठाया" : "उठाए"}। चलो पट्टी से देखें।`, `You took ${reply}. Let's look with blocks.`) };
  }
}
