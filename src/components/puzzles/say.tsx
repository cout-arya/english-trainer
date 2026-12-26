"use client";

import { useState } from "react";
import type { SayPuzzle } from "@/lib/puzzles/puzzles";
import { RecordButtons } from "../record-buttons";
import { check } from "../request";
import { useTimedAnswer } from "../use-timed-answer";

const LIMIT_MS = 20_000;

/** Says the better sentence aloud. Speech can be heard wrongly, so any number of tries is fine. */
export function Say({
  puzzle,
  onRight,
  onGiveUp,
  onSkip,
}: {
  puzzle: SayPuzzle;
  /** The answer was right, and it is saved. */
  onRight: () => void;
  onGiveUp: () => void;
  /** For a learner who cannot speak where they are. */
  onSkip: () => void;
}) {
  const [heard, setHeard] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  const answer = useTimedAnswer({
    limitMs: LIMIT_MS,
    send: async (speech) => {
      const response = await check(
        fetch(`/api/puzzles/${puzzle.id}/say`, {
          method: "POST",
          headers: { "content-type": "application/octet-stream" },
          body: speech,
        }),
      );
      const result = (await response.json()) as { right: boolean; heard: string };
      if (result.right) onRight();
      else setHeard(result.heard);
    },
  });
  return (
    <div>
      <p className="mt-5 text-lg">
        <span className="block text-soft">{puzzle.own ? "You said:" : "Many people say:"}</span>
        <span className="text-2xl">{puzzle.said}</span>
      </p>
      {shown ? (
        <p className="mt-5 text-lg">
          <span className="block text-soft">Say this:</span>
          <span className="text-2xl font-bold">{puzzle.answer}</span>
        </p>
      ) : (
        <p className="mt-5 text-lg">Press Speak and say it the better way.</p>
      )}
      {heard && answer.phase === "ready" && !answer.error && (
        <div role="status" className="mt-6 max-w-[60ch] border-l-4 border-ink pl-4 text-lg">
          <p>I heard: &ldquo;{heard}&rdquo;</p>
          <p className="mt-1">That is not quite it, or I heard you wrongly. Try once more, a little slower.</p>
        </div>
      )}
      <div className="mt-8">
        <RecordButtons answer={answer} start={heard ? "Try again" : "Speak"} sending="Listening to what you said." />
      </div>
      {answer.phase === "ready" && (
        <div className="mt-5 flex flex-wrap gap-3">
          {!shown && <button type="button" className="btn-quiet" onClick={() => setShown(true)}>Show me the sentence</button>}
          {heard ? (
            <button type="button" className="btn-quiet" onClick={onGiveUp}>Go on</button>
          ) : (
            <button type="button" className="btn-quiet" onClick={onSkip}>I can&rsquo;t speak now</button>
          )}
        </div>
      )}
    </div>
  );
}
