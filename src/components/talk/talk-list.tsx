import Link from "next/link";
import { showDay, showLength } from "@/lib/talk/show";
import type { PastTalk } from "@/lib/talk/store";

function outcome({ ended, mistakes }: PastTalk): string {
  if (!ended) return "Not finished";
  if (mistakes === null) return "Open to make the report";
  return mistakes === 1 ? "1 mistake explained" : `${mistakes} mistakes explained`;
}

export const TalkList = ({ talks }: { talks: PastTalk[] }) => (
  <ul className="mt-4 border-t border-line">
    {talks.map((talk) => (
      <li key={talk.id} className="border-b border-line">
        <Link href={`/${talk.interview ? "interview" : "talk"}/${talk.id}`} className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1 py-4 hover:bg-tint">
          <span className="text-lg font-bold underline underline-offset-4">{talk.interview && "Interview: "}{talk.topic}</span>
          <span className="text-soft">
            {showDay(talk.day)}, you spoke for {showLength(talk.speechMs)}. {outcome(talk)}
          </span>
        </Link>
      </li>
    ))}
  </ul>
);
