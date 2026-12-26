"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { TURN_MS, type TalkTurn } from "@/lib/talk/topics";
import { voiceUrl } from "@/lib/talk/voice";
import { keepAnswer } from "../baseline/answer-store";
import { closeMicrophone, openMicrophone, recordSpeech, RecorderError, type Speech } from "../recorder";
import { check } from "../request";
import { watchForSilence } from "./listen";
import { checkSoundsLater } from "./sound-checks";

/** The partner's next line. */
type Next = { turn: TalkTurn };

export type Phase = "ready" | "partner" | "listening" | "sending";

const AUTO_KEY = "talk-listen-automatically";
const readAuto = () => {
  try {
    return localStorage.getItem(AUTO_KEY) !== "off";
  } catch {
    return true;
  }
};

/**
 * Runs a spoken talk or interview: the partner speaks, the learner speaks, and
 * round again. `silenceMs` is the quiet time that ends an answer.
 */
export function useSpokenTurns({ id, saved, silenceMs }: { id: string; saved: TalkTurn[]; silenceMs?: number }) {
  const [turns, setTurns] = useState(saved);
  const [phase, setPhase] = useState<Phase>("ready");
  /** Nothing was said for a while, or the learner asked for help. */
  const [help, setHelp] = useState(false);
  const [over, setOver] = useState(false);
  const [auto, setAuto] = useState(true);
  const [recording, setRecording] = useState<Speech | null>(null);
  const [error, setError] = useState<string | null>(null);

  const player = useRef<HTMLAudioElement | null>(null);
  const stop = useRef<AbortController | null>(null);
  /** Goes up when something new starts, so late events from the last step are ignored. */
  const step = useRef(0);
  const autoNow = useRef(true);
  const opened = useRef(false);

  const line = turns.findLast((t) => t.speaker === "partner")!;

  const send = useCallback(
    async (speech: Speech): Promise<{ next: Next; last: boolean } | null> => {
      const mine = ++step.current;
      setPhase("sending");
      setError(null);
      try {
        const response = await check(
          fetch(`/api/talk/${id}${speech.early ? `?early=${speech.early}` : ""}`, { method: "POST", headers: { "content-type": "application/octet-stream" }, body: speech.file }),
        );
        const result = (await response.json()) as { turns: TalkTurn[]; last: boolean; listen: boolean };
        // Both are for the report, and neither holds up the talk.
        const [said] = result.turns;
        void keepAnswer(said.id, speech.file);
        if (result.listen) checkSoundsLater(id, said.id, speech.wav);
        if (mine !== step.current) return null;
        setTurns((before) => [...before, ...result.turns]);
        setRecording(null);
        setHelp(false);
        return { next: { turn: result.turns[1] }, last: result.last };
      } catch (problem) {
        if (mine !== step.current) return null;
        setPhase("ready");
        setError((problem as Error).message);
        return null;
      }
    },
    [id],
  );

  const listen = useCallback(async (): Promise<Speech | null> => {
    const mine = ++step.current;
    player.current?.pause();
    setError(null);
    setRecording(null);
    let unwatch = () => {};
    let early: { key: string; drop: AbortController } | null = null;
    const dropEarly = () => {
      early?.drop.abort();
      early = null;
    };
    try {
      const { analyser } = await openMicrophone();
      if (mine !== step.current) return null;
      setPhase("listening");
      const control = new AbortController();
      stop.current = control;
      const recorded = await recordSpeech(TURN_MS, control.signal, (soFar) => {
        unwatch = watchForSilence(analyser, {
          onDone: () => autoNow.current && control.abort(),
          onStuck: () => setHelp(true),
          // The reply is prepared during the pause, and dropped if more is said.
          onPause: () => {
            const { key, drop } = (early = { key: crypto.randomUUID(), drop: new AbortController() });
            soFar()
              .then((body) =>
                fetch(`/api/talk/${id}/early/${key}`, {
                  method: "POST",
                  headers: { "content-type": "application/octet-stream" },
                  body,
                  signal: drop.signal,
                }),
              )
              .catch(() => {});
          },
          onResume: dropEarly,
        }, silenceMs);
      });
      if (mine !== step.current) {
        dropEarly();
        return null;
      }
      const speech = { ...recorded, early: (early as { key: string } | null)?.key };
      setRecording(speech);
      return speech;
    } catch (problem) {
      dropEarly();
      if (mine !== step.current) return null;
      setPhase("ready");
      setError(problem instanceof RecorderError ? problem.message : "Recording failed. Reload the page and try again.");
      return null;
    } finally {
      unwatch();
    }
  }, [id, silenceMs]);

  /** Plays the partner's line. Resolves `true` when it was heard to the end. */
  const play = useCallback(({ turn }: Next): Promise<boolean> => {
    const mine = ++step.current;
    player.current?.pause();
    setPhase("partner");
    return new Promise((resolve) => {
      const audio = new Audio(voiceUrl("turn", turn.id));
      player.current = audio;
      const finish = (heard: boolean) => {
        const current = mine === step.current;
        if (current) setPhase("ready");
        resolve(heard && current);
      };
      audio.onended = () => finish(true);
      audio.onerror = () => {
        if (mine === step.current) setError("The voice is slow right now. Read the question above, then press Speak.");
        finish(false);
      };
      // The browser blocks sound until the page has been clicked.
      audio.play().catch(() => finish(false));
    });
  }, []);

  /** Partner speaks, learner speaks, and round again until something needs a click. */
  const run = useCallback(
    async (from: Next | "listen" | Speech) => {
      let next = from;
      for (;;) {
        if (next !== "listen" && "turn" in next) {
          const heard = await play(next);
          if (!heard || !autoNow.current) return;
          next = "listen";
        }
        const speech: Speech | null = next === "listen" ? await listen() : (next as Speech);
        if (!speech) return;
        const result = await send(speech);
        if (!result) return;
        if (result.last) {
          setOver(true);
          closeMicrophone();
          await play(result.next);
          return;
        }
        next = result.next;
      }
    },
    [listen, play, send],
  );

  /** Ends whatever is happening now: the voice, the recording or the wait. */
  const halt = useCallback(() => {
    step.current++;
    stop.current?.abort();
    player.current?.pause();
    closeMicrophone();
    setPhase("ready");
  }, []);

  useEffect(() => {
    // Waits a moment, because React runs effects twice during development.
    const timer = setTimeout(() => {
      if (opened.current) return;
      opened.current = true;
      autoNow.current = readAuto();
      setAuto(autoNow.current);
      void run({ turn: line });
    });
    return () => {
      clearTimeout(timer);
      halt();
    };
    // Runs once for each visit. `line` is only the opening line here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function changeAuto(on: boolean) {
    setAuto(on);
    autoNow.current = on;
    try {
      localStorage.setItem(AUTO_KEY, on ? "on" : "off");
    } catch {
      // The choice still works until the page closes.
    }
  }

  return {
    turns, line, phase, help, over, auto, error, halt, changeAuto,
    askForHelp: () => setHelp(true),
    /** Opens the microphone. */
    speak: () => void run("listen"),
    /** Ends the answer and sends it. */
    finish: () => stop.current?.abort(),
    hearAgain: () => void run({ turn: line }),
    /** Set only when an answer was recorded but could not be sent. */
    sendAgain: recording && error ? () => void run(recording) : null,
  };
}
