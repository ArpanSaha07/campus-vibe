/** The four floor colours of the new design. Text on any of them is midnight. */
export const HUES = ["yellow", "pink", "cyan", "lavender"] as const;
export type Hue = (typeof HUES)[number];

/** Written out whole because Tailwind only finds class names it can read. */
export const LIT: Record<Hue, string> = {
  yellow: "lit-yellow",
  pink: "lit-pink",
  cyan: "lit-cyan",
  lavender: "lit-lavender",
};

/** The same colour for the same name everywhere, with nothing stored. */
export function hueFor(key: string): Hue {
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return HUES[hash % HUES.length];
}

/**
 * A colour by place in a grid, for tiles that should alternate. Moves on by one
 * every eight, so a second row of eight does not repeat the one above it.
 */
export const hueAt = (index: number): Hue =>
  HUES[(index + Math.floor(index / 8)) % HUES.length];

const SMALL_WORDS = new Set(["the", "of", "and", "at", "for", "a", "an", "de", "la", "le"]);

/** `Indian Students' Association` → `IS`, `Outing Club` → `OC`, `Improv` → `IM`. */
export function initialsOf(name: string): string {
  const words = name.split(/[\s/&-]+/).filter((word) => /[\p{L}\p{N}]/u.test(word));
  const strong = words.filter((word) => !SMALL_WORDS.has(word.toLowerCase()));
  const used = strong.length > 0 ? strong : words;
  if (used.length === 0) return "?";
  const letters =
    used.length === 1 ? used[0].slice(0, 2) : used[0].charAt(0) + used[1].charAt(0);
  return letters.toUpperCase();
}

/** The same colours without the glow, for shapes too small to hold one. */
export const FLAT: Record<Hue, string> = {
  yellow: "bg-neon-yellow",
  pink: "bg-neon-pink",
  cyan: "bg-neon-cyan",
  lavender: "bg-neon-lavender",
};
