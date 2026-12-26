import { WORDS } from "@/lib/quests/words";
import { NOTHING, type Gap, type Odd, type Order, type Slip } from "./bank";

type Shared = {
  id: string;
  /** What to do, such as "Fill the gap". */
  title: string;
  /** The point it practises. */
  rule: string;
  why: string;
  /** Whether it was made from the learner's own mistake. */
  own: boolean;
};

export type TilePuzzle = Shared & {
  kind: "tiles";
  /** What was said before, when the puzzle is to put it right. */
  said?: string;
  tiles: string[];
  answer: string;
  /** Other orders that are just as good. */
  also: string[];
};
export type ChoicePuzzle = Shared & {
  kind: "choice";
  /** A sentence with a gap, or a word. */
  text?: string;
  options: string[];
  answer: string;
};
export type SayPuzzle = Shared & { kind: "say"; said: string; answer: string; also: string[] };

export type Puzzle = TilePuzzle | ChoicePuzzle | SayPuzzle;

/** A mistake with a better version, from a report or from the bank. */
export type Fixable = Pick<Slip, "id" | "rule" | "said" | "better" | "reason" | "also">;

/** Ids of the learner's own mistakes in the database begin with c, and those in the bank with m. */
export const OWN_FIX = "fix-c";

const wordsOf = (text: string) => text.trim().split(/\s+/).filter(Boolean);
/** One word without capitals and marks at its ends. Keeps "don't" whole. */
const bare = (word: string) => word.toLowerCase().replaceAll("’", "'").replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
export const bareText = (text: string) => wordsOf(text).map(bare).filter(Boolean).join(" ");

/** Words of one text that the other does not have, counting each one. */
export function missingFrom(text: string, other: string): string[] {
  const left = bareText(other).split(" ");
  return bareText(text).split(" ").filter((word) => {
    const at = left.indexOf(word);
    if (at < 0) return true;
    left.splice(at, 1);
    return false;
  });
}

/** The same mix-up every time for one puzzle, so that nothing jumps when a page loads again. */
function shuffle<T>(items: T[], seed: string): T[] {
  let state = 2166136261;
  for (const letter of seed) state = Math.imul(state ^ letter.charCodeAt(0), 16777619);
  const next = () => {
    state = Math.imul(state ^ (state >>> 15), 2246822507);
    state = Math.imul(state ^ (state >>> 13), 3266489909);
    return ((state ^= state >>> 16) >>> 0) / 4294967296;
  };
  const mixed = [...items];
  for (let i = mixed.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
  }
  return mixed;
}

