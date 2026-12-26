"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { check } from "../request";
import { soundsChecked } from "./sound-checks";

/** Longest wait for the last pronunciation checks. */
const SOUNDS_LIMIT_MS = 60_000;

type Step = "report" | "sounds" | "lesson";
/** The free AI service can be busy, so a long wait is explained. */
const SLOW_MS = 25_000;
const MESSAGES: Record<Step, string> = {
  report: "Reading every sentence you said.",
  sounds: "Listening to how you said each word.",
  lesson: "Your mentor is getting ready to explain your report.",
};

/**
 * Makes the parts of a report that are still missing, and refreshes the page as
 * each one is ready. Opening the page again carries on from where it stopped.
 */
export function ReportMaker({
  id,
  kind,
  hasReport,
  hasLesson,
}: {
  id: string;
  kind: "talk" | "interview";
  hasReport: boolean;
  hasLesson: boolean;
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  const working = useRef(false);

  const make = useCallback(async () => {
    if (working.current) return;
    working.current = true;
    setError(null);
    setSlow(false);
    const slowTimer = setTimeout(() => setSlow(true), SLOW_MS);
    const post = (part: "report" | "lesson") => check(fetch(`/api/talk/${id}/${part}`, { method: "POST" }));
    try {
      if (!hasReport) {
        setStep("report");
        await post("report");
        router.refresh();
      }
      setStep("sounds");
      await soundsChecked(id, SOUNDS_LIMIT_MS);
      setStep("lesson");
      await post("lesson");
      router.refresh();
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      clearTimeout(slowTimer);
      setStep(null);
      working.current = false;
    }
  }, [hasReport, id, router]);

  useEffect(() => {
    if (hasLesson || error) return;
    // Waits a moment, because React runs effects twice during development.
    const timer = setTimeout(() => void make());
    return () => clearTimeout(timer);
  }, [error, hasLesson, make]);

  if (error) {
    return (
      <div className="mt-8 max-w-[60ch] border-l-4 border-ink pl-5 text-lg">
        <p role="alert"><strong>Part of your report is not ready.</strong> {error}</p>
        <button type="button" className="btn-quiet mt-3" onClick={() => void make()}>Try again</button>
      </div>
    );
  }
  return (
    <p role="status" className={step ? "mt-8 border-l-4 border-ink pl-5 text-lg" : "sr-only"}>
      {step && MESSAGES[step]}
      {step === "report" && !slow && ` This takes about ${kind === "interview" ? 20 : 10} seconds.`}
      {step && slow && " The free AI service is busy, so this can take a minute or two. You can leave and come back later."}
      {!step && hasLesson && "Your report is ready."}
    </p>
  );
}
