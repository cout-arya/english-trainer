"use client";

import { useEffect, useRef, useState } from "react";

export function HearButton({ src }: { src: string }) {
  const [state, setState] = useState<"idle" | "playing" | "failed">("idle");
  const player = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => player.current?.pause(), []);

  function play() {
    player.current?.pause();
    const audio = new Audio(src);
    player.current = audio;
    audio.onended = () => setState("idle");
    audio.onerror = () => setState("failed");
    setState("playing");
    audio.play().catch(() => setState("failed"));
  }
  return (
    <>
      <button type="button" className="btn-quiet mt-3" onClick={play}>
        {state === "playing" ? "Playing" : "Hear it"}
      </button>
      {state === "failed" && <p role="alert" className="mt-2 font-bold">The voice could not be played. Try again.</p>}
    </>
  );
}
