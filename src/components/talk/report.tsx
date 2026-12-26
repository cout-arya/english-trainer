import Link from "next/link";
import type { ReactNode } from "react";
import { MENTOR } from "@/lib/ai/lesson";
import type { Retry } from "@/lib/interview/store";
import { canFix } from "@/lib/puzzles/puzzles";
import { confidenceChecks, markMistakes, readAreas, type Area, type Mistake } from "@/lib/talk/report";
import { showDay, showLength } from "@/lib/talk/show";
import { weakWords } from "@/lib/talk/sounds";
import { mainAnswers, type StoredTurn, type Talk } from "@/lib/talk/store";
import { voiceUrl } from "@/lib/talk/voice";
import { Fixes, QuestionReviews } from "../interview/report-parts";
import { HearButton, HearMyself } from "./hear-button";
import { Mentor } from "./mentor";
import { ReportMaker } from "./report-maker";

/** Mistakes are numbered once, so the talk and the lists point at each other. */
type Numbered = Mistake & { number: number };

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

  return (
    <article>
      <p className="text-soft">{talk.topic.name}{talk.plan && ` with ${talk.partner.name}`}, {showDay(talk.day)}</p>
      <h1 className="mt-1 font-display text-5xl font-semibold">You spoke for {showLength(total)}</h1>
      {talk.report && talk.praise && <p className="mt-5 max-w-[60ch] text-xl">{talk.praise}</p>}

      {canReport ? (
        <ReportMaker id={talk.id} kind={kind} hasReport={Boolean(talk.report)} hasLesson={Boolean(talk.lesson)} />
      ) : (
        <p className="mt-8 max-w-[60ch] text-lg">
          This {kind} was short, so there is no report. Say a few more sentences next time to get one.
        </p>
      )}

      {talk.lesson && <Mentor id={talk.id} name={MENTOR.name} parts={talk.lesson.parts} />}

      {review && review.fixes.length > 0 && (
        <Section
          id="fixes"
          title={review.fixes.length === 1 ? "Change this first" : `${review.fixes.length === 2 ? "Two" : "Three"} things to change first`}
          intro="This is what would make the biggest difference to an interviewer."
        >
          <Fixes talk={talk} fixes={review.fixes} />
        </Section>
      )}

      {talk.report && (
        <Section id="areas" title="How you did">
          <ul className="mt-4 border-t border-line">
            {areas.map((area) => (
              <li key={area.id} className="grid gap-x-6 gap-y-1 border-b border-line py-4 sm:grid-cols-[15rem_9rem_1fr]">
                <a href={`#${area.id}`} className="text-lg underline underline-offset-4">{area.name}</a>
                <span className="text-lg font-bold">{area.level ?? "No result"}</span>
                <span className="text-soft">{area.detail}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {review && (
        <Section
          id="answers"
          title="Your answers"
          intro="Read the advice, then try the answer again. Your new try is compared with the first one."
        >
          <QuestionReviews talk={talk} review={review} retries={retries} />
        </Section>
      )}

      <Section
        id="conversation"
        title={`Your whole ${talk.plan ? "interview" : "conversation"}`}
        intro={mistakes.length ? "Each marked part has a number. Find the same number below to see how to fix it." : undefined}
      >
        <ol className="mt-6 grid gap-7">
          {talk.turns.map((turn) =>
            turn.speaker === "learner" ? (
              <Answer key={turn.id} turn={turn} natural={talk.report?.natural[turn.id]} mistakes={mistakes.filter((m) => m.turnId === turn.id)} />
            ) : (
              <li key={turn.id} className="text-soft"><strong>{talk.partner.name}:</strong> {turn.text}</li>
            ),
          )}
        </ol>
      </Section>

      {talk.report && (
        <>
          <Section id="grammar" title={`Grammar and sentences${level(areas, "grammar")}`}>
            <MistakeGroups mistakes={mistakes.filter((m) => m.kind !== "vocabulary")} none={`No grammar mistakes were found in this ${kind}.`} />
            {mistakes.some(canFix) && (
              <Link href={`/puzzles?talk=${talk.id}`} className="btn-quiet mt-7 inline-flex items-center">Practise these mistakes as puzzles</Link>
            )}
          </Section>

          <Section id="vocabulary" title={`Vocabulary${level(areas, "vocabulary")}`}>
            <MistakeGroups mistakes={mistakes.filter((m) => m.kind === "vocabulary")} none={`No wrong words were found in this ${kind}.`} />
            {talk.report.swaps.length > 0 && (
              <>
                <h3 className="mt-8 text-xl font-bold">Words you used many times</h3>
                <ul className="mt-3 grid gap-2 text-lg">
                  {talk.report.swaps.map((swap) => (
                    <li key={swap.word}><strong>{swap.word}</strong>, {swap.count} times. You could also say: {swap.instead.join(", ")}.</li>
                  ))}
                </ul>
              </>
            )}
          </Section>

          <Section id="pronunciation" title={`Pronunciation${level(areas, "pronunciation")}`}>
            <Pronunciation talk={talk} spoken={spoken} />
          </Section>

          <Section
            id="confidence"
            title={`Fluency and confidence${level(areas, "confidence")}`}
            intro="Listeners hear confidence in these four things. They are counted from your recording."
          >
            <ul className="mt-4 border-t border-line">
              {confidenceChecks(spoken, main).map((item) => (
                <li key={item.name} className="grid gap-x-6 gap-y-1 border-b border-line py-4 text-lg sm:grid-cols-[17rem_1fr_1fr]">
                  <span>{item.name}</span>
                  <strong>{item.said}</strong>
                  <span className="text-soft">{item.good ? "Good, keep this" : `Aim for ${item.aim}`}</span>
                </li>
              ))}
            </ul>
          </Section>
        </>
      )}

      <div className="mt-16 flex flex-wrap gap-3">
        <Link href={`/${kind}`} className="btn inline-flex items-center bg-ink">{talk.plan ? "New interview" : "Talk again"}</Link>
        <Link href="/reports" className="btn-quiet inline-flex items-center">All my reports</Link>
      </div>
    </article>
  );
}

const level = (areas: Area[], id: Area["id"]) => {
  const found = areas.find((a) => a.id === id)?.level;
  return found ? `: ${found.toLowerCase()}` : "";
};

const Section = ({ id, title, intro, children }: { id: string; title: string; intro?: string; children: ReactNode }) => (
  <section id={id} aria-labelledby={`${id}-title`} className="mt-16 scroll-mt-6">
    <h2 id={`${id}-title`} className="font-display text-3xl font-semibold">{title}</h2>
    {intro && <p className="mt-2 max-w-[62ch] text-soft">{intro}</p>}
    {children}
  </section>
);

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
        <p className="mt-3 max-w-[65ch] rounded-md bg-tint px-4 py-3 text-lg"><strong>A natural way to say it:</strong> {natural}</p>
      )}
      <p className="mt-2 flex flex-wrap gap-x-5">
        <HearMyself turnId={turn.id} />
        {natural && <HearButton src={voiceUrl("natural", turn.id)}>Hear the natural way</HearButton>}
      </p>
    </li>
  );
}

