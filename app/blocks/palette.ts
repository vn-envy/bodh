import type { Block, Tone } from "../../lib/blocks";

export type Shades = Readonly<{ top: string; front: string; side: string }>;

export const INK = "#33292f";

const BASE: Partial<Record<Tone, string>> = {
  whole: "#8fa6b8",
  tray: "#f6e3c3",
  ball: "#f2a53c",
  pick: "#ffcf33",
  mark: "#bd3e66",
  d2: "#e2718f",
  d3: "#9aac57",
  d4: "#f0995c",
  d5: "#57aea3",
  d6: "#6fc0dc",
  d8: "#a48bcb",
  d10: "#6d9bd8",
  d12: "#cf8a5b",
};

const SPARE = ["#7fb0a0", "#d58bb0", "#9db45f", "#c9a05a", "#86a2d6", "#c98f76", "#8dbb7e", "#b79ad0"];

function baseOf(tone: Tone) {
  return BASE[tone] ?? SPARE[Number(tone.slice(1)) % SPARE.length];
}

/** Mixes a hex colour towards black (amount < 0) or white (amount > 0). */
export function shade(hex: string, amount: number) {
  const target = amount < 0 ? 0 : 255;
  const strength = Math.abs(amount);
  const channel = (offset: number) => {
    const value = Number.parseInt(hex.slice(offset, offset + 2), 16);
    return Math.round(value + (target - value) * strength).toString(16).padStart(2, "0");
  };
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}

export function colorOf({ tone, look }: Pick<Block, "tone" | "look">) {
  const base = baseOf(tone);
  return look === "dim" ? shade(base, 0.62) : look === "ghost" ? "#ffffff" : base;
}

export function shadesOf(block: Pick<Block, "tone" | "look">): Shades {
  const base = colorOf(block);
  return { top: shade(base, 0.2), front: base, side: shade(base, -0.16) };
}
