/** The two sounds this app trains. */
export type Sound = "s" | "sh";

export type Word = {
  id: string;
  text: string;
  sound: Sound;
  /** The word that differs only by the S/SH sound. */
  twin: string;
  /** Where the trained sound sits in the word. */
  position: "start" | "end";
};

const PAIRS: [s: string, sh: string, position: Word["position"]][] = [
  ["sip", "ship", "start"],
  ["sea", "she", "start"],
  ["sell", "shell", "start"],
  ["sign", "shine", "start"],
  ["save", "shave", "start"],
  ["sock", "shock", "start"],
  ["same", "shame", "start"],
  ["sort", "short", "start"],
  ["seat", "sheet", "start"],
  ["sore", "shore", "start"],
  ["sun", "shun", "start"],
  ["sift", "shift", "start"],
  ["self", "shelf", "start"],
  ["mess", "mesh", "end"],
  ["plus", "plush", "end"],
];

const words: Word[] = PAIRS.flatMap(([s, sh, position]) => [
  { id: s, text: s, sound: "s" as const, twin: sh, position },
  { id: sh, text: sh, sound: "sh" as const, twin: s, position },
]);

const byId = new Map(words.map((word) => [word.id, word]));

export function findWord(id: string): Word | undefined {
  return byId.get(id);
}

/**
 * Fixed reading order. Twins are 15 places apart, and S and SH do not simply
 * alternate, so the reader has to look at each word.
 */
export const READING_ORDER: Word[] = (() => {
  const first = PAIRS.map(([s, sh], i) => ([0, 3, 4].includes(i % 5) ? s : sh));
  const second = first.map((id) => byId.get(id)!.twin);
  return [...first, ...second].map((id) => byId.get(id)!);
})();

export const LETTERS: Record<Sound, string> = { s: "S", sh: "SH" };

/** How to place the mouth for each sound. */
export const HINTS: Record<Sound, string> = {
  s: "Teeth close, lips spread, tongue tip just behind your teeth.",
  sh: "Lips rounded, tongue pulled slightly back.",
};
