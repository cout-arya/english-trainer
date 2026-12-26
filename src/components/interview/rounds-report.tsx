import Link from "next/link";
import { COVERED_NAMES } from "@/lib/interview/plan";
import { compareNumbers, ROUNDS, roundsResult } from "@/lib/interview/rounds";
import type { RoundSet } from "@/lib/interview/store";
import { showDay } from "@/lib/talk/show";
import { voiceUrl } from "@/lib/talk/voice";
import { HearMyself } from "../talk/hear-button";
import { Band } from "../look/band";
import { NumbersTable } from "./numbers-table";
import { ReviewMaker } from "./review-maker";
import { Stronger } from "./stronger";

export function RoundsReport({ set }: { set: RoundSet }) {
  return (
    <article>
      <Band tone="interview" className="py-9 sm:py-12">
        <p className="font-semibold">Three rounds, {showDay(set.day)}. &ldquo;{set.question}&rdquo;</p>
        <h1 className="mt-2 max-w-[24ch] font-display text-[clamp(2rem,4.8vw,3.25rem)] font-extrabold leading-[1.08]">{roundsResult(set.rounds)}</h1>
      </Band>
      <Band className="pb-4 pt-9">
        <NumbersTable columns={ROUNDS.map((r) => r.name)} rows={compareNumbers(set.rounds)} />
      </Band>

      {set.review ? (
        <Band tone="tint" className="py-10">
          <section aria-labelledby="feedback">
            <h2 id="feedback" className="font-display text-3xl font-bold">Your answer</h2>
            <p className="mt-3 max-w-[62ch] text-lg"><strong>{COVERED_NAMES[set.review.covered]}.</strong> {set.review.note}</p>
            <Stronger text={set.review.stronger} src={voiceUrl("rounds", set.id)} />
          </section>
        </Band>
      ) : (
        <Band className="py-2"><ReviewMaker id={set.id} /></Band>
      )}

      <Band className="py-11">
        <section aria-labelledby="said">
          <h2 id="said" className="font-display text-3xl font-bold">What you said</h2>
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
      </Band>
    </article>
  );
}
