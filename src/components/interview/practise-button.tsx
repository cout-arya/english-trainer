"use client";

import { beginRounds } from "@/app/interview-actions";
import { toDay } from "@/lib/review";
import { SubmitButton } from "../account/submit-button";

/** Starts three rounds of one question or story. */
export const PractiseButton = ({ question, story, label }: { question?: string; story?: string; label: string }) => (
  <form
    action={(form) => {
      form.set("day", toDay(new Date()));
      return beginRounds(form);
    }}
  >
    {question && <input type="hidden" name="question" value={question} />}
    {story && <input type="hidden" name="story" value={story} />}
    <SubmitButton className="btn-quiet" waiting="Opening">
      Practise <span className="sr-only">{label}</span>
    </SubmitButton>
  </form>
);
