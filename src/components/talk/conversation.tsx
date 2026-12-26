"use client";

import Link from "next/link";
import { useTransition } from "react";
import { endTalk } from "@/app/talk-actions";
import { showLength } from "@/lib/talk/show";
import type { TalkTurn } from "@/lib/talk/topics";
import { Lines } from "./lines";
import { useSpokenTurns, type Phase } from "./use-spoken-turns";

export function Conversation({
  id,
  topic,
  partner,
  saved,
}: {
  id: string;
  topic: string;
  partner: string;
  saved: TalkTurn[];
}) {
  const talk = useSpokenTurns({ id, saved });
  const { turns, line, phase, help, over, auto, error, sendAgain } = talk;
  const [ending, startEnding] = useTransition();
  const lastSaid = turns.findLast((t) => t.speaker === "learner");
  const spokenMs = turns.reduce((sum, t) => sum + (t.speaker === "learner" ? t.speechMs : 0), 0);

  function end() {
    talk.halt();
    startEnding(async () => {
      await endTalk(id);
    });
  }

  const status: Record<Phase, string> = {
    partner: `${partner} is talking`,
    listening: "Your turn. I'm listening.",
    sending: `${partner} is thinking`,
    ready: over ? "That was a good talk" : "Press Speak when you are ready",
  };

  return (
    <section aria-label={`Talk with ${partner}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1">
        <h1 className="font-display text-2xl font-semibold">{topic}</h1>
        <p className="text-soft" data-testid="spoken">
          {spokenMs > 0 ? `You have spoken for ${showLength(spokenMs)}` : "Aim to speak for 3 minutes in total"}
        </p>
      </div>

      <div className="mt-10 flex items-center gap-5">
        <span
          aria-hidden
          data-phase={phase}
          className="talk-face grid size-20 shrink-0 place-items-center rounded-full bg-ink font-display text-3xl font-semibold text-white"
        >
          {partner[0]}
        </span>
        <div>
          <p className="text-lg font-bold">{partner}</p>
          <p role="status" className="text-lg text-soft">{status[phase]}</p>
        </div>
      </div>

      <p data-testid="partner-line" className="mt-7 max-w-[34ch] font-display text-[clamp(1.75rem,4.5vw,2.75rem)] font-semibold leading-[1.25]">
        {line.text}
      </p>

      {help && !over && line.starters.length > 0 && (
        <div className="mt-6" data-testid="help">
          <p className="font-bold">You could begin with:</p>
          <ul className="mt-2 flex flex-wrap gap-3">
            {line.starters.map((starter) => (
              <li key={starter} className="rounded-md bg-tint px-4 py-2 text-lg">{starter}</li>
            ))}
          </ul>
        </div>
      )}

      {error && <p role="alert" className="mt-6 max-w-[55ch] text-lg font-bold">{error}</p>}

      <div className="mt-8 flex flex-wrap items-center gap-3">
        {over ? (
          <button type="button" className="btn bg-ink disabled:opacity-60" onClick={end} disabled={ending}>
            {ending ? "Opening your report" : "See my report"}
          </button>
        ) : phase === "listening" ? (
          <button type="button" className="btn bg-esh" onClick={talk.finish}>I&rsquo;m done</button>
        ) : sendAgain ? (
          <button type="button" className="btn bg-ink" onClick={sendAgain}>Send it again</button>
        ) : (
          <button type="button" className="btn bg-ink disabled:opacity-60" onClick={talk.speak} disabled={phase === "sending" || ending}>
            Speak
          </button>
        )}
        {!over && sendAgain && (
          <button type="button" className="btn-quiet" onClick={talk.speak}>Say it again</button>
        )}
        {!over && !help && line.starters.length > 0 && phase !== "sending" && (
          <button type="button" className="btn-quiet" onClick={talk.askForHelp}>Help me start</button>
        )}
        {phase === "ready" && !over && (
          <button type="button" className="btn-quiet" onClick={talk.hearAgain} disabled={ending}>Hear it again</button>
        )}
        {!over &&
          (lastSaid ? (
            <button type="button" className="btn-quiet disabled:opacity-60" onClick={end} disabled={ending || phase === "sending"}>
              {ending ? "Opening your report" : "End the talk"}
            </button>
          ) : (
            <Link href="/talk" className="btn-quiet inline-flex items-center">Change topic</Link>
          ))}
      </div>

      <label className="mt-6 flex max-w-[60ch] cursor-pointer items-start gap-3">
        <input type="checkbox" checked={auto} onChange={(e) => talk.changeAuto(e.target.checked)} className="mt-1 size-5 shrink-0 accent-ink" />
        <span>
          Keep the talk going by itself. The microphone opens after {partner} speaks,
          and closes when you stop for a few seconds.
        </span>
      </label>

      {lastSaid && (
        <details className="mt-10 max-w-[65ch] border-t border-line pt-5">
          <summary className="cursor-pointer text-lg font-bold">What we said so far</summary>
          <Lines turns={turns} partner={partner} />
        </details>
      )}
    </section>
  );
}
