"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { submitDetails, type FormState } from "@/app/profile-actions";
import { describe, Field } from "../form";

export function DetailsForm({
  saved,
  geminiConnected,
}: {
  saved: Record<string, string>;
  geminiConnected: boolean;
}) {
  const [state, send] = useActionState<FormState, FormData>(submitDetails, {});
  const values = state.values ?? saved;
  const errors = state.fields ?? {};

  return (
    <form action={send} className="mt-9 grid max-w-3xl gap-9">
      <Field
        id="resumeText"
        label="Resume"
        hint="Paste the text of your resume. The app looks for your name, email, phone, links and address, and removes them before saving. Use Save only first if you want to check the result. Creating questions sends the saved text to Google Gemini, and on its free plan Google may use it to improve its products."
        error={errors.resumeText}
      >
        <textarea
          {...describe("resumeText", true, errors.resumeText)}
          key={values.resumeText}
          defaultValue={values.resumeText}
          rows={14}
          maxLength={15000}
          className="field"
        />
      </Field>
      <Field
        id="jobDescription"
        label="Job description"
        hint="Optional. Paste one for a job you want. Leave out recruiters' names and numbers."
        error={errors.jobDescription}
      >
        <textarea
          {...describe("jobDescription", true, errors.jobDescription)}
          key={values.jobDescription}
          defaultValue={values.jobDescription}
          rows={8}
          maxLength={10000}
          className="field"
        />
      </Field>
      <Field
        id="fillerWords"
        label="Words you say too often"
        hint="These are counted with “um” and “uh”. Put commas between them."
        error={errors.fillerWords}
      >
        <input
          {...describe("fillerWords", true, errors.fillerWords)}
          key={values.fillerWords}
          defaultValue={values.fillerWords}
          autoComplete="off"
          className="field max-w-xl"
        />
      </Field>
      {!geminiConnected && (
        <p className="border-l-4 border-ink pl-4">
          <strong>Gemini is not connected yet.</strong> You can save your profile.
          To create questions, add <code>GEMINI_API_KEY</code> to{" "}
          <code>.env.local</code> and restart the app.
        </p>
      )}
      <Buttons geminiConnected={geminiConnected} state={state} />
    </form>
  );
}

function Buttons({ geminiConnected, state }: { geminiConnected: boolean; state: FormState }) {
  const { pending, data } = useFormStatus();
  const creating = pending && data?.get("then") === "questions";
  return (
    <div>
      <div aria-live="polite" className="max-w-[65ch] text-lg">
        {creating && <p className="mb-5">Writing your questions. This can take up to a minute.</p>}
        {!pending && state.message && <p className="mb-5">{state.message}</p>}
        {!pending && state.error && <p className="mb-5 font-bold">{state.error}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button
          name="then"
          value="questions"
          disabled={pending || !geminiConnected}
          className="btn bg-ink disabled:opacity-60"
        >
          {creating ? "Creating questions" : "Save and create questions"}
        </button>
        <button name="then" value="save" disabled={pending} className="btn-quiet disabled:opacity-60">
          {pending && !creating ? "Saving" : "Save only"}
        </button>
      </div>
    </div>
  );
}
