import Link from "next/link";
import type { ReactNode } from "react";
import { POINTS, type Game } from "@/lib/quests/game";
import { Bar } from "./bar";

/** The three quests of today. `talk` is the button that starts a talk at once. */
export const QuestList = ({ quests, talk }: Pick<Game, "quests"> & { talk: ReactNode }) => (
  <ol className="mt-5 grid gap-7">
    {quests.map((quest) => (
      <li key={quest.id} className="flex flex-wrap items-center justify-between gap-x-7 gap-y-3">
        <div className="min-w-0 grow basis-72">
          <h3 className="font-display text-2xl font-bold leading-tight">{quest.name}</h3>
          <p className="mb-2.5 mt-1 max-w-[56ch] text-soft">{quest.hint}</p>
          <Bar done={quest.done} target={quest.target} label={quest.name} tone={quest.href === "/interview" ? "interview" : "friend"} />
          <p className="mt-1.5 font-bold">{quest.finished ? `✓ Done, ${POINTS.quest} points` : quest.show(quest.done)}</p>
        </div>
        {!quest.finished && (quest.id === "speak" ? talk : <Link href={quest.href} className="btn-quiet inline-flex items-center">{quest.action}</Link>)}
      </li>
    ))}
  </ol>
);
