import Link from "next/link";
import { COVERED_NAMES } from "@/lib/interview/plan";
import { compareNumbers, ROUNDS, roundsResult } from "@/lib/interview/rounds";
import type { RoundSet } from "@/lib/interview/store";
import { showDay } from "@/lib/talk/show";
import { voiceUrl } from "@/lib/talk/voice";
import { HearMyself } from "../talk/hear-button";
import { NumbersTable } from "./numbers-table";
import { ReviewMaker } from "./review-maker";
import { Stronger } from "./stronger";

export function RoundsReport({ set }: { set: RoundSet }) {
  return (
    <article>
      <p className="text-soft">Three rounds, {showDay(set.day)}</p>
      <h1 className="mt-1 max-w-[28ch] font-display text-4xl font-semibold leading-tight">{set.question}</h1>
      <p className="mt-5 max-w-[60ch] text-xl">{roundsResult(set.rounds)}</p>
      <div className="mt-6">
        <NumbersTable columns={ROUNDS.map((r) => r.name)} rows={compareNumbers(set.rounds)} />
      </div>

      {set.review ? (
        <section aria-labelledby="feedback" className="mt-12">
          <h2 id="feedback" className="font-display text-3xl font-semibold">Your answer</h2>
          <p className="mt-3 max-w-[62ch] text-lg"><strong>{COVERED_NAMES[set.review.covered]}.</strong> {set.review.note}</p>
          <Stronger text={set.review.stronger} src={voiceUrl("rounds", set.id)} />
        </section>
      ) : (
        <ReviewMaker id={set.id} />
      )}

      <section aria-labelledby="said" className="mt-12">
        <h2 id="said" className="font-display text-3xl font-semibold">What you said</h2>
        <ol className="mt-5 grid gap-7">
          {set.rounds.map((round, i) => (
            <li key={round.id} className="border-l-4 border-ink pl-5">
              <p className="font-bold">Round {round.step}, {ROUNDS[i].name}</p>
              <p className="mt-1 max-w-[65ch] text-lg">{round.transcript}</p>
              <p className="mt-1"><HearMyself turnId={round.id} /></p>
            </li>
          ))}
        </ol>
      </section>

      <div className="mt-14 flex flex-wrap gap-3">
        <Link href="/rounds" className="btn inline-flex items-center bg-ink">Practise another question</Link>
        <Link href="/interview" className="btn-quiet inline-flex items-center">Start an interview</Link>
      </div>
    </article>
  );
}
