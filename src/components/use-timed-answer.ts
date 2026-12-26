"use client";

import { useEffect, useRef, useState } from "react";
import { closeMicrophone, openMicrophone, recordSpeech, RecorderError } from "./recorder";

/**
 * Records one answer of up to `limitMs` and sends it. When sending fails, the
 * recording is kept so that nothing has to be said again.
 */
export function useTimedAnswer({ limitMs, send }: { limitMs: number; send: (speech: Blob) => Promise<void> }) {
  const [phase, setPhase] = useState<"ready" | "recording" | "sending">("ready");
  const [seconds, setSeconds] = useState(0);
  const [recording, setRecording] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const stop = useRef<AbortController | null>(null);
  const active = useRef(true);

  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      stop.current?.abort();
      closeMicrophone();
      setPhase("ready");
    };
  }, []);

  useEffect(() => {
    if (phase !== "recording") return;
    const started = Date.now();
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 250);
    return () => clearInterval(timer);
  }, [phase]);

  async function submit(speech: Blob) {
    setPhase("sending");
    setError(null);
    try {
      await send(speech);
      setRecording(null);
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setPhase("ready");
    }
  }

  async function record() {
    setError(null);
    setRecording(null);
    setSeconds(0);
    let speech: Blob;
    try {
      await openMicrophone();
      setPhase("recording");
      stop.current = new AbortController();
      speech = (await recordSpeech(limitMs, stop.current.signal)).file;
    } catch (problem) {
      setPhase("ready");
      setError(problem instanceof RecorderError ? problem.message : "Recording failed. Reload the page and try again.");
      return;
    } finally {
      closeMicrophone();
    }
    // The page was left while recording.
    if (!active.current) return;
    setRecording(speech);
    await submit(speech);
  }

  return {
    phase,
    seconds,
    secondsLeft: Math.max(0, Math.round(limitMs / 1000) - seconds),
    error,
    record: () => void record(),
    finish: () => stop.current?.abort(),
    /** Set only when an answer was recorded but could not be sent. */
    sendAgain: recording && error ? () => void submit(recording) : null,
  };
}
