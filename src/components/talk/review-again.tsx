"use client";

import { useState, useTransition } from "react";
import { endTalk } from "@/app/talk-actions";

/** Shown when a talk ended but its feedback could not be prepared. */
export function ReviewAgain({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="mt-8 max-w-[60ch] text-lg">
      <p>Your talk is saved, but the feedback is not ready.</p>
      {error && <p role="alert" className="mt-3 font-bold">{error}</p>}
      <button type="button" className="btn-quiet mt-4 disabled:opacity-60" disabled={pending} onClick={() => start(async () => setError(await endTalk(id)))}>
        {pending ? "Preparing your feedback" : "Get my feedback"}
      </button>
    </div>
  );
}
