"use client";

import { useRouter } from "next/navigation";
import type { Retry } from "@/lib/interview/store";
import { compareNumbers } from "@/lib/interview/rounds";
import type { SpeechNumbers } from "@/lib/speech/metrics";
import { TURN_MS } from "@/lib/talk/topics";
import { keepAnswer } from "../baseline/answer-store";
import { RecordButtons } from "../record-buttons";
import { check } from "../request";
import { HearMyself } from "../talk/hear-button";
import { useTimedAnswer } from "../use-timed-answer";
import { NumbersTable } from "./numbers-table";

/** Answers one question again, and shows the first and the latest side by side. */
export function RetryAnswer({
  talkId,
  question,
  first,
  tries,
}: {
  talkId: string;
  question: number;
  first: SpeechNumbers;
  tries: Retry[];
}) {
  const router = useRouter();
  const answer = useTimedAnswer({
    limitMs: TURN_MS,
    send: async (speech) => {
      const response = await check(
        fetch(`/api/talk/${talkId}/retry/${question}`, {
          method: "POST",
          headers: { "content-type": "application/octet-stream" },
          body: speech,
        }),
      );
      await keepAnswer(((await response.json()) as { attemptId: string }).attemptId, speech);
      router.refresh();
    },
  });
  const latest = tries.at(-1);

  return (
    <div className="mt-5">
      {latest && (
        <div className="mb-6" data-testid="retry">
          <h4 className="text-lg font-bold">{tries.length === 1 ? "Your new try" : `Your try number ${tries.length}`}</h4>
          <blockquote className="mt-2 max-w-[65ch] border-l-4 border-ink pl-4 text-lg">{latest.transcript}</blockquote>
          <p className="mt-2"><HearMyself turnId={latest.id} /></p>
          {latest.review.better.length > 0 && (
            <>
              <p className="mt-4 font-bold">Better than your first answer</p>
              <ul className="mt-1 grid max-w-[62ch] list-disc gap-1 pl-6">
                {latest.review.better.map((text) => <li key={text}>{text}</li>)}
              </ul>
            </>
          )}
          <p className="mb-4 mt-4 max-w-[62ch]"><strong>Next time:</strong> {latest.review.next}</p>
          <NumbersTable columns={["First answer", "Latest try"]} rows={compareNumbers([first, latest])} />
        </div>
      )}
      <RecordButtons
        answer={answer}
        start={latest ? "Try once more" : "Try this answer again"}
        sending="Comparing it with your first answer."
      />
    </div>
  );
}
