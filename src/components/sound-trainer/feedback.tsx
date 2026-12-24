import type { Drill } from "@/lib/drills";
import { overallResult, type SoundResult } from "@/lib/speech/classify";
import { HINTS, LETTERS, type Sound } from "@/lib/words";

const other = (sound: Sound): Sound => (sound === "s" ? "sh" : "s");

/** Says in words what the marks on the text show. */
export function Feedback({ drill, results }: { drill: Drill; results: SoundResult[][] }) {
  const sounds = drill.words.flatMap((word, w) =>
    word.sounds.map((sound, i) => ({
      word: word.pieces.map((p) => p.text).join("").replace(/\.$/, ""),
      sound,
      result: results[w][i],
    })),
  );
  const swaps = sounds.filter((s) => s.result === "swapped").length;
  const overall = overallResult(sounds.map((s) => s.result));
  const once = (result: SoundResult) => [
    ...new Map(
      sounds.filter((s) => s.result === result).map((s) => [`${s.word} ${s.sound}`, s]),
    ).values(),
  ];
  const swapped = once("swapped");
  const unsure = once("unsure");

  return (
    <div data-testid="feedback">
      <p className="font-display text-3xl font-semibold">
        {overall === "clear" && "Every S and SH was clear"}
        {overall === "swapped" && (swaps === 1 ? "One sound was swapped" : `${swaps} sounds were swapped`)}
        {overall === "unsure" && "Not sure about this one"}
      </p>
      {swapped.length > 0 && (
        <ul className="mt-3 grid max-w-[60ch] gap-2 text-lg">
          {swapped.map(({ word, sound }) => (
            <li key={`${word} ${sound}`}>
              In <strong>{word}</strong>, your {LETTERS[sound]} sounded like{" "}
              {LETTERS[other(sound)]}. {HINTS[sound]}
            </li>
          ))}
        </ul>
      )}
      {unsure.length > 0 && (
        <p className="mt-3 max-w-[60ch] text-lg">
          {unsure.length === sounds.length ? (
            "The scoring could not hear your sounds well enough. Say the whole phrase a little louder."
          ) : (
            <>
              The scoring was not sure about{" "}
              {new Intl.ListFormat("en").format([...new Set(unsure.map((s) => s.word))])}.
            </>
          )}{" "}
          This is not counted as a mistake.
        </p>
      )}
      {overall === "swapped" && (
        <p className="mt-3 text-soft">This comes back tomorrow. Try it again now while it is fresh.</p>
      )}
    </div>
  );
}
