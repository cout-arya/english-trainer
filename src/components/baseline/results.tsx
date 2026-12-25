import { beginBaseline } from "@/app/profile-actions";
import { ANSWER_S, readMeasures, type BaselineAttempt, type BaselineResult } from "@/lib/baseline";
import { perMinute } from "@/lib/speech/metrics";
import { SubmitButton } from "../account/submit-button";

const showDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

export function BaselineResults({ results }: { results: BaselineResult[] }) {
  const first = results[0];
  const latest = results.length > 1 ? results.at(-1)! : null;
  const start = readMeasures(first);
  const now = latest && readMeasures(latest);
  const shown = latest ?? first;
  const answers = shown.attempts.filter((a) => a.covered !== null);

  return (
    <section>
      <h2 className="font-display text-5xl font-semibold">Your starting point</h2>
      <p className="mt-4 max-w-[60ch] text-lg">
        Measured on {showDate(first.finishedAt)}. The targets are for 8 weeks of regular practice.
      </p>
      <div className="mt-7 overflow-x-auto">
        <table className="w-full max-w-4xl text-left" data-testid="measures">
          <thead>
            <tr className="border-b-2 border-ink">
              <th className="py-3 pr-5">Measure</th>
              <th className="py-3 pr-5">Start</th>
              {latest && <th className="py-3 pr-5">Latest</th>}
              <th className="py-3">8-week target</th>
            </tr>
          </thead>
          <tbody>
            {start.map((measure, i) => (
              <tr key={measure.id} className="border-b border-line align-top text-lg">
                <th scope="row" className="py-4 pr-5 font-normal">{measure.name}</th>
                <td className="py-4 pr-5 font-bold">{measure.value}</td>
                {now && <td className="py-4 pr-5 font-bold">{now[i].value}</td>}
                <td className="py-4 text-soft">{measure.target}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pace result={shown} />

      <h3 className="mt-12 font-display text-3xl font-semibold">{latest ? "Your latest answers" : "Your answers"}</h3>
      <div className="mt-5 grid max-w-3xl gap-9">
        {answers.map((answer) => <Answer key={answer.step} answer={answer} />)}
      </div>

      <form action={beginBaseline} className="mt-12">
        <p className="max-w-[60ch] text-lg">
          Take the test again after a few weeks of practice. Your first result always stays here.
        </p>
        <SubmitButton className="btn-quiet mt-4" waiting="Opening the test">Take the test again</SubmitButton>
      </form>
    </section>
  );
}

/** Compares reading with speaking, which shows where slow answers come from. */
function Pace({ result }: { result: BaselineResult }) {
  const pace = (attempts: BaselineAttempt[]) => {
    const sum = (key: "words" | "speechMs") => attempts.reduce((total, a) => total + a[key], 0);
    return Math.round(perMinute(sum("words"), sum("speechMs")));
  };
  const reading = pace(result.attempts.filter((a) => a.covered === null));
  const speaking = pace(result.attempts.filter((a) => a.covered !== null));
  if (!reading || !speaking) return null;
  return (
    <p className="mt-7 max-w-[65ch] text-lg">
      You read at {reading} words a minute and answered at {speaking}.{" "}
      {speaking < reading * 0.8
        ? "You can say English faster than you can plan it, so practice in finding words will help most."
        : "The two are close, so finding words is not slowing you down much."}
    </p>
  );
}

function Answer({ answer }: { answer: BaselineAttempt }) {
  const seconds = Math.round(answer.speechMs / 1000);
  const length =
    seconds < ANSWER_S.min ? "shorter than the 60-second goal"
      : seconds > ANSWER_S.max ? "longer than the 90-second goal"
        : "a good length";
  return (
    <article>
      <h4 className="text-xl font-bold">{answer.prompt}</h4>
      <p className="mt-2">
        {seconds} seconds, {length}. {answer.covered ? "It answered the question." : "It did not fully answer the question."}{" "}
        {answer.longPauses} long {answer.longPauses === 1 ? "pause" : "pauses"}, {answer.fillers}{" "}
        {answer.fillers === 1 ? "filler" : "fillers"}, {answer.repeats} repeated {answer.repeats === 1 ? "word" : "words"}.
      </p>
      <blockquote className="mt-3 border-l-4 border-line pl-4 text-lg text-soft">{answer.transcript}</blockquote>
    </article>
  );
}
