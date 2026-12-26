import { beginBaseline } from "@/app/profile-actions";
import { SubmitButton } from "../account/submit-button";

export function BaselineIntro({ missing }: { missing: string[] }) {
  return (
    <section>
      <h2 className="max-w-[18ch] font-display text-4xl font-extrabold">Find your starting point</h2>
      <p className="mt-5 max-w-[60ch] text-lg">
        This takes about 7 minutes. Later results are compared with it, so speak
        the way you normally do. Nobody is judging this one.
      </p>
      <ol className="mt-7 grid max-w-[60ch] list-decimal gap-3 pl-6 text-lg">
        <li>Talk about your normal day.</li>
        <li>Read one short passage aloud.</li>
        <li>Answer 2 interview questions. You get 20 seconds to think before each one.</li>
      </ol>
      <p className="mt-7 max-w-[60ch] text-soft">
        Use a quiet room. You can stop and continue later, because every step is
        saved when it is done.
      </p>
      {missing.length > 0 && (
        <p className="mt-7 max-w-[65ch] border-l-4 border-ink pl-4">
          <strong>Not connected yet: {new Intl.ListFormat("en").format(missing)}.</strong>{" "}
          Add the missing keys to <code>.env.local</code>, then restart the app.
        </p>
      )}
      <form action={beginBaseline} className="mt-9">
        {missing.length === 0 && (
          <SubmitButton className="btn bg-ink" waiting="Opening the test">Start the test</SubmitButton>
        )}
      </form>
    </section>
  );
}
