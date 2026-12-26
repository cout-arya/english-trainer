"use client";

import { useEffect, useRef, useState } from "react";
import { readAnswer } from "../baseline/answer-store";

type State = "idle" | "playing" | "failed";

function usePlayer() {
  const [state, setState] = useState<State>("idle");
  const player = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => player.current?.pause(), []);

  function play(src: string, done = () => {}) {
    player.current?.pause();
    const audio = new Audio(src);
    player.current = audio;
    const finish = (next: State) => () => {
      done();
      setState(next);
    };
    audio.onended = finish("idle");
    audio.onpause = finish("idle");
    audio.onerror = finish("failed");
    setState("playing");
    audio.play().catch(() => {});
  }
  return { state, play, stop: () => player.current?.pause() };
}

const SMALL = "min-h-9 underline underline-offset-4";

/** Plays something the app says. `label` tells screen readers what it is. */
export function HearButton({ src, label, children = "Hear it" }: { src: string; label?: string; children?: string }) {
  const { state, play, stop } = usePlayer();
  return (
    <>
      <button
        type="button"
        className={SMALL}
        aria-label={label && state !== "playing" ? `${children}: ${label}` : undefined}
        onClick={() => (state === "playing" ? stop() : play(src))}
      >
        {state === "playing" ? "Stop" : children}
      </button>
      {state === "failed" && <span role="alert" className="ml-3 font-bold">The voice could not be played. Try again.</span>}
    </>
  );
}

/** Plays the learner's own answer. Shown only on the device that recorded it. */
export function HearMyself({ turnId }: { turnId: string }) {
  const [mine, setMine] = useState<Blob | null>(null);
  const { state, play, stop } = usePlayer();
  useEffect(() => {
    let active = true;
    void readAnswer(turnId).then((found) => active && setMine(found ?? null));
    return () => {
      active = false;
    };
  }, [turnId]);
  if (!mine) return null;
  return (
    <button
      type="button"
      className={SMALL}
      onClick={() => {
        if (state === "playing") return stop();
        const url = URL.createObjectURL(mine);
        play(url, () => URL.revokeObjectURL(url));
      }}
    >
      {state === "playing" ? "Stop" : "Hear myself"}
    </button>
  );
}
