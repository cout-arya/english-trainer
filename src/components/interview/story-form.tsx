"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { submitStory } from "@/app/interview-actions";
import type { FormState } from "@/app/profile-actions";
import type { ShapedStory } from "@/lib/ai/shape-story";
import type { Story } from "@/lib/interview/stories";
import type { Theme } from "@/lib/interview/themes";
import { TURN_MS } from "@/lib/talk/topics";
import { SubmitButton } from "../account/submit-button";
import { describe, Field } from "../form";
import { Band } from "../look/band";
import { RecordButtons } from "../record-buttons";
import { check } from "../request";
import { useTimedAnswer } from "../use-timed-answer";

type Parts = Pick<Story, "title" | "situation" | "action" | "result">;
const EMPTY: Parts = { title: "", situation: "", action: "", result: "" };

const FIELDS = [
  { id: "situation", label: "Situation", hint: "Where were you, and what was the problem?", rows: 3 },
  { id: "action", label: "Action", hint: "What did you do yourself? Begin with “I”.", rows: 5 },
  { id: "result", label: "Result", hint: "What changed? A number helps, if you have one.", rows: 3 },
] as const;

/** Tell a story aloud and the app puts it in order. Everything can be changed by hand. */
export function StoryForm({ theme, story }: { theme: Theme; story: Story | null }) {
  const [parts, setParts] = useState<Parts>(story ?? EMPTY);
  const [missing, setMissing] = useState<string | null>(null);
  const [state, send] = useActionState<FormState, FormData>(submitStory, {});
  const errors = state.fields ?? {};
  const started = Object.values({ ...parts, id: "" }).some(Boolean);
  const [open, setOpen] = useState(Boolean(story));
  const answer = useTimedAnswer({
    limitMs: TURN_MS,
    send: async (speech) => {
      const response = await check(
        fetch(`/api/stories?theme=${theme.id}`, {
          method: "POST",
          headers: { "content-type": "application/octet-stream" },
          body: speech,
        }),
      );
      const { missing: question, ...shaped } = (await response.json()) as ShapedStory;
      setParts(shaped);
      setMissing(question);
      setOpen(true);
    },
  });
  const set = (id: keyof Parts) => (event: { target: { value: string } }) => setParts({ ...parts, [id]: event.target.value });

  return (
    <>
      <Band tone="interview" className="py-9">
        <p className="font-semibold">{theme.question}</p>
        <h1 className="mt-1 font-display text-[clamp(2.25rem,5vw,3.5rem)] font-extrabold leading-[1.05]">{theme.name}</h1>
      </Band>

      <Band className="py-9">
        <section aria-label="Tell your story">
          <p className="mb-5 max-w-[60ch] text-lg">
            {story ? "Tell it again to replace the text below, or change the text yourself." : `Tell it in your own way, for up to 2 minutes. Mistakes are fine. ${theme.hint}`}
          </p>
          <RecordButtons answer={answer} start={started ? "Tell it again" : "Tell my story"} sending="Putting your story in order." />
          {!open && answer.phase === "ready" && (
            <button type="button" className="mt-4 min-h-11 underline underline-offset-4" onClick={() => setOpen(true)}>I&rsquo;d rather type it</button>
          )}
        </section>

        {open && (
          <form action={send} className="mt-10 grid gap-7 border-t border-line pt-8">
            <input type="hidden" name="theme" value={theme.id} />
            {story && <input type="hidden" name="id" value={story.id} />}
            {missing !== null && (
              <p role="status" className="max-w-[60ch] border-l-4 border-ink pl-5 text-lg">
                Your story is in order. Check that every part is true.
                {missing && <> <strong>One thing to add:</strong> {missing}</>}
              </p>
            )}
            <Field id="title" label="Name of the story" error={errors.title}>
              <input {...describe("title", false, errors.title)} value={parts.title} onChange={set("title")} maxLength={100} autoComplete="off" className="field" />
            </Field>
            {FIELDS.map(({ id, label, hint, rows }) => (
              <Field key={id} id={id} label={label} hint={hint} error={errors[id]}>
                <textarea {...describe(id, true, errors[id])} value={parts[id]} onChange={set(id)} rows={rows} className="field" />
              </Field>
            ))}
            <div>
              <div className="flex flex-wrap gap-3">
                <SubmitButton className="btn bg-ink" waiting="Saving">Save my story</SubmitButton>
                <Link href="/stories" className="btn-quiet inline-flex items-center">Cancel</Link>
              </div>
              {state.error && <p role="alert" className="mt-3 font-bold">{state.error}</p>}
            </div>
          </form>
        )}
      </Band>
    </>
  );
}
