/**
 * The block world. One long bar is one whole; everything else is made by
 * cutting, stacking and moving pieces of it.
 *
 * A scene is plain data. The 3D stage and the flat SVG stage both draw it with
 * the same orthographic projection, so equal pieces always look equal, and a
 * test can check a build without a browser.
 *
 * Axes: x runs along the bar, y is up, z comes towards the child. The table is
 * y = 0. `at` is the centre of a block.
 */
export type Vec = readonly [number, number, number];

/** A piece keeps the colour of its size: quarters look like quarters everywhere. */
export type Tone = "whole" | "tray" | "ball" | "pick" | "mark" | `d${number}`;

export type Block = Readonly<{
  /** Stable across scenes: a block with the same id moves, it does not blink. */
  id: string;
  at: Vec;
  size: Vec;
  tone: Tone;
  shape?: "box" | "ball";
  /** `ghost` is an empty place to fill; `dim` is there but not in play. */
  look?: "solid" | "ghost" | "dim";
  /** Short label on the block, such as 1/4. Never a sentence. */
  tag?: string;
  /** Tapping the block performs this action. */
  tap?: string;
  /** Id of the block this one was cut from or joined out of. */
  from?: string;
}>;

export type Label = Readonly<{ id: string; at: Vec; text: string }>;
export type Scene = Readonly<{ blocks: readonly Block[]; labels?: readonly Label[] }>;

export const BAR = 12;
export const HIGH = 1.6;
export const DEEP = 3.6;
/** Distance between the centres of two bars lying one behind the other. */
export const ROW = 4.9;
const TRAY_HIGH = 0.3;
/** Height of the top of a tray: where a bar on the tray rests. */
export const ON_TRAY = TRAY_HIGH;

export const toneOf = (parts: number): Tone => (parts === 1 ? "whole" : `d${parts}`);

/** z of the nth bar when several lie on the table; the first is at the back. */
export const rowZ = (index: number, count: number) => (index - (count - 1) / 2) * ROW;

export type BarOptions = Readonly<{
  id: string;
  /** How many equal parts one whole is cut into. */
  parts?: number;
  /** How many of those parts are here, from the left. Defaults to all. */
  take?: number;
  /** Left end of the whole. Defaults to centring one whole on x = 0. */
  left?: number;
  y?: number;
  z?: number;
  gap?: number;
  deep?: number;
  tone?: Tone;
  look?: Block["look"];
  /** Label each part with its name, e.g. 1/4. */
  named?: boolean;
  tag?: (index: number) => string | undefined;
  tap?: (index: number) => string | undefined;
  from?: string;
}>;

/** A bar cut into equal parts. Part widths are exact shares of one whole. */
export function bar({
  id, parts = 1, take = parts, left = -BAR / 2, y = 0, z = 0, gap = 0.14, deep = DEEP,
  tone = toneOf(parts), look, named = false, tag, tap, from,
}: BarOptions): Block[] {
  const width = BAR / parts;
  const seam = parts === 1 ? 0 : Math.min(gap, width * 0.2);
  return Array.from({ length: take }, (_, index) => ({
    id: parts === 1 && take === 1 ? id : `${id}-${index}`,
    at: [left + width * (index + 0.5), y + HIGH / 2, z] as const,
    size: [width - seam, HIGH, deep] as const,
    tone,
    look,
    tag: tag?.(index) ?? (named ? (parts === 1 ? "1" : `1/${parts}`) : undefined),
    tap: tap?.(index),
    from,
  }));
}

/** One solid length of the whole, for amounts too finely cut to draw piece by piece. */
export function length(id: string, wholes: number, options: Readonly<{ left?: number; y?: number; z?: number; tone?: Tone; look?: Block["look"]; tag?: string }> = {}): Block {
  const { left = -BAR / 2, y = 0, z = 0, tone = "whole", look, tag } = options;
  return { id, at: [left + (BAR * wholes) / 2, y + HIGH / 2, z], size: [BAR * wholes, HIGH, DEEP], tone, look, tag };
}

/** The tray shows how long one whole is, even when the bar on it is not whole. */
export function tray(id: string, z = 0, options: Readonly<{ x?: number; y?: number; deep?: number }> = {}): Block {
  const { x = 0, y = 0, deep = DEEP } = options;
  return { id, at: [x, y + TRAY_HIGH / 2, z], size: [BAR + 0.5, TRAY_HIGH, deep + 0.5], tone: "tray" };
}

