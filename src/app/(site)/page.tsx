import Link from "next/link";
import { Band } from "@/components/look/band";
import { FRIEND_BUTTON, INTERVIEW_BUTTON, Scene } from "@/components/look/scene";

const WHO = [
  {
    says: "“English itself makes me nervous.”",
    text: "Start with friendly talk about your day, food or films. Nobody corrects you while you speak.",
  },
  {
    says: "“I speak fine with friends, but I freeze in interviews.”",
    text: "Practise with a friendly, a strict and a technical interviewer until it feels normal.",
  },
  {
    says: "“I know my work, but I can’t explain it in English.”",
    text: "Answer spoken questions about your own resume and projects, then try any answer again.",
  },
];

const HOW = [
  { title: "Talk", text: "Speak aloud with an AI voice that listens, replies and helps when you are stuck." },
  { title: "See what to change", text: "A short report shows three things to change first. Every mistake is there when you want it." },
  { title: "Practise your own mistakes", text: "Your mistakes become small puzzles that come back until they are easy for you." },
];

export default function Home() {
  return (
    <main>
      <Scene
        friend={<Link href="/start" className={FRIEND_BUTTON}>Start talking</Link>}
        interview={<Link href="/interview" className={INTERVIEW_BUTTON}>Meet an interviewer</Link>}
      />

      <Band className="py-14 sm:py-20">
        <h2 className="max-w-[24ch] font-display text-[clamp(1.875rem,4vw,2.75rem)] font-extrabold leading-[1.1]">
          For students and professionals who know more than they can say
        </h2>
        <ul className="mt-9 grid gap-x-10 gap-y-9 md:grid-cols-3">
          {WHO.map((who) => (
            <li key={who.says}>
              <h3 className="font-display text-2xl font-bold leading-tight">{who.says}</h3>
              <p className="mt-2 text-lg text-soft">{who.text}</p>
            </li>
          ))}
        </ul>
      </Band>

      <Band tone="warm" className="py-14 sm:py-16">
        <h2 className="font-display text-[clamp(1.875rem,4vw,2.75rem)] font-extrabold leading-[1.1]">A few minutes a day is enough</h2>
        <ol className="mt-8 grid gap-x-10 gap-y-7 md:grid-cols-3">
          {HOW.map((step) => (
            <li key={step.title}>
              <h3 className="font-display text-2xl font-bold">{step.title}</h3>
              <p className="mt-1 text-lg">{step.text}</p>
            </li>
          ))}
        </ol>
      </Band>

      <Band className="py-14 sm:py-16">
        <h2 className="max-w-[26ch] font-display text-[clamp(1.875rem,4vw,2.75rem)] font-extrabold leading-[1.1]">Only true answers</h2>
        <p className="mt-3 max-w-[60ch] text-lg">
          The app can suggest a stronger answer, but it uses only what you have
          said, your resume and your own stories. Where a fact is missing, it
          leaves a gap for you to fill. You can say every word honestly.
        </p>
        <Link href="/start" className="btn mt-8 inline-flex items-center bg-ink">Practise your first answer</Link>
      </Band>
    </main>
  );
}
