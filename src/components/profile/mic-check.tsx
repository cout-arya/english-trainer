"use client";

import { useEffect, useRef, useState } from "react";
import { closeMicrophone, openMicrophone, recordClip, RecorderError } from "../recorder";

const TEST_MS = 3000;

/** Records three seconds and plays them back, so problems show up early. */
export function MicCheck() {
  const [state, setState] = useState<"idle" | "recording" | "played">("idle");
  const [error, setError] = useState<string | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);

  useEffect(
    () => () => {
      player.current?.pause();
      closeMicrophone();
    },
    [],
  );

  async function test() {
    player.current?.pause();
    setError(null);
    try {
      await openMicrophone();
      setState("recording");
      const { wav } = await recordClip(TEST_MS);
      const url = URL.createObjectURL(new Blob([wav], { type: "audio/wav" }));
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      player.current = audio;
      setState("played");
      await audio.play().catch(() => {});
    } catch (problem) {
      setState("idle");
      setError(problem instanceof RecorderError ? problem.message : "Recording failed. Reload the page and try again.");
    } finally {
      closeMicrophone();
    }
  }

  return (
    <section aria-labelledby="mic">
      <h2 id="mic" className="text-lg font-bold">Check your microphone</h2>
      <p className="mt-1 max-w-[60ch] text-soft">
        Say your name and the job you want. You will hear it back after 3 seconds.
      </p>
      <button type="button" className="btn-quiet mt-3 disabled:opacity-60" onClick={test} disabled={state === "recording"}>
        {state === "recording" ? "Recording, speak now" : state === "played" ? "Test again" : "Test my microphone"}
      </button>
      <div aria-live="polite">
        {state === "played" && (
          <p className="mt-3 max-w-[60ch]">
            If you heard yourself clearly, you are ready. If not, check your
            volume, move closer to the microphone and test again.
          </p>
        )}
        {error && <p className="mt-3 max-w-[60ch] font-bold">{error}</p>}
      </div>
    </section>
  );
}
