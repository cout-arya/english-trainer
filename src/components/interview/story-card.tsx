"use client";

import Link from "next/link";
import { useTransition } from "react";
import { deleteStory } from "@/app/interview-actions";
import type { Story } from "@/lib/interview/stories";
import { findTheme } from "@/lib/interview/themes";
import { voiceUrl } from "@/lib/talk/voice";
import { HearButton } from "../talk/hear-button";
import { PractiseButton } from "./practise-button";

export function StoryCard({ story }: { story: Story }) {
  const [deleting, start] = useTransition();
  return (
    <li className="rounded-md border-2 border-line bg-white px-6 py-5">
      <p className="text-soft">{findTheme(story.theme)?.name}</p>
      <h2 className="text-2xl font-bold">{story.title}</h2>
      <dl className="mt-3 grid gap-x-5 gap-y-2 text-lg sm:grid-cols-[7rem_1fr]">
        <dt className="font-bold">Situation</dt><dd>{story.situation}</dd>
        <dt className="font-bold">Action</dt><dd>{story.action}</dd>
        <dt className="font-bold">Result</dt><dd>{story.result}</dd>
      </dl>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
        <PractiseButton story={story.id} label={story.title} />
        {/* A changed story has a new address, so an old recording is never played. */}
        <HearButton src={`${voiceUrl("story", story.id)}&v=${story.updated}`} label={story.title} />
        <Link href={`/stories/${story.id}`} className="inline-flex min-h-9 items-center underline underline-offset-4">
          Edit <span className="sr-only">{story.title}</span>
        </Link>
        <button
          type="button"
          disabled={deleting}
          onClick={() => window.confirm(`Delete “${story.title}”?`) && start(() => deleteStory(story.id))}
          className="min-h-9 underline underline-offset-4 disabled:opacity-60"
        >
          Delete <span className="sr-only">{story.title}</span>
        </button>
      </div>
    </li>
  );
}
