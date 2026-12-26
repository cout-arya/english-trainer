"use client";

import { useState } from "react";
import type { ChoicePuzzle } from "@/lib/puzzles/puzzles";

export function Choice({ puzzle, onAnswer }: { puzzle: ChoicePuzzle; onAnswer: (answer: string) => void }) {
  const [chosen, setChosen] = useState<string | null>(null);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (chosen) onAnswer(chosen);
      }}
    >
      {puzzle.text && (
        <p className="mt-5 max-w-[34ch] font-display text-3xl font-semibold leading-snug">
          <span aria-hidden>{puzzle.text.replace("___", "______")}</span>
          <span className="sr-only">{puzzle.text.replace("___", "(gap)")}</span>
        </p>
      )}
      <fieldset className="mt-7">
        <legend className="sr-only">Choose one</legend>
        <div className="grid max-w-xl gap-3">
          {puzzle.options.map((option) => (
            <label
              key={option}
              className="flex min-h-14 cursor-pointer items-center gap-4 rounded-md border-2 border-line bg-white px-5 py-3 text-xl hover:border-ink has-checked:border-ink has-checked:bg-tint has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ink"
            >
              <input
                type="radio"
                name={puzzle.id}
                value={option}
                checked={chosen === option}
                onChange={() => setChosen(option)}
                className="size-5 shrink-0 accent-ink"
              />
              {option}
            </label>
          ))}
        </div>
      </fieldset>
      <button type="submit" className="btn mt-8 bg-ink disabled:opacity-40" disabled={!chosen}>Check answer</button>
    </form>
  );
}
