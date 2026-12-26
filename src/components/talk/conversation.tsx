"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { endTalk } from "@/app/talk-actions";
import { showLength } from "@/lib/talk/show";
import { TURN_MS, type TalkTurn } from "@/lib/talk/topics";
import { keepAnswer } from "../baseline/answer-store";
import { closeMicrophone, openMicrophone, recordSpeech, RecorderError, type Speech } from "../recorder";
import { check } from "../request";
import { watchForSilence } from "./listen";
import { checkSoundsLater } from "./sound-checks";

/** The partner's next line. */
type Next = { turn: TalkTurn };

type Phase = "ready" | "partner" | "listening" | "sending";

const AUTO_KEY = "talk-listen-automatically";
const readAuto = () => {
  try {
    return localStorage.getItem(AUTO_KEY) !== "off";
  } catch {
    return true;
  }
};

export function Conversation({
  id,
  topic,
  partner,
  saved,
}: {
  id: string;
  topic: string;
  partner: string;
  saved: TalkTurn[];
}) {
  const [turns, setTurns] = useState(saved);
  const [phase, setPhase] = useState<Phase>("ready");
  const [help, setHelp] = useState(false);
  const [over, setOver] = useState(false);
  const [auto, setAuto] = useState(true);
  const [recording, setRecording] = useState<Speech | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ending, startEnding] = useTransition();

  const player = useRef<HTMLAudioElement | null>(null);
  const stop = useRef<AbortController | null>(null);
  /** Goes up when something new starts, so late events from the last step are ignored. */
  const step = useRef(0);
  const autoNow = useRef(true);
  const opened = useRef(false);

  const line = turns.findLast((t) => t.speaker === "partner")!;
  const lastSaid = turns.findLast((t) => t.speaker === "learner");
  const spokenMs = turns.reduce((sum, t) => sum + (t.speaker === "learner" ? t.speechMs : 0), 0);

  const send = useCallback(
    async (speech: Speech): Promise<{ next: Next; last: boolean } | null> => {
      const mine = ++step.current;
      setPhase("sending");
      setError(null);
      try {
        const response = await check(
          fetch(`/api/talk/${id}${speech.early ? `?early=${speech.early}` : ""}`, { method: "POST", headers: { "content-type": "application/octet-stream" }, body: speech.file }),
        );
        const result = (await response.json()) as { turns: TalkTurn[]; last: boolean };
        // Both are for the report, and neither holds up the talk.
        const [said] = result.turns;
        void keepAnswer(said.id, speech.file);
        checkSoundsLater(id, said.id, speech.wav);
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
        });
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
  }, [id]);

  /** Plays the partner's line. Resolves `true` when it was heard to the end. */
  const play = useCallback(({ turn }: Next): Promise<boolean> => {
    const mine = ++step.current;
    player.current?.pause();
    setPhase("partner");
    return new Promise((resolve) => {
      const audio = new Audio(`/api/voice/turn/${turn.id}`);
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

  function end() {
    halt();
    startEnding(async () => {
      await endTalk(id);
    });
  }

  const status: Record<Phase, string> = {
    partner: `${partner} is talking`,
    listening: "Your turn. I'm listening.",
    sending: `${partner} is thinking`,
    ready: over ? "That was a good talk" : "Press Speak when you are ready",
  };

  return (
    <section aria-label={`Talk with ${partner}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1">
        <h1 className="font-display text-2xl font-semibold">{topic}</h1>
        <p className="text-soft" data-testid="spoken">
          {spokenMs > 0 ? `You have spoken for ${showLength(spokenMs)}` : "Aim to speak for 3 minutes in total"}
        </p>
      </div>

      <div className="mt-10 flex items-center gap-5">
        <span
          aria-hidden
          data-phase={phase}
          className="talk-face grid size-20 shrink-0 place-items-center rounded-full bg-ink font-display text-3xl font-semibold text-white"
        >
          {partner[0]}
        </span>
        <div>
          <p className="text-lg font-bold">{partner}</p>
          <p role="status" className="text-lg text-soft">{status[phase]}</p>
        </div>
      </div>

      <p data-testid="partner-line" className="mt-7 max-w-[34ch] font-display text-[clamp(1.75rem,4.5vw,2.75rem)] font-semibold leading-[1.25]">
        {line.text}
      </p>

      {help && !over && line.starters.length > 0 && (
        <div className="mt-6" data-testid="help">
          <p className="font-bold">You could begin with:</p>
          <ul className="mt-2 flex flex-wrap gap-3">
            {line.starters.map((starter) => (
              <li key={starter} className="rounded-md bg-tint px-4 py-2 text-lg">{starter}</li>
            ))}
          </ul>
        </div>
      )}

      {error && <p role="alert" className="mt-6 max-w-[55ch] text-lg font-bold">{error}</p>}

      <div className="mt-8 flex flex-wrap items-center gap-3">
        {over ? (
          <button type="button" className="btn bg-ink disabled:opacity-60" onClick={end} disabled={ending}>
            {ending ? "Opening your report" : "See my report"}
          </button>
        ) : phase === "listening" ? (
          <button type="button" className="btn bg-esh" onClick={() => stop.current?.abort()}>I&rsquo;m done</button>
        ) : recording && error ? (
          <button type="button" className="btn bg-ink" onClick={() => run(recording)}>Send it again</button>
        ) : (
          <button type="button" className="btn bg-ink disabled:opacity-60" onClick={() => run("listen")} disabled={phase === "sending" || ending}>
            Speak
          </button>
        )}
        {!over && recording && error && (
          <button type="button" className="btn-quiet" onClick={() => run("listen")}>Say it again</button>
        )}
        {!over && !help && line.starters.length > 0 && phase !== "sending" && (
          <button type="button" className="btn-quiet" onClick={() => setHelp(true)}>Help me start</button>
        )}
        {phase === "ready" && !over && (
          <button type="button" className="btn-quiet" onClick={() => run({ turn: line })} disabled={ending}>Hear it again</button>
        )}
        {!over &&
          (lastSaid ? (
            <button type="button" className="btn-quiet disabled:opacity-60" onClick={end} disabled={ending || phase === "sending"}>
              {ending ? "Opening your report" : "End the talk"}
            </button>
          ) : (
            <Link href="/talk" className="btn-quiet inline-flex items-center">Change topic</Link>
          ))}
      </div>

      <label className="mt-6 flex max-w-[60ch] cursor-pointer items-start gap-3">
        <input type="checkbox" checked={auto} onChange={(e) => changeAuto(e.target.checked)} className="mt-1 size-5 shrink-0 accent-ink" />
        <span>
          Keep the talk going by itself. The microphone opens after {partner} speaks,
          and closes when you stop for a few seconds.
        </span>
      </label>

      {lastSaid && (
        <details className="mt-10 max-w-[65ch] border-t border-line pt-5">
          <summary className="cursor-pointer text-lg font-bold">What we said so far</summary>
          <Lines turns={turns} partner={partner} />
        </details>
      )}
    </section>
  );
}

function Lines({ turns, partner }: { turns: TalkTurn[]; partner: string }) {
  return (
    <ol className="mt-4 grid gap-3">
      {turns.map((turn) => (
        <li key={turn.id} className={turn.speaker === "learner" ? "border-l-4 border-ink pl-4" : "border-l-4 border-line pl-4 text-soft"}>
          <span className="font-bold">{turn.speaker === "learner" ? "You" : partner}: </span>
          {turn.text}
        </li>
      ))}
    </ol>
  );
}
