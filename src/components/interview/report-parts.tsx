import { COVERED_NAMES, mainAnswer, type InterviewReview } from "@/lib/interview/plan";
import type { Retry } from "@/lib/interview/store";
import { TYPE_NAMES } from "@/lib/questions";
import type { Talk } from "@/lib/talk/store";
import { voiceUrl } from "@/lib/talk/voice";
import { RetryAnswer } from "./retry";
import { Stronger } from "./stronger";

/** The most useful changes, with the learner's own words. */
export const Fixes = ({ talk, fixes }: { talk: Talk; fixes: InterviewReview["fixes"] }) => (
  <ol className="mt-6 grid gap-8">
    {fixes.map((fix, i) => (
      <li key={i} className="grid grid-cols-[2.75rem_1fr]">
        <span aria-hidden className="font-display text-3xl font-semibold leading-none text-esh">{i + 1}</span>
        <div className="max-w-[62ch] text-lg">
          <h3 className="text-xl font-bold">{fix.title}</h3>
          <p className="mt-1 text-soft">
            In &ldquo;{talk.plan![fix.question].text}&rdquo; you said: &ldquo;{fix.quote}&rdquo;
          </p>
          <p className="mt-2">{fix.why}</p>
          {fix.instead && <p className="mt-2"><strong>You could say:</strong> {fix.instead}</p>}
        </div>
      </li>
    ))}
  </ol>
);

/** Every question that was reached, with feedback and a way to try again. */
export const QuestionReviews = ({ talk, review, retries }: { talk: Talk; review: InterviewReview; retries: Retry[] }) => (
  <ol className="mt-6 grid gap-12">
    {talk.plan!.map((planned, question) => {
      const first = mainAnswer(talk.turns, question);
      if (!first) return null;
      const feedback = review.answers[question];
      return (
        <li key={question} className="border-t border-line pt-6">
          <p className="text-soft">Question {question + 1}, {TYPE_NAMES[planned.type]}</p>
          <h3 className="mt-1 max-w-[40ch] font-display text-2xl font-semibold">{planned.text}</h3>
          {feedback && (
            <>
              <p className="mt-3 max-w-[62ch] text-lg"><strong>{COVERED_NAMES[feedback.covered]}.</strong> {feedback.note}</p>
              <Stronger text={feedback.stronger} src={voiceUrl("stronger", `${talk.id}.${question}`)} />
            </>
          )}
          <RetryAnswer
            talkId={talk.id}
            question={question}
            first={first}
            tries={retries.filter((r) => r.question === question)}
          />
        </li>
      );
    })}
  </ol>
);
