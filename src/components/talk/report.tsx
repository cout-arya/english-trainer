import Link from "next/link";
import { MENTOR } from "@/lib/ai/lesson";
import type { Retry } from "@/lib/interview/store";
import { canFix } from "@/lib/puzzles/puzzles";
import { confidenceChecks, markMistakes, readAreas, type Area, type Level, type Mistake } from "@/lib/talk/report";
import { showDay, showLength } from "@/lib/talk/show";
import { weakWords } from "@/lib/talk/sounds";
import { mainAnswers, type StoredTurn, type Talk } from "@/lib/talk/store";
import { DOTS, habits, splitPraise } from "@/lib/talk/summary";
import { voiceUrl } from "@/lib/talk/voice";
import { Fixes, QuestionReviews } from "../interview/report-parts";
import { Band } from "../look/band";
import { HearButton, HearMyself } from "./hear-button";
import { Mentor } from "./mentor";
import { Part, Parts } from "./part";
import { ReportMaker } from "./report-maker";

/** Mistakes are numbered once, so the talk and the lists point at each other. */
type Numbered = Mistake & { number: number };

const DOT_COLOURS: Record<Level, string> = { Strong: "bg-ess", "Getting there": "bg-friend", "Needs work": "bg-esh" };
const COUNT = ["", "Change this first", "Change these two things first", "Change these three things first"];

