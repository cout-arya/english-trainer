"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { beginBaseline } from "@/app/profile-actions";
import { ANSWER_S, BASELINE_STEPS, STEP_MS, THINKING_S, type BaselineStep } from "@/lib/baseline";
import { toDay } from "@/lib/review";
import { SubmitButton } from "../account/submit-button";
import { closeMicrophone, openMicrophone, recordClip, RecorderError } from "../recorder";
import { check } from "../request";
import { DrillText } from "../sound-trainer/drill-text";
import { keepAnswer } from "./answer-store";

type Phase = "ready" | "thinking" | "recording" | "sending";

const TITLES: Record<BaselineStep["kind"], string> = {
  sounds: "Say this phrase once, in your normal voice.",
  passage: "Read this aloud at a comfortable speed.",
  answer: "Answer this question as you would in an interview.",
};

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export function BaselineTest({ done: saved }: { done: string[] }) {
  const router = useRouter();
  const [done, setDone] = useState(saved);
  const [phase, setPhase] = useState<Phase>("ready");
  const [seconds, setSeconds] = useState(0);
  const [recording, setRecording] = useState<ArrayBuffer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const stop = useRef<AbortController | null>(null);

  const index = BASELINE_STEPS.findIndex((step) => !done.includes(step.id));
  const step = BASELINE_STEPS[index] as BaselineStep | undefined;

  useEffect(() => closeMicrophone, []);

  // Counts up while thinking or recording.
  useEffect(() => {
    if (phase !== "thinking" && phase !== "recording") return;
    const started = Date.now();
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 250);
    return () => clearInterval(timer);
  }, [phase]);

  if (!step) return <p className="text-lg" role="status">Adding up your results.</p>;
  const { id, kind } = step;

  async function send(wav: ArrayBuffer) {
    setPhase("sending");
    setError(null);
    try {
      const response = await check(
        fetch(`/api/baseline/${id}?day=${toDay(new Date())}`, {
          method: "POST",
          headers: { "content-type": "audio/wav" },
          body: wav,
        }),
      );
      const result = (await response.json()) as { done: string[]; finished: boolean; attemptId: string | null };
      // Kept in this browser only, to play beside later answers.
      if (kind === "answer" && result.attemptId) await keepAnswer(result.attemptId, wav);
      setRecording(null);
      setDone(result.done);
      setPhase("ready");
      if (BASELINE_STEPS.every((s) => result.done.includes(s.id))) {
        closeMicrophone();
        router.refresh();
      }
    } catch (problem) {
      setPhase("ready");
      setError((problem as Error).message);
    }
  }

  async function record() {
    setError(null);
    setRecording(null);
    let wav: ArrayBuffer;
    try {
      await openMicrophone();
      setSeconds(0);
      setPhase("recording");
      stop.current = new AbortController();
      ({ wav } = await recordClip(STEP_MS[kind], stop.current.signal));
    } catch (problem) {
      setPhase("ready");
      setError(problem instanceof RecorderError ? problem.message : "Recording failed. Reload the page and try again.");
      return;
    }
    setRecording(wav);
    await send(wav);
  }

  const thinkingLeft = Math.max(0, THINKING_S - seconds);
  const showsQuestion = kind !== "answer" || phase !== "ready" || recording || error;

  return (
    <section aria-label="Baseline step">
      <p>Step {index + 1} of {BASELINE_STEPS.length}</p>
      <div aria-hidden className="mt-2 h-2 w-full max-w-xs bg-tint">
        <div className="h-full bg-ink" style={{ width: `${(index / BASELINE_STEPS.length) * 100}%` }} />
      </div>

      <div className="mt-10" key={id}>
        <h2 className="mb-4 text-lg">{TITLES[kind]}</h2>
        {step.kind === "sounds" && <DrillText drill={step.drill} results={null} />}
        {step.kind === "passage" && (
          <p data-testid="passage" className="max-w-[58ch] text-[clamp(1.25rem,2.5vw,1.625rem)] leading-[1.65]">{step.text}</p>
        )}
        {step.kind === "answer" &&
          (showsQuestion ? (
            <>
              <p data-testid="question" className="max-w-[22ch] font-display text-[clamp(2rem,5vw,3.5rem)] font-bold leading-[1.15]">
                {step.question}
              </p>
              <Keywords disabled={phase === "sending"} />
            </>
          ) : (
            <p className="max-w-[60ch] text-lg">
              You will see the question, then get {THINKING_S} seconds to note
              three keywords. Aim to speak for {ANSWER_S.min} to {ANSWER_S.max} seconds.
            </p>
          ))}
      </div>

      <div className="mt-7 min-h-8 text-lg" aria-live="polite">
        {phase === "thinking" && thinkingLeft === 0 && <p className="font-bold">Time to speak. Press Start answering.</p>}
        {phase === "sending" && <p>{kind === "sounds" ? "Checking your sounds." : "Writing down what you said. This takes a few seconds."}</p>}
      </div>
      {phase === "thinking" && thinkingLeft > 0 && <p className="text-lg">{thinkingLeft} seconds to think</p>}
      {phase === "recording" && kind !== "sounds" && (
        <p className="text-lg">
          <span className="font-bold tabular-nums">{clock(seconds)}</span>
          {kind === "answer" && ` Aim for ${ANSWER_S.min} to ${ANSWER_S.max} seconds.`}
        </p>
      )}
      {error && <p role="alert" className="max-w-[60ch] text-lg font-bold">{error}</p>}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        {phase === "recording" ? (
          <button type="button" className="btn bg-esh" onClick={() => stop.current?.abort()}>Stop</button>
        ) : recording && error ? (
          <>
            <button type="button" className="btn bg-ink" onClick={() => send(recording)}>Send it again</button>
            <button type="button" className="btn-quiet" onClick={record}>Record again</button>
          </>
        ) : !showsQuestion ? (
          <button type="button" className="btn bg-ink" onClick={() => { setSeconds(0); setPhase("thinking"); }}>
            Show the question
          </button>
        ) : (
          <button type="button" className="btn bg-ink disabled:opacity-60" onClick={record} disabled={phase === "sending"}>
            {phase === "sending" ? "Sending" : kind === "answer" ? "Start answering" : "Record"}
          </button>
        )}
      </div>
      {phase === "recording" && <p className="mt-4 text-lg font-bold" role="status">Recording. Press Stop when you finish.</p>}

      {done.length > 0 && phase === "ready" && (
        <form
          action={beginBaseline}
          className="mt-16"
          onSubmit={(event) => {
            if (!window.confirm("Delete the steps you have done in this test and start again?")) event.preventDefault();
          }}
        >
          <SubmitButton className="underline underline-offset-4" waiting="Starting again">Start the test again</SubmitButton>
        </form>
      )}
    </section>
  );
}

/** Notes to look at while speaking. They are never sent or saved. */
function Keywords({ disabled }: { disabled: boolean }) {
  return (
    <fieldset disabled={disabled} className="mt-7 max-w-2xl">
      <legend className="font-bold">Three keywords to remember</legend>
      <div className="mt-2 grid gap-3 sm:grid-cols-3">
        {[1, 2, 3].map((n) => (
          <input key={n} aria-label={`Keyword ${n}`} autoComplete="off" maxLength={40} className="field" />
        ))}
      </div>
    </fieldset>
  );
}
