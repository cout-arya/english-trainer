"use client";

import { useState, useTransition } from "react";
import { deleteAccount } from "@/app/actions";
import { deleteAnswers } from "../baseline/answer-store";
import { deleteRecordings } from "../sound-test/store";
import { clearBrowserProgress } from "../sound-trainer/store";

export function DeleteAccount() {
  const [pending, start] = useTransition();
  const [asking, setAsking] = useState(false);

  if (!asking) {
    return (
      <button type="button" className="btn-quiet mt-5" onClick={() => setAsking(true)}>
        Delete my account
      </button>
    );
  }
  return (
    <div className="mt-5" role="group" aria-label="Confirm deletion">
      <p className="text-lg font-bold">Delete everything now?</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          autoFocus
          disabled={pending}
          className="btn-quiet"
          onClick={() => setAsking(false)}
        >
          Keep my account
        </button>
        <button
          type="button"
          disabled={pending}
          className="btn bg-esh disabled:opacity-60"
          onClick={() =>
            start(async () => {
              // Browser data goes first, because the account step leaves this page.
              await Promise.allSettled([deleteRecordings(), deleteAnswers(), clearBrowserProgress()]);
              await deleteAccount();
            })
          }
        >
          {pending ? "Deleting" : "Delete everything"}
        </button>
      </div>
    </div>
  );
}
