"use client";

import { useState } from "react";
import type { TilePuzzle } from "@/lib/puzzles/puzzles";

const TILE = "min-h-12 rounded-md border-2 px-4 py-2 text-xl";

/** Builds a sentence by tapping words. Tapping a chosen word puts it back. */
export function Tiles({ puzzle, onAnswer }: { puzzle: TilePuzzle; onAnswer: (answer: string) => void }) {
  const [chosen, setChosen] = useState<number[]>([]);
  return (
    <div>
      {puzzle.said && (
        <p className="mt-5 text-lg">
          <span className="block text-soft">{puzzle.own ? "You said:" : "Many people say:"}</span>
          <span className="text-2xl">{puzzle.said}</span>
        </p>
      )}
      <p className="mt-6 text-soft">{puzzle.said ? "Tap the words in the right order. You may not need every word." : "Tap the words in the right order."}</p>
      <div
        role="group"
        aria-label="Your sentence"
        data-testid="sentence"
        className="mt-3 flex min-h-[4.75rem] flex-wrap content-start gap-2 border-b-2 border-ink pb-3"
      >
        {chosen.map((tile) => (
          <button key={tile} type="button" className={`${TILE} border-ink bg-white`} onClick={() => setChosen(chosen.filter((t) => t !== tile))}>
            {puzzle.tiles[tile]}
          </button>
        ))}
      </div>
      <div role="group" aria-label="Words to use" data-testid="words" className="mt-5 flex min-h-12 flex-wrap gap-2">
        {puzzle.tiles.map((word, tile) =>
          chosen.includes(tile) ? (
            <span key={tile} aria-hidden className={`${TILE} border-line bg-tint text-transparent`}>{word}</span>
          ) : (
            <button key={tile} type="button" className={`${TILE} border-line bg-white hover:border-ink`} onClick={() => setChosen([...chosen, tile])}>
              {word}
            </button>
          ),
        )}
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <button type="button" className="btn bg-ink disabled:opacity-40" disabled={!chosen.length} onClick={() => onAnswer(chosen.map((t) => puzzle.tiles[t]).join(" "))}>
          Check answer
        </button>
        <button type="button" className="btn-quiet" onClick={() => onAnswer("")}>Show me</button>
      </div>
    </div>
  );
}
