const COLOURS = {
  friend: ["bg-friend-soft", "bg-esh"],
  interview: ["bg-interview-soft", "bg-ess"],
};

/** How far something is, as a filled line. The text beside it says the same. */
export const Bar = ({ done, target, label, tone = "interview" }: { done: number; target: number; label: string; tone?: keyof typeof COLOURS }) => (
  <div
    role="progressbar"
    aria-label={label}
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuenow={Math.min(100, Math.floor((done / target) * 100))}
    className={`h-3 w-full overflow-hidden rounded-full ${COLOURS[tone][0]}`}
  >
    <div className={`h-full rounded-full ${COLOURS[tone][1]}`} style={{ width: `${Math.min(100, (done / target) * 100)}%` }} />
  </div>
);