export function Report({ talk, canReport, retries = [] }: { talk: Talk; canReport: boolean; retries?: Retry[] }) {
  const spoken = talk.turns.filter((t) => t.speaker === "learner");
  const total = spoken.reduce((sum, t) => sum + t.speechMs, 0);
  const mistakes: Numbered[] = talk.report ? talk.mistakes.map((m, i) => ({ ...m, number: i + 1 })) : [];
  const review = talk.report?.interview;
  const main = talk.plan ? mainAnswers(talk) : undefined;
  const areas = readAreas(
    spoken,
    mistakes,
    review && main && { main, covered: Object.values(review.answers).map((a) => a.covered) },
  );
  const kind = talk.plan ? "interview" : "talk";
  const { headline, rest } = splitPraise((talk.report && talk.praise) || "");
  const top = review ? [] : habits(mistakes, 3);
  const detail = (id: Area["id"]) => areas.find((a) => a.id === id)?.detail ?? "";
  const grammar = mistakes.filter((m) => m.kind !== "vocabulary");

  return (
    <article>
      <Band tone={talk.plan ? "interview" : "friend"} className="py-9 sm:py-12">
        <p className="font-semibold">
          {talk.plan ? `Interview with ${talk.partner.name}` : `${talk.topic.name}, with ${talk.partner.name}`}, {showDay(talk.day)}. You spoke for {showLength(total)}.
        </p>
        <h1 className="mt-2 max-w-[24ch] font-display text-[clamp(2rem,4.8vw,3.5rem)] font-extrabold leading-[1.06]">
          {headline || (talk.report ? "Well done for speaking" : "Well done. That is one more " + kind)}
        </h1>
        {rest && <p className="mt-3 max-w-[60ch] text-lg">{rest}</p>}
        {canReport ? (
          <ReportMaker id={talk.id} kind={kind} hasReport={Boolean(talk.report)} hasLesson={Boolean(talk.lesson)} />
        ) : (
          <p className="mt-5 max-w-[60ch] text-lg">
            This {kind} was short, so there is no report. Say a few more sentences next time to get one.
          </p>
        )}
        {talk.lesson && <Mentor id={talk.id} name={MENTOR.name} parts={talk.lesson.parts} />}
      </Band>

      {review && review.fixes.length > 0 && (
        <Band tone="friend" className="py-10">
          <section aria-labelledby="fixes">
            <h2 id="fixes" className="font-display text-3xl font-extrabold sm:text-4xl">{COUNT[review.fixes.length]}</h2>
            <Fixes talk={talk} fixes={review.fixes} />
          </section>
        </Band>
      )}
      {top.length > 0 && (
        <Band tone="warm" className="py-10">
          <section aria-labelledby="fixes">
            <h2 id="fixes" className="font-display text-3xl font-extrabold sm:text-4xl">{COUNT[top.length]}</h2>
            <ul className="mt-5 grid gap-x-10 gap-y-7 md:grid-cols-3">
              {top.map((habit) => (
                <li key={habit.rule}>
                  <h3 className="font-display text-2xl font-bold leading-tight first-letter:uppercase">{habit.rule}{habit.count > 1 && `, ${habit.count} times`}</h3>
                  <p className="mt-1.5">You said: {habit.said}</p>
                  <p className="text-lg font-bold">Say: {habit.better}</p>
                </li>
              ))}
            </ul>
          </section>
        </Band>
      )}

      {talk.report && (
        <Band className="pt-12">
          <section aria-labelledby="areas">
            <h2 id="areas" className="font-display text-3xl font-extrabold sm:text-4xl">How you did</h2>
            <ul className={`mt-5 grid grid-cols-2 gap-x-5 gap-y-8 ${areas.length > 4 ? "md:grid-cols-5" : "md:grid-cols-4"}`}>
              {areas.map((area) => (
                <li key={area.id}>
                  <div aria-hidden className="flex gap-1.5">
                    {[1, 2, 3].map((dot) => (
                      <span key={dot} className={`size-7 rounded-full ${area.level && dot <= DOTS[area.level] ? DOT_COLOURS[area.level] : "bg-line"}`} />
                    ))}
                  </div>
                  <h3 className="mt-3 text-lg font-bold leading-snug">
                    <a href={`#${area.id}`} className="underline underline-offset-4">{area.name}</a>
                  </h3>
                  <p className="font-bold">{area.level ?? "No result"}</p>
                  <p className="text-[0.9375rem] text-soft">{area.detail}</p>
                </li>
              ))}
            </ul>
          </section>
        </Band>
      )}

      <Band className="py-12">
        <section aria-labelledby="parts">
          <h2 id="parts" className="font-display text-3xl font-extrabold sm:text-4xl">Open what you want to study</h2>
          <Parts>
            {review && (
              <Part id="answers" title="Your answers" summary="With a stronger version of each" tone="tint">
                <QuestionReviews talk={talk} review={review} retries={retries} />
              </Part>
            )}
            {talk.report && (
              <>
                <Part id="grammar" title="Grammar and sentences" summary={detail("grammar")} tone="warm">
                  <MistakeGroups mistakes={grammar} none={`No grammar mistakes were found in this ${kind}.`} />
                </Part>
                <Part id="vocabulary" title="Vocabulary" summary={detail("vocabulary")} tone="tint">
                  <MistakeGroups mistakes={mistakes.filter((m) => m.kind === "vocabulary")} none={`No wrong words were found in this ${kind}.`} />
                  {talk.report.swaps.length > 0 && (
                    <>
                      <h4 className="mt-7 text-xl font-bold">Words you used many times</h4>
                      <ul className="mt-2 grid gap-2 text-lg">
                        {talk.report.swaps.map((swap) => (
                          <li key={swap.word}><strong>{swap.word}</strong>, {swap.count} times. You could also say: {swap.instead.join(", ")}.</li>
                        ))}
                      </ul>
                    </>
                  )}
                </Part>
                <Part id="pronunciation" title="Pronunciation" summary={detail("pronunciation")} tone="warm">
                  <Pronunciation talk={talk} spoken={spoken} />
                </Part>
                <Part id="confidence" title="Fluency and confidence" summary={detail("confidence")} tone="tint">
                  <p className="max-w-[62ch]">Listeners hear confidence in these four things. They are counted from your recording.</p>
                  <ul className="mt-3">
                    {confidenceChecks(spoken, main).map((item) => (
                      <li key={item.name} className="grid gap-x-6 gap-y-1 border-b-2 border-white py-3.5 text-lg sm:grid-cols-[17rem_1fr_1fr]">
                        <span>{item.name}</span>
                        <strong>{item.said}</strong>
                        <span className="text-soft">{item.good ? "Good, keep this" : `Aim for ${item.aim}`}</span>
                      </li>
                    ))}
                  </ul>
                </Part>
              </>
            )}
            <Part
              id="conversation"
              title={`The whole ${kind}`}
              summary={mistakes.length ? "Every line, with mistakes marked" : "Every line"}
              tone="warm"
            >
              <ol className="grid gap-7">
                {talk.turns.map((turn) =>
                  turn.speaker === "learner" ? (
                    <Answer key={turn.id} turn={turn} natural={talk.report?.natural[turn.id]} mistakes={mistakes.filter((m) => m.turnId === turn.id)} />
                  ) : (
                    <li key={turn.id} className="text-soft"><strong>{talk.partner.name}:</strong> {turn.text}</li>
                  ),
                )}
              </ol>
            </Part>
          </Parts>

          <div className="mt-9 flex flex-wrap items-center gap-3">
            {mistakes.some(canFix) && (
              <Link href={`/puzzles?talk=${talk.id}`} className="btn inline-flex items-center bg-ink">Practise these mistakes as puzzles</Link>
            )}
            <Link href={`/${kind}`} className="btn-quiet inline-flex items-center">{talk.plan ? "New interview" : "Talk again"}</Link>
            <Link href="/reports" className="btn-quiet inline-flex items-center">All my reports</Link>
          </div>
        </section>
      </Band>
    </article>
  );
}

