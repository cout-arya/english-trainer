import { DRILLS } from "@/lib/drills";
import { mixUpRate, type Day, type Progress } from "@/lib/review";

const percent = (rate: number) => `${Math.round(rate * 100)}%`;

/** Shown when today's drills are finished. */
export function Summary({
  progress,
  today,
  onMore,
}: {
  progress: Progress;
  today: Day;
  onMore: () => void;
}) {
  const totals = progress.days[today];
  const rate = totals ? mixUpRate(totals) : null;
  const firstDay = Object.keys(progress.days).sort()[0];
  const firstRate =
    firstDay && firstDay !== today ? mixUpRate(progress.days[firstDay]) : null;
  const returning = DRILLS.flatMap(({ id, text }) => {
    const dueOn = progress.drills[id]?.dueOn;
    return dueOn ? [{ id, text, dueOn }] : [];
  }).sort((a, b) => a.dueOn.localeCompare(b.dueOn));

  const showDay = (day: Day) => {
    const [y, m, d] = day.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  };

  return (
    <section aria-labelledby="done">
      <h2 id="done" tabIndex={-1} className="font-display text-5xl font-semibold">
        Today&rsquo;s drills are done
      </h2>
      {rate !== null && (
        <p className="mt-4 max-w-[60ch] text-lg" data-testid="mix-ups">
          You swapped {totals.swapped} of {totals.clear + totals.swapped} S and SH
          sounds, which is {percent(rate)}.
          {firstRate !== null && ` On your first day it was ${percent(firstRate)}.`}{" "}
          Only your first scored try at each phrase counts.
        </p>
      )}
      {returning.length > 0 ? (
        <>
          <h3 className="mt-10 font-display text-2xl font-semibold">Coming back for review</h3>
          <ul className="mt-3 max-w-2xl">
            {returning.map(({ id, text, dueOn }) => (
              <li key={id} className="flex justify-between gap-6 border-b border-line py-3">
                <span>{text}</span>
                <span className="shrink-0 text-soft">
                  {dueOn <= today ? "Due now" : showDay(dueOn)}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-4 text-lg">Nothing is waiting for review.</p>
      )}
      <button type="button" className="btn-quiet mt-10" onClick={onMore}>
        Practise more
      </button>
    </section>
  );
}
