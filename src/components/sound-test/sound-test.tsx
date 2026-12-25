"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SoundScore } from "@/lib/speech/classify";
import { HINTS, LETTERS, READING_ORDER, findWord, type Sound } from "@/lib/words";
import { closeMicrophone, openMicrophone, recordClip, RecorderError } from "../recorder";
import { HissLadder } from "./hiss-ladder";
import { Results } from "./results";
import { deleteRecordings, loadRecordings, saveRecording, type Recording, type Recordings } from "./store";

const nextWord = (recordings: Recordings) =>
  READING_ORDER.find((word) => !recordings[word.id]?.heard)?.id ?? null;

/** Words still waiting for an Azure score, as [shown word, expected word]. */
const unscored = (recordings: Recordings) =>
  READING_ORDER.flatMap((word) => {
    const recording = recordings[word.id];
    if (!recording?.heard) return [];
    return [word.id, word.twin]
      .filter((expected) => !(expected in recording.scores))
      .map((expected) => [word.id, expected] as const);
  });

export function SoundTest({ azureConnected }: { azureConnected: boolean }) {
  const [recordings, setRecordings] = useState<Recordings | null>(null);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [phase, setPhase] = useState<"ready" | "recording" | "choosing">("ready");
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [scoreError, setScoreError] = useState<string | null>(null);
  const [scoring, setScoring] = useState(false);

  // The scoring queue outlives a render, so it reads the latest data from here.
  const latest = useRef<Recordings>({});
  const queueRunning = useRef(false);
  const player = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let active = true;
    loadRecordings()
      .catch(() => {
        if (active) setMicError("Saved recordings could not be opened. Private browsing may block them.");
        return {} as Recordings;
      })
      .then((saved) => {
        if (!active) return;
        latest.current = saved;
        setRecordings(saved);
        const next = nextWord(saved);
        setCurrentId(next);
        if (next && saved[next]) setPhase("choosing");
      });
    return () => {
      active = false;
      player.current?.pause();
      closeMicrophone();
    };
  }, []);

  const store = useCallback(async (id: string, recording: Recording) => {
    latest.current = { ...latest.current, [id]: recording };
    setRecordings(latest.current);
    try {
      await saveRecording(id, recording);
    } catch {
      setMicError("This recording could not be saved in the browser. Free some space, then record it again.");
    }
  }, []);

  /** Sends one request at a time: the free Azure plan allows no more. */
  const scoreAll = useCallback(async () => {
    if (!azureConnected || queueRunning.current) return;
    queueRunning.current = true;
    setScoring(true);
    setScoreError(null);
    try {
      for (let job = unscored(latest.current)[0]; job; job = unscored(latest.current)[0]) {
        const [id, expected] = job;
        const sent = latest.current[id];
        const response = await fetch(`/api/drills/${expected}/score`, {
          method: "POST",
          headers: { "content-type": "audio/wav" },
          body: sent.wav,
        });
        const body = (await response.json()) as { score: SoundScore; message?: string };
        if (!response.ok) throw new Error(body.message);
        const now = latest.current[id];
        // Skip the answer if this word was recorded again or cleared meanwhile.
        if (now?.wav !== sent.wav) continue;
        await store(id, { ...now, scores: { ...now.scores, [expected]: body.score } });
      }
    } catch (error) {
      setScoreError(
        error instanceof Error && error.message && !(error instanceof TypeError) && !(error instanceof SyntaxError)
          ? error.message
          : "The app's server did not answer. Check that it is still running, then try again.",
      );
    } finally {
      queueRunning.current = false;
      setScoring(false);
    }
  }, [azureConnected, store]);

  const play = useCallback((wav: ArrayBuffer) => {
    player.current?.pause();
    const url = URL.createObjectURL(new Blob([wav], { type: "audio/wav" }));
    const audio = new Audio(url);
    audio.onended = () => URL.revokeObjectURL(url);
    player.current = audio;
    // The browser may block this. The Play again button still works.
    audio.play().catch(() => {});
  }, []);

  async function record() {
    if (!currentId || phase === "recording") return;
    setMicError(null);
    player.current?.pause();
    try {
      const mic = await openMicrophone();
      setAnalyser(mic.analyser);
      setPhase("recording");
      const { wav, hissHz } = await recordClip();
      await store(currentId, { wav, hissHz: hissHz(), heard: null, scores: {} });
      setPhase("choosing");
      play(wav);
    } catch (error) {
      setPhase(latest.current[currentId] ? "choosing" : "ready");
      setMicError(
        error instanceof RecorderError ? error.message : "Recording failed. Reload the page and try again.",
      );
    } finally {
      setAnalyser(null);
    }
  }

  async function choose(heard: Sound) {
    if (!currentId) return;
    const saving = store(currentId, { ...latest.current[currentId], heard });
    // Move on at once, so the choice and the next word appear together.
    openWord(nextWord(latest.current));
    await saving;
    void scoreAll();
  }

  function openWord(id: string | null) {
    setMicError(null);
    setCurrentId(id);
    setPhase(id && latest.current[id] ? "choosing" : "ready");
    if (!id) closeMicrophone();
  }

  async function startAgain() {
    if (!window.confirm("Delete all recordings and scores from this browser? This cannot be undone.")) return;
    player.current?.pause();
    await deleteRecordings();
    latest.current = {};
    setRecordings({});
    setScoreError(null);
    openWord(READING_ORDER[0].id);
  }

  if (!recordings) return <p className="text-lg">Opening your recordings.</p>;

  const word = currentId ? findWord(currentId)! : null;
  const done = READING_ORDER.filter((w) => recordings[w.id]?.heard).length;
  const waiting = unscored(recordings).length;
  const marks = READING_ORDER.flatMap((w) => {
    const r = recordings[w.id];
    return r?.heard && r.hissHz ? [{ id: w.id, hz: r.hissHz, heard: r.heard }] : [];
  });
  const lastMark = word ? READING_ORDER[READING_ORDER.indexOf(word) - 1]?.id ?? null : null;

  return (
    <>
      {!azureConnected && (
        <p className="mb-10 max-w-[70ch] border-l-4 border-ink pl-4">
          <strong>Azure Speech is not connected yet.</strong> You can record now.
          Your words are saved in this browser and scored after you add the key
          to <code>.env.local</code>. The README has the steps.
        </p>
      )}

      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-20">
        <section aria-label="Record a word">
          {word ? (
            <>
              <p className="text-lg">Say this word once, in your normal voice.</p>
              <p
                data-testid="word"
                className={`mt-2 font-display text-[clamp(5rem,17vw,12rem)] font-bold leading-[1.05] tracking-tight ${
                  word.sound === "s" ? "text-ess" : "text-esh"
                }`}
              >
                {word.text}
              </p>
              <p className="mt-3 text-lg">
                <strong>{LETTERS[word.sound]} sound.</strong> {HINTS[word.sound]}
              </p>

              <div className="mt-8 min-h-44">
                {phase === "choosing" ? (
                  <div role="group" aria-labelledby="question">
                    <p id="question" className="text-lg font-bold">
                      Listen to your recording. Which sound do you hear?
                    </p>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <button type="button" className="btn bg-ess" onClick={() => choose("s")}>I hear S</button>
                      <button type="button" className="btn bg-esh" onClick={() => choose("sh")}>I hear SH</button>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <button type="button" className="btn-quiet" onClick={() => play(recordings[word.id].wav)}>Play again</button>
                      <button type="button" className="btn-quiet" onClick={record}>Record again</button>
                    </div>
                  </div>
                ) : (
                  <button type="button" className="btn bg-ink" onClick={record} disabled={phase === "recording"}>
                    {phase === "recording" ? "Recording, say it now" : "Record"}
                  </button>
                )}
                {micError && <p role="alert" className="mt-5 max-w-[55ch] font-bold">{micError}</p>}
              </div>
            </>
          ) : (
            <>
              <h2 className="font-display text-5xl font-semibold">All 30 words are recorded</h2>
              <p className="mt-4 max-w-[55ch] text-lg">
                Choose any word below to hear it, change what you heard, or record it again.
              </p>
              {micError && <p role="alert" className="mt-5 max-w-[55ch] font-bold">{micError}</p>}
            </>
          )}

          <div className="mt-8">
            <p>{done} of {READING_ORDER.length} words done</p>
            <ol className="mt-3 flex flex-wrap gap-x-1 gap-y-2">
              {READING_ORDER.map((w) => {
                const heard = recordings[w.id]?.heard;
                return (
                  <li key={w.id}>
                    <button
                      type="button"
                      disabled={phase === "recording"}
                      onClick={() => openWord(w.id)}
                      aria-current={w.id === currentId ? "step" : undefined}
                      aria-label={`${w.text}, ${heard ? `heard as ${LETTERS[heard]}` : "not done"}`}
                      className={`min-h-9 border-b-4 px-1.5 ${
                        heard === "s" ? "border-ess" : heard === "sh" ? "border-esh" : "border-line text-soft"
                      } ${w.id === currentId ? "bg-tint font-bold text-ink" : ""}`}
                    >
                      {w.text}
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>

          <div aria-live="polite" className="mt-6">
            {scoring && <p>Azure is scoring. {waiting} checks left.</p>}
            {scoreError && <p className="max-w-[60ch] font-bold">{scoreError}</p>}
          </div>
          {azureConnected && !scoring && waiting > 0 && (
            <button type="button" className="btn-quiet mt-3" onClick={scoreAll}>
              Score saved recordings
            </button>
          )}
        </section>

        <HissLadder marks={marks} latest={lastMark} analyser={analyser} />
      </div>

      <Results recordings={recordings} />

      {Object.keys(recordings).length > 0 && (
        <button type="button" className="mt-10 underline underline-offset-4 disabled:opacity-50" onClick={startAgain} disabled={scoring || phase === "recording"}>
          Delete recordings and start again
        </button>
      )}
    </>
  );
}
