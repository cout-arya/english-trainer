"use client";

import { useFormStatus } from "react-dom";
import { beginTalk } from "@/app/talk-actions";
import { toDay } from "@/lib/review";
import { PARTNERS, TOPICS } from "@/lib/talk/topics";
import { Choices } from "../choices";

export function TopicPicker({ disabled }: { disabled: boolean }) {
  return (
    <form
      action={(form) => {
        form.set("day", toDay(new Date()));
        return beginTalk(form);
      }}
      className="mt-9"
    >
      <Choices name="partner" legend="Who would you like to talk to?" options={PARTNERS} />
      <p className="mt-2 text-soft">Both are AI voices, so you can practise as often as you like.</p>
      <Topics disabled={disabled} />
    </form>
  );
}

function Topics({ disabled }: { disabled: boolean }) {
  const { pending, data } = useFormStatus();
  const chosen = data?.get("topic");
  const [main, ...others] = TOPICS;
  return (
    <div className="mt-9">
      <button name="topic" value={main.id} disabled={disabled || pending} className="btn bg-ink disabled:opacity-60">
        {pending && chosen === main.id ? "Starting" : "Talk about my day"}
      </button>
      <h2 className="mt-10 text-lg font-bold">Or choose another topic</h2>
      <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {others.map((topic) => (
          <li key={topic.id}>
            <button
              name="topic"
              value={topic.id}
              disabled={disabled || pending}
              className="h-full w-full rounded-md border-2 border-line bg-white px-5 py-4 text-left hover:border-ink disabled:opacity-60"
            >
              <span className="block text-xl font-bold">{topic.name}</span>
              <span className="mt-1 block text-soft">{pending && chosen === topic.id ? "Starting" : topic.hint}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
