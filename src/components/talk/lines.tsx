import type { TalkTurn } from "@/lib/talk/topics";

/** Everything said so far. */
export function Lines({ turns, partner }: { turns: TalkTurn[]; partner: string }) {
  return (
    <ol className="mt-4 grid gap-3">
      {turns.map((turn) => (
        <li key={turn.id} className={turn.speaker === "learner" ? "border-l-4 border-ink pl-4" : "border-l-4 border-line pl-4 text-soft"}>
          <span className="font-bold">{turn.speaker === "learner" ? "You" : partner}: </span>
          {turn.text}
        </li>
      ))}
    </ol>
  );
}
