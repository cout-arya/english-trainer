"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ROUNDS } from "@/lib/interview/rounds";
import type { RoundSet } from "@/lib/interview/store";
import { ANSWER_FRAMES, TYPE_NAMES } from "@/lib/questions";
import { keepAnswer } from "../baseline/answer-store";
import { Keywords } from "../keywords";
import { RecordButtons } from "../record-buttons";
import { check } from "../request";
import { useTimedAnswer } from "../use-timed-answer";

const THINKING_S = 30;
const NEXT = [
  "",
  "Well done. Now say the same thing again, a little faster. Keep the important parts.",
  "Last one. Give the main point, what you did and the result.",
];

/** The three rounds, one after another. */
export function Rounds({ set }: { set: RoundSet }) {
  const router = useRouter();
  const [done, setDone] = useState(set.rounds.length);
  const round = ROUNDS[Math.min(done, ROUNDS.length - 1)];
  const answer = useTimedAnswer({
    limitMs: round.limitMs,
    send: async (speech) => {
      const response = await check(
        fetch(`/api/rounds/${set.id}/${round.step}`, {
          method: "POST",
          headers: { "content-type": "application/octet-stream" },
          body: speech,
        }),
      );
      await keepAnswer(((await response.json()) as { attemptId: string }).attemptId, speech);
      setDone(done + 1);
      if (done + 1 === ROUNDS.length) router.refresh();
    },
  });

  if (done >= ROUNDS.length) return <p role="status" className="text-lg">Adding up your three rounds.</p>;
  return (
    <section aria-label="Three rounds">
      <p className="text-soft">{TYPE_NAMES[set.type]}</p>
      <h1 className="mt-1 max-w-[24ch] font-display text-[clamp(2rem,5vw,3.25rem)] font-bold leading-[1.15]">{set.question}</h1>

      <ol className="mt-7 flex flex-wrap gap-3" aria-label="Rounds">
        {ROUNDS.map((r, i) => (
          <li
            key={r.step}
            aria-current={i === done ? "step" : undefined}
            className={`rounded-md border-2 px-4 py-2 ${i === done ? "border-ink bg-ink font-bold text-white" : i < done ? "border-ink" : "border-line text-soft"}`}
          >
            Round {r.step}: {r.name}{i < done && ", done"}
          </li>
        ))}
      </ol>

      {done === 0 && answer.phase === "ready" ? <Thinking /> : done > 0 && <p className="mt-7 max-w-[60ch] text-lg">{NEXT[done]}</p>}

      <p className="mt-6 max-w-[62ch]">
        <strong>A simple order to follow:</strong> {ANSWER_FRAMES[set.type].join(", then ").toLowerCase()}.
      </p>
      {set.story && answer.phase !== "recording" && (
        <details className="mt-5 max-w-[65ch] rounded-md bg-tint px-5 py-4 text-lg" open={done === 0}>
          <summary className="cursor-pointer font-bold">Your story: {set.story.title}</summary>
          <p className="mt-2">{set.story.situation}</p>
          <p className="mt-2">{set.story.action}</p>
          <p className="mt-2">{set.story.result}</p>
        </details>
      )}
      <Keywords disabled={answer.phase === "sending"} />

      <div className="mt-9">
        <RecordButtons answer={answer} start={`Start round ${round.step}`} sending="Writing down what you said." countdown />
      </div>
    </section>
  );
}

/** A short time to plan. The learner can begin sooner or later. */
function Thinking() {
  const [left, setLeft] = useState(THINKING_S);
  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => setLeft(Math.max(0, THINKING_S - Math.floor((Date.now() - started) / 1000))), 250);
    return () => clearInterval(timer);
  }, []);
  return (
    <p className="mt-7 max-w-[60ch] text-lg">
      Plan your answer and note three keywords.{" "}
      <span className="font-bold tabular-nums">{left > 0 ? `${left} seconds to think.` : "Time to speak."}</span>
    </p>
  );
}
