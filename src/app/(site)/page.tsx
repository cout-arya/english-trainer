import Link from "next/link";

const S = ({ children }: { children: string }) => <span className="text-ess">{children}</span>;
const SH = ({ children }: { children: string }) => <span className="text-esh">{children}</span>;

const STEPS = [
  {
    title: "Say an interview phrase",
    text: "Hear it first if you like. Then record it once, in your normal voice and accent.",
  },
  {
    title: "See which sound slipped",
    text: "Every S and SH is checked by itself, so you know the exact word to fix and how to place your mouth.",
  },
  {
    title: "Meet it again tomorrow",
    text: "A missed phrase returns the next day, then after 3 and 7 days, until it stays clear.",
  },
];

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-24 sm:px-8">
      <section className="pb-20 pt-16 sm:pt-24">
        <h1 className="max-w-[12ch] font-display text-[clamp(3.25rem,10vw,7.5rem)] font-bold leading-[1.02] tracking-tight">
          <S>S</S>ay it <SH>sh</SH>arp in the interview
        </h1>
        <p className="mt-7 max-w-[52ch] text-xl">
          Daily speaking practice for job interviews. It trains a clear S and SH
          in the words you will really use, and keeps your Indian accent.
        </p>
        <Link href="/sounds" className="btn mt-9 inline-flex items-center bg-ink">
          Start practising
        </Link>
      </section>

      <section aria-labelledby="example" className="border-y-2 border-ink py-12">
        <h2 id="example" className="text-lg font-bold">
          An example result
        </h2>
        <p className="mt-4 font-display text-[clamp(2.25rem,7vw,5rem)] font-bold leading-[1.2] tracking-tight">
          a <S>s</S>y<S>s</S>tem{" "}
          <span className="inline-block">
            <span className="text-esh underline decoration-wavy decoration-[0.06em] underline-offset-[0.16em]">
              sh
            </span>
            utdown
          </span>
        </p>
        <p className="mt-6 max-w-[60ch] text-lg">
          In <strong>shutdown</strong>, your SH sounded like S. Lips rounded,
          tongue pulled slightly back.
        </p>
        <p className="mt-2 max-w-[60ch] text-soft">
          When the scoring is not sure, it says so. That never counts as a mistake.
        </p>
      </section>

      <section aria-labelledby="how" className="pt-16">
        <h2 id="how" className="font-display text-4xl font-semibold">
          Eight phrases a day
        </h2>
        <ol className="mt-8 grid gap-10 md:grid-cols-3">
          {STEPS.map((step) => (
            <li key={step.title}>
              <h3 className="font-display text-2xl font-semibold">{step.title}</h3>
              <p className="mt-2 text-lg text-soft">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
