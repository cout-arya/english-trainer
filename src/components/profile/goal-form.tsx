"use client";

import { useActionState } from "react";
import { submitGoal, type FormState } from "@/app/profile-actions";
import { SubmitButton } from "../account/submit-button";
import { describe, Field } from "../form";
import { MicCheck } from "./mic-check";

const ROLES = ["Software developer", "Full-stack developer", "AI engineer", "Front-end developer", "Back-end developer"];
const MINUTES = ["10", "20", "30"];

export function GoalForm({ goal }: { goal: Record<string, string> | null }) {
  const [state, send] = useActionState<FormState, FormData>(submitGoal, {});
  const values = state.values ?? goal ?? { targetRole: "", interviewDate: "", dailyMinutes: "20" };
  const errors = state.fields ?? {};

  return (
    <form action={send} className="mt-8 grid max-w-2xl gap-9">
      <Field id="targetRole" label="Which job do you want?" hint="Choose one or type your own." error={errors.targetRole}>
        <input
          {...describe("targetRole", true, errors.targetRole)}
          key={values.targetRole}
          defaultValue={values.targetRole}
          list="roles"
          autoComplete="off"
          maxLength={80}
          required
          className="field max-w-md"
        />
        <datalist id="roles">
          {ROLES.map((role) => <option key={role} value={role} />)}
        </datalist>
      </Field>

      <Field
        id="interviewDate"
        label="When is your next interview?"
        hint="Leave this empty if you don't have a date yet."
        error={errors.interviewDate}
      >
        <input
          {...describe("interviewDate", true, errors.interviewDate)}
          key={values.interviewDate}
          type="date"
          defaultValue={values.interviewDate}
          className="field max-w-60"
        />
      </Field>

      <fieldset>
        <legend className="text-lg font-bold">How long can you practise each day?</legend>
        <div className="mt-3 flex flex-wrap gap-3">
          {MINUTES.map((minutes) => (
            <label
              key={minutes}
              className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-md border-2 border-soft bg-white px-4 text-lg has-checked:border-ink has-checked:bg-tint has-checked:font-bold"
            >
              <input
                type="radio"
                name="dailyMinutes"
                value={minutes}
                defaultChecked={values.dailyMinutes === minutes}
                className="size-4 accent-ink"
              />
              {minutes} minutes
            </label>
          ))}
        </div>
        {errors.dailyMinutes && <p className="mt-2 font-bold text-esh">{errors.dailyMinutes}</p>}
      </fieldset>

      <MicCheck />

      <div>
        <SubmitButton className="btn bg-ink" waiting="Saving">
          {goal ? "Save my goal" : "Set my goal"}
        </SubmitButton>
      </div>
    </form>
  );
}
