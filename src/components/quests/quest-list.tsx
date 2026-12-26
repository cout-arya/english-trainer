import Link from "next/link";
import { POINTS, type Game } from "@/lib/quests/game";
import { Bar } from "./bar";

/** The three quests of today. */
export const QuestList = ({ quests }: Pick<Game, "quests">) => (
  <ol className="mt-5 grid gap-4">
    {quests.map((quest) => (
      <li key={quest.id} className="rounded-md border-2 border-line bg-white px-6 py-5">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
          <div className="min-w-0 flex-1 basis-72">
            <h3 className="text-2xl font-bold">{quest.name}</h3>
            <p className="mt-1 max-w-[58ch] text-soft">{quest.hint}</p>
          </div>
          {quest.finished ? (
            <p className="text-lg font-bold">✓ Done, {POINTS.quest} points</p>
          ) : (
            <Link href={quest.href} className="btn-quiet inline-flex items-center">{quest.action}</Link>
          )}
        </div>
        <div className="mt-4 max-w-md">
          <Bar done={quest.done} target={quest.target} label={quest.name} />
          {!quest.finished && <p className="mt-2 font-bold">{quest.show(quest.done)}</p>}
        </div>
      </li>
    ))}
  </ol>
);
