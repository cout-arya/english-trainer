import Link from "next/link";
import { showLength } from "@/lib/talk/show";
import type { Talk } from "@/lib/talk/store";
import { Lines } from "./conversation";
import { HearButton } from "./hear-button";
import { ReviewAgain } from "./review-again";

export function Report({ talk, canReview }: { talk: Talk; canReview: boolean }) {
  const spoken = talk.turns.filter((t) => t.speaker === "learner");
  const total = spoken.reduce((sum, t) => sum + t.speechMs, 0);
  const longest = Math.max(0, ...spoken.map((t) => t.speechMs));

  return (
    <section>
      <h1 className="font-display text-5xl font-semibold">You spoke for {showLength(total)}</h1>
      <p className="mt-4 max-w-[60ch] text-lg">
        You answered {spoken.length} {spoken.length === 1 ? "time" : "times"}, and your longest answer was {showLength(longest)}.
        {talk.praise && <> <strong className="font-bold">{talk.praise}</strong></>}
      </p>

      {talk.praise ? (
        talk.corrections.length > 0 ? (
          <>
            <h2 className="mt-12 font-display text-3xl font-semibold">Say it better next time</h2>
            <p className="mt-2 max-w-[60ch] text-soft">Listen to each better sentence, then say it aloud twice.</p>
            <ol className="mt-5 grid max-w-3xl gap-8" data-testid="corrections">
              {talk.corrections.map((c) => (
                <li key={c.id} className="border-l-4 border-ink pl-5">
                  <p className="text-soft">You said: {c.said}</p>
                  <p className="mt-1 text-2xl font-bold">{c.better}</p>
                  <p className="mt-2">{c.reason}</p>
                  <HearButton src={`/api/voice/correction/${c.id}`} />
                </li>
              ))}
            </ol>
          </>
        ) : (
          <p className="mt-8 max-w-[60ch] text-lg">There were no clear mistakes to fix. Try a new topic, or give longer answers next time.</p>
        )
      ) : canReview ? (
        <ReviewAgain id={talk.id} />
      ) : (
        <p className="mt-8 max-w-[60ch] text-lg">This talk was short, so there is no feedback yet. Say a few more sentences next time to get some.</p>
      )}

      <Link href="/talk" className="btn mt-12 inline-flex items-center bg-ink">Talk again</Link>

      <details className="mt-12 max-w-[65ch] border-t border-line pt-5">
        <summary className="cursor-pointer text-lg font-bold">Read the whole talk</summary>
        <Lines turns={talk.turns} partner={talk.partner.name} />
      </details>
    </section>
  );
}