/** `count` parts of size 1/`parts`, filling one tray after another. */
export function trays(id: string, parts: number, count: number, options: Readonly<{
  trays?: number; z?: number; tone?: Tone; named?: boolean; tap?: (index: number) => string | undefined; from?: string;
}> = {}): Block[] {
  const { trays: shown = Math.max(1, Math.ceil(count / parts)), z = 0, tone, named, tap, from } = options;
  return Array.from({ length: shown }, (_, index) => {
    const here = Math.min(parts, Math.max(0, count - index * parts));
    const at = z + rowZ(index, shown);
    return [
      tray(`${id}-tray-${index}`, at),
      ...bar({
        id: `${id}-${index}`, parts, take: here, y: ON_TRAY, z: at, tone, named, from,
        tap: tap && ((part) => tap(index * parts + part)),
      }).map((block) => (parts === 1 ? { ...block, id: `${id}-${index}-0` } : block)),
    ];
  }).flat();
}

/** Balls set out in equal groups along x, for parts of a group. */
export function balls(id: string, groups: number, each: number, options: Readonly<{
  taken?: number; z?: number; tap?: (group: number) => string | undefined; spread?: number;
  /** Groups in one line; the rest stand in lines behind. */
  across?: number;
}> = {}): Block[] {
  const { taken = 0, z = 0, tap, spread = 1.5, across = groups } = options;
  const columns = Math.ceil(Math.sqrt(each));
  const pitch = 1.5;
  const wide = columns * pitch + spread;
  const deep = Math.ceil(each / columns) * pitch + spread * 2;
  const lines = Math.ceil(groups / across);
  return Array.from({ length: groups * each }, (_, index) => {
    const group = Math.floor(index / each);
    const inside = index % each;
    return {
      id: `${id}-${index}`,
      shape: "ball" as const,
      at: [
        ((group % across) - (across - 1) / 2) * wide + ((inside % columns) - (columns - 1) / 2) * pitch,
        0.65,
        z + (Math.floor(group / across) - (lines - 1) / 2) * deep + (Math.floor(inside / columns) - (Math.ceil(each / columns) - 1) / 2) * pitch,
      ] as const,
      size: [1.3, 1.3, 1.3] as const,
      tone: group < taken ? "pick" as const : "ball" as const,
      tap: tap?.(group),
    };
  });
}

/* ------------------------------------------------------------ projection */

export type View = Readonly<{ yaw: number; pitch: number }>;
export const VIEW: View = { yaw: 0.2, pitch: 0.6 };

/** Screen position of a point (x right, y up) and how near it is to the child. */
export function project([x, y, z]: Vec, { yaw, pitch }: View = VIEW) {
  const along = x * Math.cos(yaw) - z * Math.sin(yaw);
  const away = x * Math.sin(yaw) + z * Math.cos(yaw);
  return {
    x: along,
    y: y * Math.cos(pitch) - away * Math.sin(pitch),
    near: y * Math.sin(pitch) + away * Math.cos(pitch),
  };
}

export function corners({ at, size }: Pick<Block, "at" | "size">): Vec[] {
  return [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [
    at[0] + (x * size[0]) / 2, at[1] + (y * size[1]) / 2, at[2] + (z * size[2]) / 2,
  ] as const)));
}

/** A name as it is written: "3/4" is 3 over 4, and "1 3/4" has a whole in front. Sizes are in scene units. */
export function lettering(text: string, room: number) {
  const [, whole, top, bottom] = /^(?:(\d+) )?([^/]+)\/([^/]+)$/.exec(text) ?? [];
  if (!bottom) {
    const size = Math.min(1, room / (0.62 * Math.max(1, text.length)));
    return { whole: text, size, wide: 0.62 * size * text.length, tall: size };
  }
  const digits = Math.max(top.length, bottom.length);
  const front = whole ? whole.length + 0.3 : 0;
  const size = Math.min(0.78, room / (0.7 * digits + 0.8 * front));
  return { whole, top, bottom, size, wide: size * (0.68 * digits + 0.8 * front), tall: size * 2.1 };
}
export const LABEL_ROOM = 4;

/** The screen rectangle that holds the whole scene, names included. */
export function bounds(scene: Scene, view: View = VIEW) {
  const points = [
    ...scene.blocks.flatMap(corners).map((point) => project(point, view)),
    ...(scene.labels ?? []).flatMap((label) => {
      const [{ x, y }, { wide, tall }] = [project(label.at, view), lettering(label.text, LABEL_ROOM)];
      return [{ x: x - wide / 2, y: y - tall / 2 }, { x: x + wide / 2, y: y + tall / 2 }];
    }),
  ];
  if (points.length === 0) return { left: -1, right: 1, bottom: -1, top: 1 };
  return {
    left: Math.min(...points.map((point) => point.x)),
    right: Math.max(...points.map((point) => point.x)),
    bottom: Math.min(...points.map((point) => point.y)),
    top: Math.max(...points.map((point) => point.y)),
  };
}
