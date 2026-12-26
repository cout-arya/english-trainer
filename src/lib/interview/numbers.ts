const SMALL = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const BIG: Record<string, number> = { hundred: 100, thousand: 1000, lakh: 100_000, million: 1_000_000, crore: 10_000_000 };

/** Every number in a text, written as digits or as words. */
export function numbersIn(text: string): number[] {
  const words = text.toLowerCase().replace(/(\d),(?=\d)/g, "$1").match(/\d+(?:\.\d+)?|[a-z]+/g) ?? [];
  const found: number[] = [];
  let total = 0;
  let current: number | null = null;
  const close = () => {
    if (current !== null) found.push(total + current);
    total = 0;
    current = null;
  };
  for (const word of words) {
    const small = SMALL.indexOf(word);
    const ten = TENS.indexOf(word);
    if (/^\d/.test(word)) {
      close();
      current = Number(word);
    } else if (ten >= 0) {
      if (current !== null && current % 100 !== 0) close();
      current = (current ?? 0) + (ten + 2) * 10;
    } else if (small >= 0) {
      // "two hundred five" and "twenty five" go on. "two three" starts again.
      if (current !== null && !(current % 100 === 0 || (small < 10 && current % 10 === 0))) close();
      current = (current ?? 0) + small;
    } else if (BIG[word] && current !== null) {
      if (word === "hundred") current *= 100;
      else {
        total += current * BIG[word];
        current = 0;
      }
    } else if (word !== "and" || current === null) close();
  }
  close();
  return found;
}

export const sentencesIn = (text: string) => text.trim().split(/(?<=[.!?…])\s+/).filter(Boolean);

/**
 * Removes sentences with a number that is in none of the sources. A made-up
 * number in a practised answer would be a lie in a real interview.
 */
export function withoutInventedNumbers(text: string, sources: string[]): string {
  const known = new Set(sources.flatMap(numbersIn));
  return sentencesIn(text)
    // "One" is mostly just a word, as in "one of my friends".
    .filter((sentence) => numbersIn(sentence).every((n) => n <= 1 || known.has(n)))
    .join(" ");
}
