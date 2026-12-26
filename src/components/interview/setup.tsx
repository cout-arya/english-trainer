"use client";

import { beginInterview } from "@/app/interview-actions";
import { INTERVIEW_TYPES, INTERVIEWERS, LENGTHS } from "@/lib/interview/plan";
import { toDay } from "@/lib/review";
import { SubmitButton } from "../account/submit-button";
import { Choices } from "../choices";

export function InterviewSetup({ disabled }: { disabled: boolean }) {
  return (
    <form
      action={(form) => {
        form.set("day", toDay(new Date()));
        return beginInterview(form);
      }}
      className="mt-9 grid gap-9"
    >
      <Choices
        name="interviewer"
        legend="Who should interview you?"
        options={INTERVIEWERS.map(({ id, name, role, hint }) => ({ id, name: `${name}, ${role.toLowerCase().replace("hr", "HR")}`, hint }))}
      />
      <Choices name="type" legend="What kind of interview?" options={INTERVIEW_TYPES} />
      <Choices name="length" legend="How long?" options={LENGTHS} />
      <fieldset disabled={disabled}>
        <SubmitButton className="btn bg-ink" waiting="Your interviewer is coming">Start interview</SubmitButton>
      </fieldset>
    </form>
  );
}
