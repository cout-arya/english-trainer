import type { ReactNode } from "react";
import type { Phase } from "./use-spoken-turns";

/** Who is speaking, what they are doing now, and their words in a bubble. */
export const Speaker = ({ initial, name, status, phase, children }: { initial: string; name: ReactNode; status: string; phase: Phase; children: ReactNode }) => (
  <div className="mt-7 grid gap-5 sm:grid-cols-[auto_1fr] sm:items-end sm:gap-6">
    <div className="flex items-center gap-4 sm:flex-col sm:gap-4.5">
      <span
        aria-hidden
        data-phase={phase}
        className="talk-face grid size-18 shrink-0 place-items-center rounded-full bg-ink font-display text-3xl font-extrabold text-white sm:size-20"
      >
        {initial}
      </span>
      <div className="pl-1 sm:w-44 sm:pl-0 sm:text-center">
        <p className="text-lg leading-snug">{name}</p>
        <p role="status" className="leading-snug">{status}</p>
      </div>
    </div>
    <div className="min-w-0 rounded-[0.25rem_1.625rem_1.625rem_1.625rem] bg-white px-6 py-5 sm:rounded-[1.625rem_1.625rem_1.625rem_0.25rem] sm:px-8 sm:py-7">{children}</div>
  </div>
);
