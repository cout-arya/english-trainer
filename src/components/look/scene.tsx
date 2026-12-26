import type { ReactNode } from "react";

/** The motto as a drawing: a friend and an interviewer at the same table. */
const Table = () => (
  <svg viewBox="0 0 760 330" aria-hidden className="block h-auto w-full overflow-visible">
    <g fill="#b83a1d">
      <rect x="72" y="150" width="26" height="180" rx="12" />
      <rect x="72" y="248" width="120" height="22" rx="11" />
      <rect x="166" y="262" width="16" height="68" rx="8" />
    </g>
    <path fill="#2a1a22" d="M140 62c-34 8-52 48-44 108 2 16 14 24 30 22 14-30 26-62 28-96Z" />
    <path fill="#ffe3c9" d="M104 262c-6-70 8-118 62-122 42-3 62 24 64 60l2 62Z" />
    <path fill="#ffd0a8" d="M212 190c18 22 40 30 74 28l2 22c-46 6-78-4-98-26Z" />
    <circle cx="170" cy="96" r="42" fill="#8a4b2d" />
    <path fill="#2a1a22" d="M126 92c-4-42 28-60 56-54 26 5 36 26 30 44-22 2-40-6-50-18-6 14-18 22-36 28Z" />
    <path d="M184 108c6 5 14 5 20 0" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    <g fill="#12307f">
      <rect x="662" y="150" width="26" height="180" rx="12" />
      <rect x="568" y="248" width="120" height="22" rx="11" />
      <rect x="578" y="262" width="16" height="68" rx="8" />
    </g>
    <path fill="#dbe5ff" d="M656 262c6-70-8-118-62-122-42-3-62 24-64 60l-2 62Z" />
    <path fill="#fff" d="m594 142-16 34 16 40 16-40Z" />
    <path fill="#d3451f" d="m594 158-8 14 8 34 8-34Z" />
    <path fill="#b9ccff" d="M548 190c-18 22-40 30-74 28l-2 22c46 6 78-4 98-26Z" />
    <circle cx="590" cy="96" r="42" fill="#c98a63" />
    <path fill="#1b1f3b" d="M634 100c8-46-18-68-48-64-28 3-40 22-38 40 26 4 48-2 60-16 4 18 12 30 26 40Z" />
    <path d="M556 108c6 5 14 5 20 0" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    <g fill="#1b1f3b">
      <rect x="232" y="236" width="296" height="20" rx="10" />
      <rect x="262" y="250" width="18" height="80" />
      <rect x="480" y="250" width="18" height="80" />
    </g>
    <path fill="#fff" d="M314 200h34l-5 36h-24Z" />
    <path fill="#c9702f" d="M317 212h28l-3 24h-22Z" />
    <path d="M324 190c-4-8 6-10 2-18M338 190c-4-8 6-10 2-18" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    <path fill="#fff" d="m400 228 66-6 6 14h-72Z" />
    <path d="m412 230 44-4" stroke="#9fb4ee" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

const BUBBLE = "bg-white px-4 py-3 font-display text-[clamp(1.125rem,2.3vw,1.75rem)] font-bold leading-tight sm:px-5";

/** The punchline above the table, with a way to begin on each side below it. */
export const Scene = ({ friend, interview }: { friend: ReactNode; interview: ReactNode }) => (
  <>
    <section className="bg-[linear-gradient(90deg,var(--color-friend)_50%,var(--color-interview)_50%)]">
      <div className="wrap pt-9 sm:pt-11">
        <h1 className="text-center font-display text-[clamp(2.375rem,5.4vw,4.375rem)] font-extrabold leading-[1.02]">
          Talk in interviews like you talk to friends
        </h1>
        <div className="mt-7 grid grid-cols-2 items-end gap-x-4 sm:mt-8">
          <p className={`${BUBBLE} justify-self-start rounded-[1.375rem_1.375rem_1.375rem_0.25rem]`}><span className="sr-only">A friend says: </span>So, what&rsquo;s new?</p>
          <p className={`${BUBBLE} justify-self-end rounded-[1.375rem_1.375rem_0.25rem_1.375rem]`}><span className="sr-only">An interviewer says: </span>So, tell me about yourself.</p>
        </div>
        <div className="mx-auto mt-2 max-w-[47.5rem]"><Table /></div>
      </div>
    </section>
    <div className="bg-ink">
      <div className="wrap grid gap-3.5 py-6 sm:grid-cols-2">{friend}{interview}</div>
    </div>
  </>
);

/** Looks of the two buttons below the table. */
export const FRIEND_BUTTON = "btn flex w-full items-center justify-center bg-friend text-ink! focus-visible:outline-white disabled:opacity-60";
export const INTERVIEW_BUTTON = "btn flex w-full items-center justify-center bg-live text-ink! focus-visible:outline-white disabled:opacity-60";