/** Mistakes about the same point sit together, the most frequent point first. */
function MistakeGroups({ mistakes, none }: { mistakes: Numbered[]; none: string }) {
  if (!mistakes.length) return <p className="mt-4 text-lg">{none}</p>;
  const groups = [...Map.groupBy(mistakes, (m) => m.rule.toLowerCase() || "other")].sort((a, b) => b[1].length - a[1].length);
  return (
    <div className="mt-6 grid gap-9">
      {groups.map(([rule, items]) => (
        <div key={rule}>
          <h3 className="text-xl font-bold first-letter:uppercase">{rule}{items.length > 1 && `, ${items.length} times`}</h3>
          <ul className="mt-3 grid gap-5">
            {items.map((m) => (
              <li key={m.id} id={`mistake-${m.number}`} className="grid scroll-mt-6 grid-cols-[2.25rem_1fr] target:bg-tint">
                <span className="text-lg font-bold text-esh">{m.number}</span>
                <div>
                  <p className="text-soft">You said: {m.said}</p>
                  <p className="text-xl font-bold">{m.better}</p>
                  <p className="mt-1 max-w-[62ch]">{m.reason}</p>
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
      <p className="mt-4 max-w-[62ch] text-lg">
        Pronunciation was not checked this time. It needs your recording, and
        recordings are not kept. Next time it is checked while you speak.
      </p>
    );
  }
  return (
    <>
      <p className="mt-2 max-w-[62ch] text-soft">
        Your words are compared with Indian English, so your accent is not marked
        as a mistake. The check can be wrong, so listen and compare for yourself.
        {talk.plan && " Only your first answer to each question is checked."}
      </p>
      {weak.length === 0 ? (
        <p className="mt-4 text-lg">Every word that was checked was clear.</p>
      ) : (
        <ul className="mt-4 border-t border-line">
          {weak.map(({ word }) => {
            const place = talk.lesson?.sounds.findIndex((s) => s.word === word) ?? -1;
            const help = talk.lesson?.sounds[place];
            return (
              <li key={word} className="border-b border-line py-4">
                <p className="text-xl font-bold">{word}{help?.like && <span className="ml-3 font-normal">say {help.like}</span>}</p>
                {help?.tip && <p className="mt-1 max-w-[62ch]">{help.tip}</p>}
                {help && <HearButton src={voiceUrl("word", `${talk.id}.${place}`)} label={word} />}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
