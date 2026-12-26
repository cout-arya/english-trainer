import { HearButton } from "../talk/hear-button";

/** A better answer made from the learner's own facts, with any gaps shown. */
export function Stronger({ text, src }: { text: string; src: string }) {
  if (!text) return null;
  return (
    <>
      <div className="mt-4 max-w-[65ch] rounded-md bg-white px-5 py-4 text-lg">
        <p className="font-bold">A stronger answer</p>
        <p className="mt-1">{text}</p>
        {text.includes("…") && (
          <p className="mt-3 text-base"><strong>Where you see &ldquo;…&rdquo;</strong>, add your own true fact.</p>
        )}
      </div>
      <p className="mt-2"><HearButton src={src}>Hear the stronger answer</HearButton></p>
    </>
  );
}
