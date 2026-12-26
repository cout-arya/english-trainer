"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { deleteQuestion, submitQuestion, type FormState } from "@/app/profile-actions";
import { ANSWER_FRAMES, QUESTION_TYPES, TYPE_NAMES, type Question, type QuestionType } from "@/lib/questions";
import { SubmitButton } from "../account/submit-button";
import { describe, Field } from "../form";
import { PractiseButton } from "../interview/practise-button";

const SOURCES: Record<Question["source"], string> = {
  resume: "From your resume",
  job: "From the job",
  own: "Added by you",
  starter: "Starter",
};

export function QuestionBank({ questions, isNew }: { questions: Question[]; isNew: boolean }) {
  const [type, setType] = useState<QuestionType | "all">("all");
  const [deleting, start] = useTransition();
  const shown = questions.filter((q) => type === "all" || q.type === type);
  const written = questions.filter((q) => q.source === "resume" || q.source === "job").length;

  return (
    <>
      <p className="mt-4 max-w-[65ch] text-lg" role={isNew ? "status" : undefined}>
        {written > 0 ? (
          <>
            {isNew && <strong>Your new questions are ready. </strong>}
            {written} questions come from your resume and target job.{" "}
            <Link href="/profile" className="underline underline-offset-4">Update your profile</Link>{" "}
            to write new ones.
          </>
        ) : (
          <>
            These are the starter questions.{" "}
            <Link href="/profile" className="underline underline-offset-4">Add your resume</Link>{" "}
            to get questions about your own work.
          </>
        )}
      </p>

      <div role="group" aria-label="Question type" className="mt-8 flex flex-wrap gap-2">
        {(["all", ...QUESTION_TYPES] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={type === option}
            onClick={() => setType(option)}
            className={`min-h-11 rounded-md border-2 px-4 ${
              type === option ? "border-ink bg-ink font-bold text-white" : "border-line bg-white hover:border-ink"
            }`}
          >
            {option === "all" ? "All" : TYPE_NAMES[option]}
          </button>
        ))}
      </div>

      {type !== "all" && (
        <p className="mt-5 max-w-[65ch]">
          <strong>A simple order to follow:</strong> {ANSWER_FRAMES[type].join(", then ").toLowerCase()}.
        </p>
      )}

      <p className="mt-6 text-soft">{shown.length} questions</p>
      <ul className="mt-2 border-t border-line">
        {shown.map((question) => (
          <li key={question.id} className="flex flex-wrap items-center justify-between gap-x-8 gap-y-1 border-b border-line py-4">
            <p className="max-w-[60ch] grow basis-80 text-lg">{question.text}</p>
            <div className="flex items-center gap-4 text-soft">
              {TYPE_NAMES[question.type]}, {SOURCES[question.source].toLowerCase()}
              {question.source !== "starter" && (
                <button
                  type="button"
                  disabled={deleting}
                  aria-label={`Delete: ${question.text}`}
                  onClick={() => start(() => deleteQuestion(question.id))}
                  className="min-h-11 text-ink underline underline-offset-4 disabled:opacity-60"
                >
                  Delete
                </button>
              )}
              <PractiseButton question={question.id} label={question.text} />
            </div>
          </li>
        ))}
      </ul>

      <AddQuestion />
    </>
  );
}

function AddQuestion() {
  const [state, send] = useActionState<FormState, FormData>(submitQuestion, {});
  const errors = state.fields ?? {};
  return (
    <section aria-labelledby="add" className="mt-14 max-w-2xl">
      <h2 id="add" className="font-display text-3xl font-semibold">Add your own question</h2>
      <form action={send} className="mt-5 grid gap-6">
        <Field id="text" label="Question" hint="For example, one you were asked in a real interview." error={errors.text}>
          <input
            {...describe("text", true, errors.text)}
            key={state.values?.text ?? state.message}
            defaultValue={state.values?.text}
            maxLength={300}
            autoComplete="off"
            required
            className="field"
          />
        </Field>
        <Field id="type" label="Type" error={errors.type}>
          <select {...describe("type", false, errors.type)} defaultValue={state.values?.type ?? "hr"} className="field max-w-60">
            {QUESTION_TYPES.map((type) => <option key={type} value={type}>{TYPE_NAMES[type]}</option>)}
          </select>
        </Field>
        <div>
          <SubmitButton className="btn bg-ink" waiting="Adding">Add question</SubmitButton>
          <p aria-live="polite" className="mt-3">
            {state.message}
            {state.error && <strong>{state.error}</strong>}
          </p>
        </div>
      </form>
    </section>
  );
}
