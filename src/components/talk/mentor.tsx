"use client";

import { useEffect, useRef, useState } from "react";
import type { Lesson } from "@/lib/talk/report";
import { voiceUrl } from "@/lib/talk/voice";

/** The mentor explains the report aloud, one part at a time. Closed until it is wanted. */
export function Mentor({ id, name, parts }: { id: string; name: string; parts: Lesson["parts"] }) {
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const player = useRef<HTMLAudioElement | null>(null);
  /** The part that `player` holds, so that a pause can be continued. */
  const loaded = useRef(-1);

  useEffect(
    () => () => {
      player.current?.pause();
      setPlaying(false);
    },
    [],
  );

  const source = (part: number) => voiceUrl("lesson", `${id}.${part}`);

  function play(part: number) {
    setOpen(true);
    setFailed(false);
    setAt(part);
    setPlaying(true);
    if (loaded.current !== part) {
      player.current?.pause();
      const audio = new Audio(source(part));
      player.current = audio;
      loaded.current = part;
      audio.onended = () => {
        loaded.current = -1;
        if (part + 1 < parts.length) play(part + 1);
        else {
          setPlaying(false);
          setAt(0);
        }
      };
      audio.onerror = () => {
        if (player.current !== audio) return;
        loaded.current = -1;
        setPlaying(false);
        setFailed(true);
      };
      // Gets the next part ready, so there is no gap between them.
      if (part + 1 < parts.length) void fetch(source(part + 1)).catch(() => {});
    }
    player.current!.play().catch(() => setPlaying(false));
  }

  function pause() {
    player.current?.pause();
    setPlaying(false);
  }

  /** Moves to another part, and keeps talking only if the mentor already was. */
  function go(part: number) {
    if (playing) return play(part);
    player.current?.pause();
    loaded.current = -1;
    setAt(part);
  }

  if (!open) {
    return (
      <div className="mt-7 flex flex-wrap items-center gap-3">
        <button type="button" className="btn bg-ink" onClick={() => play(0)}>Listen to {name}</button>
        <button type="button" className="btn-quiet" onClick={() => setOpen(true)}>Read the lesson</button>
      </div>
    );
  }
  return (
    <section aria-labelledby="mentor" className="mt-7 rounded-lg bg-ink p-6 text-white sm:p-9">
      <div className="flex items-center gap-5">
        <span
          aria-hidden
          data-phase={playing ? "mentor" : "ready"}
          className="talk-face grid size-15 shrink-0 place-items-center rounded-full bg-friend font-display text-2xl font-extrabold text-ink"
        >
          {name[0]}
        </span>
        <div className="grow">
          <h2 id="mentor" className="font-display text-2xl font-bold">{name}, your AI mentor</h2>
          <p data-testid="mentor-part">Part {at + 1} of {parts.length}: {parts[at].title}</p>
        </div>
      </div>
      <p className="mt-6 min-h-32 max-w-[62ch] text-xl leading-relaxed" data-testid="mentor-text">{parts[at].text}</p>
      {failed && <p role="alert" className="mt-3 font-bold">The voice could not be played. You can read the lesson here, or try again.</p>}
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" className="btn bg-live text-ink! focus-visible:outline-white" onClick={() => (playing ? pause() : play(at))}>
          {playing ? "Pause" : at === 0 ? "Listen" : "Continue"}
        </button>
        <button type="button" className="min-h-11 rounded-md border-2 border-white px-4 font-bold disabled:opacity-40 focus-visible:outline-white" onClick={() => go(at - 1)} disabled={at === 0}>
          Back
        </button>
        <button type="button" className="min-h-11 rounded-md border-2 border-white px-4 font-bold disabled:opacity-40 focus-visible:outline-white" onClick={() => go(at + 1)} disabled={at === parts.length - 1}>
          Next
        </button>
        <button
          type="button"
          className="min-h-11 px-2 underline underline-offset-4 focus-visible:outline-white"
          onClick={() => {
            pause();
            setOpen(false);
          }}
        >
          Close
        </button>
      </div>
    </section>
  );
}
