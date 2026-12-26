"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { check } from "../request";
import { soundsChecked } from "./sound-checks";

/** Longest wait for the last pronunciation checks. */
const SOUNDS_LIMIT_MS = 60_000;

type Step = "report" | "sounds" | "lesson";
const MESSAGES: Record<Step, string> = {
  report: "Reading every sentence you said. This takes about 10 seconds.",
  sounds: "Listening to how you said each word.",
  lesson: "Your mentor is getting ready to explain your report.",
};

/**
 * Makes the parts of a report that are still missing, and refreshes the page as
 * each one is ready. Opening the page again carries on from where it stopped.
 */
export function ReportMaker({ id, hasReport, hasLesson }: { id: string; hasReport: boolean; hasLesson: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState<Step | null>(null);
  const [error, setError] = useState<string | null>(null);
  const working = useRef(false);

  const make = useCallback(async () => {
    if (working.current) return;
    working.current = true;
    setError(null);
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
      {step ? MESSAGES[step] : hasLesson ? "Your report is ready." : ""}
    </p>
  );
}