/** Words that are always written with a capital letter. */
const CAPITAL = /^I(?:['’]\w+)?$/;

/** A capital on the first word would show which one comes first. */
const asTiles = (sentence: string) =>
  wordsOf(sentence).map((word, i) => {
    const plain = word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
    return i || CAPITAL.test(plain) ? plain : plain.charAt(0).toLowerCase() + plain.slice(1);
  }).filter(Boolean);

const EXTRA_TILES = 3;
/** Used when the mistake has no wrong word to leave out. */
const SPARE = ["did", "were", "by", "of"];

const FEW = 2;
const MANY = 11;
const lengthOk = (text: string) => {
  const count = wordsOf(text).length;
  return count >= FEW && count <= MANY;
};

/** Whether a mistake is short and clear enough to build a puzzle from. */
export const canFix = ({ said, better }: Pick<Fixable, "said" | "better">) =>
  lengthOk(better) && !/[/()[\]…_]|\.\.\./.test(better) && wordsOf(said).length <= MANY && bareText(said) !== bareText(better);

export function fixPuzzle(from: Fixable, own: boolean): TilePuzzle {
  const id = `fix-${from.id}`;
  const right = asTiles(from.better);
  const extra = missingFrom(from.said, from.better).slice(0, EXTRA_TILES);
  const spare = SPARE.filter((word) => !bareText(from.better).split(" ").includes(word));
  const tiles = [...right, ...(extra.length ? extra : shuffle(spare, id).slice(0, 1))];
  return {
    kind: "tiles", id, own, tiles: shuffle(tiles, id),
    title: "Build a better sentence",
    rule: from.rule, said: from.said, answer: from.better, also: from.also ?? [], why: from.reason,
  };
}

export const sayPuzzle = (from: Fixable, own: boolean): SayPuzzle => ({
  kind: "say", id: `say-${from.id}`, own, title: "Say it aloud", rule: from.rule, said: from.said, answer: from.better,
  also: from.also ?? [], why: from.reason,
});

export function gapPuzzle(from: Gap, own: boolean): ChoicePuzzle {
  const id = `gap-${from.id}`;
  return {
    kind: "choice", id, own, title: "Fill the gap", rule: from.rule, text: from.text, answer: from.answer,
    options: shuffle([from.answer, ...from.wrong], id), why: from.why,
  };
}

export function orderPuzzle(from: Order): TilePuzzle {
  const id = `order-${from.id}`;
  return {
    kind: "tiles", id, own: false, tiles: shuffle(asTiles(from.sentence), id),
    title: "Put the words in order", rule: "word order", answer: from.sentence, also: from.also ?? [], why: from.why,
  };
}

export function oddPuzzle(from: Odd): ChoicePuzzle {
  const id = `odd-${from.id}`;
  return {
    kind: "choice", id, own: false, title: "Which one does not belong?", rule: "words", answer: from.answer,
    options: shuffle(from.options, id), why: from.why,
  };
}

/** Meanings of other words of the same kind make good wrong answers. */
export function meaningPuzzle(at: number): ChoicePuzzle {
  const from = WORDS[at];
  const id = `word-${from.word}`;
  const others = shuffle(WORDS.filter((w) => w.kind === from.kind && w !== from), id).slice(0, 2);
  return {
    kind: "choice", id, own: false, title: "What does this word mean?", rule: "words", text: from.word, answer: from.meaning,
    options: shuffle([from.meaning, ...others.map((w) => w.meaning)], `${id} options`), why: `For example: “${from.example}”`,
  };
}

/** Whether an answer by tiles or by choice is right. */
export const isRight = (puzzle: Puzzle, answer: string): boolean =>
  puzzle.kind === "choice"
    ? answer === puzzle.answer
    : [puzzle.answer, ...puzzle.also].some((text) => bareText(text) === bareText(answer));

/** The finished sentence, to read and to hear. */
export function sentenceOf(puzzle: Puzzle): string {
  if (puzzle.kind !== "choice" || !puzzle.text?.includes("___")) return puzzle.answer;
  return puzzle.answer === NOTHING ? puzzle.text.replace(/\s*___\s*/, " ").trim() : puzzle.text.replace("___", puzzle.answer);
}

const LONG_FORMS: [RegExp, string][] = [
  [/\bcan't\b/g, "can not"], [/\bcannot\b/g, "can not"], [/\bwon't\b/g, "will not"], [/n't\b/g, " not"], [/\blet's\b/g, "let us"],
  [/'m\b/g, " am"], [/'re\b/g, " are"], [/'ve\b/g, " have"], [/'ll\b/g, " will"], [/\b(he|she|it|that|what|where|who|how|there)'s\b/g, "$1 is"],
];
const NUMBERS = "zero one two three four five six seven eight nine ten eleven twelve".split(" ");

/** Speech in one form, because a transcript can write "I'm" or "2". */
const spokenForm = (text: string) =>
  LONG_FORMS.reduce((all, [form, long]) => all.replace(form, long), bareText(text))
    .split(/\s+/)
    .map((word) => NUMBERS[Number(word)] ?? word)
    .filter((word) => word && !["um", "uh", "mm", "mhmm"].includes(word));

/** Length of the longest run of words that both texts share in order. */
function shared(a: string[], b: string[]): number {
  let row = new Array<number>(b.length + 1).fill(0);
  for (const word of a) {
    const next = [0];
    b.forEach((other, i) => next.push(word === other ? row[i] + 1 : Math.max(row[i + 1], next[i])));
    row = next;
  }
  return row[b.length];
}

/** How much of the sentence must be heard. The rest may have been written down wrongly. */
const ENOUGH = 0.8;

const count = (words: string[], word: string) => words.filter((w) => w === word).length;
/** Words that one list has more often than the other. */
const more = (words: string[], other: string[]) => [...new Set(words)].filter((word) => count(words, word) > count(other, word));

/**
 * Checks a spoken answer. The words that put the mistake right must all be
 * there, and the wrong ones must be gone. When only the order was wrong, the
 * answer must be closer to the right order than the mistake was.
 */
export const heardRight = ({ said, answer, also }: Pick<SayPuzzle, "said" | "answer" | "also">, heard: string): boolean =>
  [answer, ...also].some((sentence) => {
    const [target, wrong, spoken] = [sentence, said, heard].map(spokenForm);
    const [added, removed] = [more(target, wrong), more(wrong, target)];
    const same = shared(target, spoken);
    return (
      added.every((word) => count(spoken, word) >= count(target, word)) &&
      removed.every((word) => count(spoken, word) <= count(target, word)) &&
      same >= target.length * ENOUGH &&
      (added.length + removed.length > 0 || same > shared(target, wrong))
    );
  });
