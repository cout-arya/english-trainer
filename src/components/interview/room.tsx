"use client";

import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { endTalk } from "@/app/talk-actions";
import type { Planned } from "@/lib/interview/plan";
import { ANSWER_FRAMES, TYPE_NAMES } from "@/lib/questions";
import type { TalkTurn } from "@/lib/talk/topics";
import { clock } from "../clock";
import { Band } from "../look/band";
import { Lines } from "../talk/lines";
import { Speaker } from "../talk/speaker";
import { useSpokenTurns, type Phase } from "../talk/use-spoken-turns";

/** People think longer in the middle of an interview answer than in a chat. */
const SILENCE_MS = 4000;

const TEXT_KEY = "interview-hide-questions";
const textChanged = "interview-text-changed";
const hidesText = () => {
  try {
    return localStorage.getItem(TEXT_KEY) === "yes";
  } catch {
    return false;
  }
};
function onTextChange(update: () => void) {
  window.addEventListener(textChanged, update);
  return () => window.removeEventListener(textChanged, update);
}

/** The interview itself. The interviewer speaks, and the microphone follows. */
export function InterviewRoom({
  id,
  title,
  interviewer,
  role,
  plan,
  stories,
  saved,
}: {
  id: string;
  title: string;
  interviewer: string;
  role: string;
  plan: Planned[];
  /** Names of the learner's own stories, for a hint. */
  stories: string[];
  saved: TalkTurn[];
}) {
  const talk = useSpokenTurns({ id, saved, silenceMs: SILENCE_MS });
  const { turns, line, phase, help, over, auto, error, sendAgain } = talk;
  const [ending, startEnding] = useTransition();
  const hidden = useSyncExternalStore(onTextChange, hidesText, () => false);
  const at = line.question ?? 0;
  const { type } = plan[at];
  const hasAnswered = turns.some((t) => t.speaker === "learner");

  function hideText(hide: boolean) {
    try {
      localStorage.setItem(TEXT_KEY, hide ? "yes" : "no");
    } catch {
      // Private windows may refuse. The text then stays visible.
    }
    window.dispatchEvent(new Event(textChanged));
  }

  function end() {
    if (!over && hasAnswered && !window.confirm("End the interview now and see your report?")) return;
    talk.halt();
    startEnding(async () => {
      await endTalk(id);
    });
  }

  const status: Record<Phase, string> = {
    partner: `${interviewer} is speaking`,
    listening: "Your turn. I'm listening.",
    sending: `${interviewer} is thinking about your answer`,
    ready: over ? "Your interview is finished" : "Press Answer when you are ready",
  };

  return (
    <section aria-label={`Interview with ${interviewer}`}>
      <Band tone="interview" className="pb-10 pt-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1">
          <h1 className="font-display text-2xl font-extrabold">{title}</h1>
          <p className="font-semibold" data-testid="progress">Question {at + 1} of {plan.length}, {TYPE_NAMES[type]}</p>
        </div>
        <div aria-hidden className="mt-3 flex gap-1.5">
          {plan.map((_, i) => <div key={i} className={`h-1.5 grow rounded-full ${i < at || over ? "bg-ink" : i === at ? "bg-white" : "bg-ink/20"}`} />)}
        </div>

        <Speaker
          initial={interviewer.replace("Mr. ", "")[0]}
          name={<><strong>{interviewer}</strong>, {role}</>}
          status={status[phase]}
          phase={phase}
        >
          {hidden && !over ? (
            <p className="max-w-[50ch] text-lg text-soft">
              The question is hidden, as in a real interview. Missed it? Say
              &ldquo;Sorry, could you repeat that?&rdquo;
            </p>
          ) : (
            <p data-testid="partner-line" className="font-display text-[clamp(1.5rem,3.4vw,2.125rem)] font-bold leading-[1.25]">
              {line.text}
            </p>
          )}
        </Speaker>
      </Band>

      <Band className="py-8">
        {phase === "listening" && <AnswerClock key={line.id} />}

        {help && !over && (
          <div className="mb-7 max-w-[62ch] rounded-md bg-tint px-5 py-4 text-lg" data-testid="help">
            <p className="font-bold">A simple order to follow:</p>
            <ol className="mt-1 list-decimal pl-6">
              {ANSWER_FRAMES[type].map((part) => <li key={part}>{part}</li>)}
            </ol>
            {type === "behavioural" && stories.length > 0 && (
              <p className="mt-3"><strong>Your stories:</strong> {stories.join(", ")}.</p>
            )}
          </div>
        )}

        {error && <p role="alert" className="mb-6 max-w-[55ch] text-lg font-bold">{error}</p>}

        <div className="flex flex-wrap items-center gap-3">
          {over ? (
            <button type="button" className="btn bg-ink disabled:opacity-60" onClick={end} disabled={ending}>
              {ending ? "Opening your report" : "See my report"}
            </button>
          ) : phase === "listening" ? (
            <button type="button" className="btn bg-esh" onClick={talk.finish}>I&rsquo;m done</button>
          ) : sendAgain ? (
            <>
              <button type="button" className="btn bg-ink" onClick={sendAgain}>Send it again</button>
              <button type="button" className="btn-quiet" onClick={talk.speak}>Say it again</button>
            </>
          ) : (
            <button type="button" className="btn bg-ink disabled:opacity-60" onClick={talk.speak} disabled={phase === "sending" || ending}>
              Answer
            </button>
          )}
          {!over && !help && phase !== "sending" && (
            <button type="button" className="btn-quiet" onClick={talk.askForHelp}>Help me answer</button>
          )}
          {!over && phase === "ready" && (
            <button type="button" className="btn-quiet" onClick={talk.hearAgain} disabled={ending}>Hear it again</button>
          )}
          {!over && (
            <button type="button" className="btn-quiet disabled:opacity-60" onClick={end} disabled={ending || phase === "sending"}>
              {ending ? "Opening your report" : "End interview"}
            </button>
          )}
        </div>

        <div className="mt-7 grid max-w-[60ch] gap-3">
          <Option checked={auto} onChange={talk.changeAuto}>
            Open the microphone by itself after each question, and close it when I
            stop for 4 seconds.
          </Option>
          <Option checked={hidden} onChange={hideText}>
            Hide the questions, so I practise listening.
          </Option>
        </div>

        {hasAnswered && (
          <details className="mt-10 max-w-[65ch] border-t border-line pt-5">
            <summary className="cursor-pointer text-lg font-bold">What we said so far</summary>
            <Lines turns={turns} partner={interviewer} />
          </details>
        )}
      </Band>
    </section>
  );
}

function Option({ checked, onChange, children }: { checked: boolean; onChange: (on: boolean) => void; children: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 size-5 shrink-0 accent-ink" />
      <span>{children}</span>
    </label>
  );
}

/** Counts up from the moment the microphone opens. */
function AnswerClock() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 250);
    return () => clearInterval(timer);
  }, []);
  return (
    <p className="mb-6 text-lg">
      <span role="timer" className="font-bold tabular-nums">{clock(seconds)}</span>{" "}
      <span className="text-soft">Most good answers take 60 to 90 seconds.</span>
    </p>
  );
}
