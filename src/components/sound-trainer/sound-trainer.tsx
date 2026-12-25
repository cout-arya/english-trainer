"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { addBrowserProgress } from "@/app/actions";
import { DRILL_MS, DRILLS, findDrill } from "@/lib/drills";
import {
  doneToday,
  isDue,
  pickSession,
  recordResult,
  SESSION_SIZE,
  toDay,
  type Day,
  type Progress,
} from "@/lib/review";
import { classify, overallResult, type SoundResult, type SoundScore } from "@/lib/speech/classify";
import { HINTS, LETTERS } from "@/lib/words";
import { closeMicrophone, openMicrophone, recordClip, RecorderError } from "../recorder";
import { DrillText } from "./drill-text";
import { Feedback } from "./feedback";
import { changeProgress, clearBrowserProgress, loadProgress } from "./store";
import { Summary } from "./summary";

type Session = { ids: string[]; at: number; reviews: string[]; today: Day };
type Phase = "ready" | "recording" | "scoring" | "result";

function newSession(progress: Progress, size: number): Session {
  const today = toDay(new Date());
  const ids = size > 0 ? pickSession(DRILLS, progress, today, size) : [];
  return { ids, at: 0, today, reviews: ids.filter((id) => isDue(progress, id, today)) };
}

/** Turns a failed response or a lost connection into a message to show. */
async function check(request: Promise<Response>): Promise<Response> {
  let message = "The app's server did not answer. Check that it is still running, then try again.";
  try {
    const response = await request;
    if (response.ok) return response;
    message = ((await response.json()) as { message?: string }).message ?? message;
  } catch {
    // Keep the message above.
  }
  throw new Error(message);
}

/** Moves progress made before signing in to the account. */
async function moveToAccount(saved: Progress): Promise<{ progress: Progress; failed: boolean }> {
  const local = await loadProgress().catch(() => null);
  if (!local || !Object.keys(local.drills).length) return { progress: saved, failed: false };
  const joined = await addBrowserProgress(local).catch(() => null);
  if (!joined) return { progress: saved, failed: true };
  await clearBrowserProgress().catch(() => {});
  return { progress: joined, failed: false };
}

