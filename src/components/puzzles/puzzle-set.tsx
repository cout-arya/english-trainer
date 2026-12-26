"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { isRight, sentenceOf, type Puzzle } from "@/lib/puzzles/puzzles";
import { POINTS } from "@/lib/quests/game";
import { voiceUrl } from "@/lib/talk/voice";
import { Bar } from "../quests/bar";
import { check } from "../request";
import { HearButton } from "../talk/hear-button";
import { Choice } from "./choice";
import { Say } from "./say";
import { Tiles } from "./tiles";

type Props = { puzzles: Puzzle[]; spare: Puzzle | null; canSpeak: boolean };

/** Spoken puzzles need Deepgram, so without it the spare takes their place. */
const usable = (puzzles: Puzzle[], spare: Puzzle | null, canSpeak: boolean) =>
  canSpeak ? puzzles : puzzles.flatMap((p) => (p.kind !== "say" ? [p] : spare ? [spare] : []));

/** One set of puzzles, one at a time, with help after each. */
export function PuzzleSet({ puzzles, spare, canSpeak }: Props) {
  const [list, setList] = useState(() => usable(puzzles, spare, canSpeak));
  const [at, setAt] = useState(0);
  const [results, setResults] = useState<{ puzzle: Puzzle; right: boolean }[]>([]);
  /** An answer that could not be saved. */
  const [unsaved, setUnsaved] = useState<{ id: string; answer: string } | null>(null);
  /** Answers on their way to the server. */
  const [saving, setSaving] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const puzzle = list[at];
  const result = results[at];

  // Moves screen readers and the keyboard to each new puzzle.
  useEffect(() => {
    if (at) heading.current?.focus();
  }, [at]);

  async function save(id: string, answer: string) {
    setUnsaved(null);
    setSaving((n) => n + 1);
    try {
      await check(
        fetch(`/api/puzzles/${id}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ answer }),
        }),
      );
    } catch {
      setUnsaved({ id, answer });
    } finally {
      setSaving((n) => n - 1);
    }
  }

  function answered(right: boolean, answer?: string) {
    setResults([...results, { puzzle, right }]);
    // A spoken answer that was right is saved already.
    if (answer !== undefined) void save(puzzle.id, answer);
  }

  function skip() {
    const free = spare && !list.some((p) => p.id === spare.id) ? spare : null;
    setList(list.flatMap((p, i) => (i !== at ? [p] : free ? [free] : [])));
  }

  if (!puzzle) {
    return (
      <Finished
        results={results}
        saving={saving > 0}
        unsaved={unsaved && (() => void save(unsaved.id, unsaved.answer))}
        heading={heading}
      />
    );
  }

  return (
    <div className="mt-4">
      <p className="mb-2 text-soft" data-testid="place">Puzzle {at + 1} of {list.length}</p>
      <Bar done={results.length} target={list.length} label="Puzzles done" />
      <h2 ref={heading} tabIndex={-1} className="mt-8 font-display text-4xl font-semibold outline-none">{puzzle.title}</h2>
      {puzzle.own && <p className="mt-2 font-bold">Made from your own mistake</p>}

      {result ? (
        <Feedback key={puzzle.id} puzzle={puzzle} right={result.right} last={at + 1 === list.length} onNext={() => setAt(at + 1)} />
      ) : puzzle.kind === "tiles" ? (
        <Tiles key={puzzle.id} puzzle={puzzle} onAnswer={(answer) => answered(isRight(puzzle, answer), answer)} />
      ) : puzzle.kind === "choice" ? (
        <Choice key={puzzle.id} puzzle={puzzle} onAnswer={(answer) => answered(isRight(puzzle, answer), answer)} />
      ) : (
        <Say key={puzzle.id} puzzle={puzzle} onRight={() => answered(true)} onGiveUp={() => answered(false, "")} onSkip={skip} />
      )}
      {unsaved && <NotSaved onRetry={() => void save(unsaved.id, unsaved.answer)} />}
    </div>
  );
}

const NotSaved = ({ onRetry }: { onRetry: () => void }) => (
  <p role="alert" className="mt-6 max-w-[60ch] border-l-4 border-ink pl-4 text-lg">
    Your answer was not saved. Check your connection.{" "}
    <button type="button" className="min-h-9 font-bold underline underline-offset-4" onClick={onRetry}>Save it again</button>
  </p>
);

function Feedback({ puzzle, right, last, onNext }: { puzzle: Puzzle; right: boolean; last: boolean; onNext: () => void }) {
  const next = useRef<HTMLButtonElement>(null);
  useEffect(() => next.current?.focus(), []);
  const isMeaning = puzzle.id.startsWith("word-");
  return (
    <div>
      <div role="status" className="mt-6 rounded-md bg-tint px-6 py-5">
        <p className="text-xl font-bold">{right ? "Yes, that’s right." : "Not this time. Here is the answer."}</p>
        <p className="mt-3 max-w-[40ch] font-display text-3xl font-semibold leading-snug" data-testid="answer">
          {isMeaning && puzzle.kind === "choice" ? `${puzzle.text}: ${puzzle.answer}` : sentenceOf(puzzle)}
        </p>
        <p className="mt-3 max-w-[60ch] text-lg">{puzzle.why}</p>
      </div>
      {!puzzle.id.startsWith("odd-") && !isMeaning && <p className="mt-3"><HearButton src={voiceUrl("puzzle", puzzle.id)}>Hear it</HearButton></p>}
      <button ref={next} type="button" className="btn mt-6 bg-ink" onClick={onNext}>{last ? "Finish" : "Next puzzle"}</button>
    </div>
  );
}

function Finished({
  results,
  saving,
  unsaved,
  heading,
}: {
  results: { puzzle: Puzzle; right: boolean }[];
  saving: boolean;
  /** Saves an answer again, when one is not saved yet. */
  unsaved: (() => void) | null;
  heading: React.RefObject<HTMLHeadingElement | null>;
}) {
  const router = useRouter();
  const [opening, start] = useTransition();
  const right = results.filter((r) => r.right).length;
  const back = results.filter((r) => !r.right);
  return (
    <div className="mt-6">
      <h2 ref={heading} tabIndex={-1} className="font-display text-5xl font-semibold outline-none">
        {results.length ? `${right} of ${results.length} right` : "Nothing left in this set"}
      </h2>
      {results.length > 0 && <p className="mt-4 text-xl">You earned {results.length * POINTS.puzzle} points. Wrong answers count too, because you practised.</p>}
      {back.length > 0 && (
        <section aria-labelledby="back" className="mt-9">
          <h3 id="back" className="text-xl font-bold">{back.length === 1 ? "This one comes back tomorrow" : "These come back tomorrow"}</h3>
          <ul className="mt-3 grid gap-2 text-lg">
            {back.map(({ puzzle }) => (
              <li key={puzzle.id} className="border-l-4 border-ink pl-4">
                {puzzle.id.startsWith("word-") && puzzle.kind === "choice" ? `${puzzle.text}: ${puzzle.answer}` : sentenceOf(puzzle)}
              </li>
            ))}
          </ul>
        </section>
      )}
      {unsaved && <NotSaved onRetry={unsaved} />}
      {/* The next page counts these answers, so they are saved first. */}
      {saving ? (
        <p role="status" className="mt-10 text-lg font-bold">Saving your answers.</p>
      ) : (
        <div className="mt-10 flex flex-wrap gap-3">
          <button type="button" className="btn bg-ink disabled:opacity-60" disabled={opening} onClick={() => start(() => router.refresh())}>
            {opening ? "Choosing" : "More puzzles"}
          </button>
          <Link href="/quests" className="btn-quiet inline-flex items-center">Back to quests</Link>
        </div>
      )}
    </div>
  );
}
