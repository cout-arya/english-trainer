import { COVERED_NAMES, mainAnswer, type InterviewReview } from "@/lib/interview/plan";
import type { Retry } from "@/lib/interview/store";
import { TYPE_NAMES } from "@/lib/questions";
import type { Talk } from "@/lib/talk/store";
import { voiceUrl } from "@/lib/talk/voice";
import { RetryAnswer } from "./retry";
import { Stronger } from "./stronger";

/** The most useful changes. What was said and what to say instead open on demand. */
export const Fixes = ({ talk, fixes }: { talk: Talk; fixes: InterviewReview["fixes"] }) => (
  <ol className={`mt-5 grid items-start gap-x-10 gap-y-7 ${fixes.length > 1 ? "md:grid-cols-3" : ""}`}>
    {fixes.map((fix, i) => (
      <li key={i}>
        <h3 className="font-display text-2xl font-bold leading-tight">{fix.title}</h3>
        <p className="mt-1.5 max-w-[60ch]">{fix.why}</p>
        <details className="mt-2">
          <summary className="inline-flex min-h-11 items-center font-bold underline underline-offset-4">See how</summary>
          <p className="mt-1 max-w-[60ch]">
            In &ldquo;{talk.plan![fix.question].text}&rdquo; you said: &ldquo;{fix.quote}&rdquo;
          </p>
          {fix.instead && <p className="mt-2 max-w-[60ch] rounded-md bg-white px-4 py-3"><strong>You could say:</strong> {fix.instead}</p>}
        </details>
      </li>
    ))}
  </ol>
);

/** Every question that was reached, with feedback and a way to try again. */
export const QuestionReviews = ({ talk, review, retries }: { talk: Talk; review: InterviewReview; retries: Retry[] }) => (
  <>
    <p className="max-w-[62ch]">Read the advice, then try the answer again. Your new try is compared with the first one.</p>
    <ol className="mt-5 grid gap-10">
      {talk.plan!.map((planned, question) => {
        const first = mainAnswer(talk.turns, question);
        if (!first) return null;
        const feedback = review.answers[question];
        return (
          <li key={question} className="border-t-2 border-white pt-5">
            <p className="text-soft">Question {question + 1}, {TYPE_NAMES[planned.type]}</p>
            <h4 className="mt-0.5 max-w-[40ch] font-display text-2xl font-bold leading-tight">{planned.text}</h4>
            {feedback && (
              <>
                <p className="mt-2.5 max-w-[62ch] text-lg"><strong>{COVERED_NAMES[feedback.covered]}.</strong> {feedback.note}</p>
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
  </>
);