export function SoundTrainer({
  azureConnected,
  saved,
}: {
  azureConnected: boolean;
  /** Progress from the account, or `null` to keep progress in this browser. */
  saved: Progress | null;
}) {
  const [progress, setProgress] = useState<Progress | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [results, setResults] = useState<SoundResult[][] | null>(null);
  const [recording, setRecording] = useState<ArrayBuffer | null>(null);
  const [loadingVoice, setLoadingVoice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const player = useRef<HTMLAudioElement | null>(null);
  const stopRecording = useRef<AbortController | null>(null);
  /** Changes with each drill, so a late voice clip is not played over the next one. */
  const turn = useRef(0);
  /** Next.js hides this page on navigation and runs the effect again on return. */
  const opened = useRef(false);

  useEffect(() => {
    let active = true;
    async function open() {
      const { progress, failed } = saved
        ? await moveToAccount(saved)
        : { progress: await loadProgress(), failed: false };
      if (!active) return;
      opened.current = true;
      setProgress(progress);
      setSession(newSession(progress, SESSION_SIZE - doneToday(progress, toDay(new Date()))));
      if (failed) {
        setError("Practice saved in this browser is not in your account yet. Reload the page to try again.");
      }
    }
    if (!opened.current) {
      open().catch(() => {
        if (active) setError("Your saved progress could not be opened. Private browsing may block it.");
      });
    }
    return () => {
      active = false;
      player.current?.pause();
      closeMicrophone();
    };
  }, [saved]);

  const play = useCallback((audio: Blob) => {
    player.current?.pause();
    const url = URL.createObjectURL(audio);
    const element = new Audio(url);
    element.onended = () => URL.revokeObjectURL(url);
    player.current = element;
    element.play().catch(() => {});
  }, []);

  if (!progress || !session) {
    return error ? (
      <p role="alert" className="max-w-[55ch] text-lg font-bold">{error}</p>
    ) : (
      <p className="text-lg">Opening your progress.</p>
    );
  }

  const drill = findDrill(session.ids[session.at] ?? "");

  function begin(next: Session) {
    turn.current++;
    player.current?.pause();
    setSession(next);
    setPhase("ready");
    setResults(null);
    setRecording(null);
    setError(null);
    if (next.at >= next.ids.length) closeMicrophone();
  }

  if (!drill) {
    return (
      <Summary
        progress={progress}
        today={session.today}
        onMore={() => begin(newSession(progress, SESSION_SIZE))}
      />
    );
  }

  const { id } = drill;

  async function score(wav: ArrayBuffer) {
    setPhase("scoring");
    setError(null);
    try {
      const response = await check(
        fetch(`/api/drills/${id}/score?day=${toDay(new Date())}`, {
          method: "POST",
          headers: { "content-type": "audio/wav" },
          body: wav,
        }),
      );
      const { scores, progress: updated } = (await response.json()) as {
        scores: SoundScore[][];
        progress?: Progress | null;
      };
      const heard = scores.map((word) => word.map((s) => classify(s)));
      const sounds = heard.flat();
      setResults(heard);
      setPhase("result");
      if (saved) {
        if (updated) setProgress(updated);
        else setError("This result was not saved to your account. Record again to save it.");
        return;
      }
      try {
        setProgress(
          await changeProgress((saved) =>
            recordResult(saved, id, overallResult(sounds), sounds, toDay(new Date())),
          ),
        );
      } catch {
        setError("This result could not be saved in the browser. Free some space, then record again.");
      }
    } catch (problem) {
      setPhase("ready");
      setError((problem as Error).message);
    }
  }

  async function record() {
    if (phase === "recording" || phase === "scoring") return;
    player.current?.pause();
    // Stops a model voice that is still loading from playing into the recording.
    turn.current++;
    setError(null);
    setResults(null);
    setRecording(null);
    let wav: ArrayBuffer;
    try {
      await openMicrophone();
      setPhase("recording");
      stopRecording.current = new AbortController();
      ({ wav } = await recordClip(DRILL_MS[drill!.level], stopRecording.current.signal));
    } catch (problem) {
      setPhase("ready");
      setError(
        problem instanceof RecorderError
          ? problem.message
          : "Recording failed. Reload the page and try again.",
      );
      return;
    }
    setRecording(wav);
    await score(wav);
  }

  async function hearModel() {
    const asked = ++turn.current;
    setError(null);
    setLoadingVoice(true);
    try {
      const audio = await (await check(fetch(`/api/drills/${id}/audio`))).blob();
      if (asked === turn.current) play(audio);
    } catch (problem) {
      if (asked === turn.current) setError((problem as Error).message);
    } finally {
      setLoadingVoice(false);
    }
  }

  const busy = phase === "recording" || phase === "scoring";
  const overall = results ? overallResult(results.flat()) : null;
  const last = session.at === session.ids.length - 1;
  const next = () => begin({ ...session, at: session.at + 1 });

  return (
    <section aria-label="Practise a drill">
      {!azureConnected && (
        <p className="mb-10 max-w-[70ch] border-l-4 border-ink pl-4">
          <strong>Azure Speech is not connected yet.</strong> The trainer needs it
          to score you and to play the model voice. Add the key
          to <code>.env.local</code>, then restart the app. The README has the steps.
        </p>
      )}

      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
        <p>{session.at + 1} of {session.ids.length} today</p>
        {session.reviews.includes(id) && <p className="font-bold">Back for review</p>}
      </div>
      <div aria-hidden className="mt-2 h-2 w-full max-w-xs bg-tint">
        <div
          className="h-full bg-ink"
          style={{ width: `${(session.at / session.ids.length) * 100}%` }}
        />
      </div>

      <div className="mt-10">
        <p className="mb-3 text-lg">Say this once, in your normal voice.</p>
        <DrillText drill={drill} results={results} />
      </div>

      <dl className="mt-6 grid max-w-[70ch] gap-1 text-lg">
        {(["s", "sh"] as const).map((sound) => (
          <div key={sound}>
            <dt className={`inline font-bold ${sound === "s" ? "text-ess" : "text-esh"}`}>
              {LETTERS[sound]}:
            </dt>{" "}
            <dd className="inline">{HINTS[sound]}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-8 min-h-10" aria-live="polite">
        {phase === "scoring" && <p className="text-lg">Checking your sounds.</p>}
        {results && <Feedback drill={drill} results={results} />}
      </div>
      {error && <p role="alert" className="mt-5 max-w-[55ch] text-lg font-bold">{error}</p>}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        {phase === "recording" ? (
          <button type="button" className="btn bg-esh" onClick={() => stopRecording.current?.abort()}>
            Stop
          </button>
        ) : overall === "clear" ? (
          <button type="button" className="btn bg-ink" onClick={next}>
            {last ? "Finish" : "Next"}
          </button>
        ) : (
          <button type="button" className="btn bg-ink disabled:opacity-50" onClick={record} disabled={busy || !azureConnected}>
            {overall ? "Record again" : "Record"}
          </button>
        )}
        <button type="button" className="btn-quiet disabled:opacity-50" onClick={hearModel} disabled={busy || loadingVoice || !azureConnected}>
          Hear it
        </button>
        {recording && !busy && (
          <button
            type="button"
            className="btn-quiet"
            onClick={() => {
              turn.current++;
              play(new Blob([recording], { type: "audio/wav" }));
            }}
          >
            Play mine
          </button>
        )}
        {recording && !busy && !results && (
          <button type="button" className="btn-quiet" onClick={() => score(recording)}>
            Score it again
          </button>
        )}
        {overall === "clear" && (
          <button type="button" className="btn-quiet" onClick={record}>
            Record again
          </button>
        )}
        {!busy && overall !== "clear" && (
          <button type="button" className="btn-quiet" onClick={next}>
            {last ? "Finish" : results ? "Next" : "Skip"}
          </button>
        )}
      </div>
      {phase === "recording" && (
        <p className="mt-4 text-lg font-bold" role="status">Recording. Press Stop when you finish.</p>
      )}
    </section>
  );
}
