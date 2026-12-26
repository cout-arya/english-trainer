import Link from "next/link";

const EXAMPLE = [
  { who: "Anu", text: "Hi! It's nice to talk to you. How is your day going?" },
  { who: "You", text: "My day is good. I met my friends and we ate samosas near the college." },
  { who: "Anu", text: "Hot samosas with friends sound wonderful. What did you talk about?" },
];

const PARTS = [
  {
    title: "Talk about simple things",
    text: "Your day, food, films, family or weekend plans. If you know basic English, you can start today.",
  },
  {
    title: "Get help, not corrections",
    text: "Stuck? Ask for a way to begin your sentence. Your partner never stops you to fix a mistake.",
  },
  {
    title: "Learn from every talk",
    text: "Get a full report on your grammar, words, pronunciation and confidence. An AI mentor explains it aloud.",
  },
];

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-24 sm:px-8">
      <section className="pb-16 pt-16 sm:pt-24">
        <h1 className="max-w-[13ch] font-display text-[clamp(3rem,9vw,6.75rem)] font-bold leading-[1.02] tracking-tight">
          Speak English without the fear
        </h1>
        <p className="mt-7 max-w-[52ch] text-xl">
          Talk out loud with an AI partner about everyday life. Build your
          confidence first, then get ready for job interviews.
        </p>
        <Link href="/start" className="btn mt-9 inline-flex items-center bg-ink">
          Start talking
        </Link>
      </section>

      <section aria-labelledby="example" className="border-y-2 border-ink py-12">
        <h2 id="example" className="text-lg font-bold">How a talk sounds</h2>
        <ol className="mt-6 grid gap-6">
          {EXAMPLE.map((line) => (
            <li key={line.text} className={line.who === "You" ? "sm:pl-24" : ""}>
              <p className="text-soft">{line.who}</p>
              <p className="max-w-[36ch] font-display text-[clamp(1.375rem,3vw,2.125rem)] font-semibold leading-snug">{line.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-label="How it helps" className="grid gap-10 pt-16 md:grid-cols-3">
        {PARTS.map((part) => (
          <div key={part.title}>
            <h2 className="font-display text-2xl font-semibold">{part.title}</h2>
            <p className="mt-2 text-lg text-soft">{part.text}</p>
          </div>
        ))}
      </section>

      <section aria-labelledby="interviews" className="mt-20 max-w-[60ch]">
        <h2 id="interviews" className="font-display text-4xl font-semibold">Then prepare for interviews</h2>
        <p className="mt-4 text-lg">
          Answer an AI interviewer who asks about your own resume and follows up on
          what you say. Choose a friendly HR manager, a strict manager or a technical
          lead. Then see what to change first, and try the answer again.
        </p>
      </section>

      <section aria-labelledby="habit" className="mt-16 max-w-[60ch]">
        <h2 id="habit" className="font-display text-4xl font-semibold">Come back for a few minutes a day</h2>
        <p className="mt-4 text-lg">
          Finish three small quests, keep your streak, and solve puzzles made from
          your own mistakes. You earn points for speaking, not for being perfect.
        </p>
      </section>
    </main>
  );
}