function Answer({ turn, natural, mistakes }: { turn: StoredTurn; natural?: string; mistakes: Numbered[] }) {
  return (
    <li className="border-l-4 border-ink pl-5">
      <p className="max-w-[65ch] text-lg leading-loose">
        <strong>You:</strong>{" "}
        {markMistakes(turn.text, mistakes).map((piece, i) => {
          if (piece.mistake === undefined) return <span key={i}>{piece.text}</span>;
          const { number } = mistakes[piece.mistake];
          return (
            <a key={i} href={`#mistake-${number}`} className="bg-esh/10 underline decoration-esh decoration-2 underline-offset-4">
              {piece.text}
              <sup className="ml-0.5 font-bold text-esh"><span className="sr-only">, mistake </span>{number}</sup>
            </a>
          );
        })}
      </p>
      {natural && (
        <p className="mt-2 max-w-[65ch] rounded-md bg-white px-4 py-3 text-lg"><strong>A natural way to say it:</strong> {natural}</p>
      )}
      <p className="mt-1 flex flex-wrap gap-x-5">
        <HearMyself turnId={turn.id} />
        {natural && <HearButton src={voiceUrl("natural", turn.id)}>Hear the natural way</HearButton>}
      </p>
    </li>
  );
}

/** Mistakes about the same point sit together, the most frequent point first. */
function MistakeGroups({ mistakes, none }: { mistakes: Numbered[]; none: string }) {
  if (!mistakes.length) return <p className="text-lg">{none}</p>;
  const groups = [...Map.groupBy(mistakes, (m) => m.rule.toLowerCase() || "other")].sort((a, b) => b[1].length - a[1].length);
  return (
    <div className="grid gap-8">
      {groups.map(([rule, items]) => (
        <div key={rule}>
          <h4 className="text-xl font-bold first-letter:uppercase">{rule}{items.length > 1 && `, ${items.length} times`}</h4>
          <ul className="mt-2.5 grid gap-5">
            {items.map((m) => (
              <li key={m.id} id={`mistake-${m.number}`} className="grid scroll-mt-6 grid-cols-[2.25rem_1fr] rounded-md target:bg-white">
                <span className="text-lg font-bold text-esh">{m.number}</span>
                <div>
                  <p className="text-soft">You said: {m.said}</p>
                  <p className="text-xl font-bold">{m.better}</p>
                  <p className="mt-0.5 max-w-[62ch]">{m.reason}</p>
                  <HearButton src={voiceUrl("correction", m.id)} label={m.better} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function Pronunciation({ talk, spoken }: { talk: Talk; spoken: StoredTurn[] }) {
  const weak = weakWords(spoken.map((t) => t.sounds));
  if (!spoken.some((t) => t.sounds)) {
    return (
      <p className="max-w-[62ch] text-lg">
        Pronunciation was not checked this time. It needs your recording, and
        recordings are not kept. Next time it is checked while you speak.
      </p>
    );
  }
  return (
    <>
      {weak.length === 0 ? (
        <p className="text-lg">Every word that was checked was clear.</p>
      ) : (
        <ul className="grid gap-5">
          {weak.map(({ word }) => {
            const place = talk.lesson?.sounds.findIndex((s) => s.word === word) ?? -1;
            const help = talk.lesson?.sounds[place];
            return (
              <li key={word}>
                <p className="text-xl font-bold">{word}{help?.like && <span className="ml-3 font-normal">say {help.like}</span>}</p>
                {help?.tip && <p className="mt-0.5 max-w-[62ch]">{help.tip}</p>}
                {help && <HearButton src={voiceUrl("word", `${talk.id}.${place}`)} label={word} />}
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-6 max-w-[62ch] text-soft">
        Your words are compared with Indian English, so your accent is not marked
        as a mistake. The check can be wrong, so listen and compare for yourself.
        {talk.plan && " Only your first answer to each question is checked."}
      </p>
    </>
  );
}
