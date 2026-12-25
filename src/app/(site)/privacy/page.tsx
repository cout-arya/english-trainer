import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Privacy and terms",
  description: "What the app stores, where recordings go and how to delete everything.",
};

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="mt-10">
    <h2 className="font-display text-2xl font-semibold">{title}</h2>
    <div className="mt-3 grid gap-3 text-lg">{children}</div>
  </section>
);

export default function Privacy() {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-24 pt-16 sm:px-8">
      <div className="max-w-[65ch]">
        <h1 className="font-display text-5xl font-semibold">Privacy and terms</h1>
        <p className="mt-5 text-lg">
          The app keeps your scores, not your voice. Last changed on 25 December 2026.
        </p>
        <Section title="Your voice">
          <p>
            When you record, the audio goes through the app&rsquo;s server to
            Microsoft Azure, which scores the sounds. The app does not save it on
            the server.
          </p>
          <p>
            Sound test recordings stay in your browser until you delete them.
            Sound trainer recordings are dropped when you move to the next phrase.
          </p>
        </Section>
        <Section title="What your account holds">
          <ul className="grid list-disc gap-2 pl-6">
            <li>Your name, email address and picture link from Google</li>
            <li>When you signed in, with the IP address and browser used</li>
            <li>Which phrases you practised, your scores and your review dates</li>
          </ul>
          <p>
            The app uses Google only to check who you are. It cannot read your
            email or files, and it does not keep Google&rsquo;s access keys.
          </p>
        </Section>
        <Section title="Who handles the data">
          <p>
            Google handles sign-in, Microsoft Azure scores speech and creates the
            model voice, Neon stores the database, and Vercel runs the online
            version. Your data is not sold or used for advertising.
          </p>
        </Section>
        <Section title="Delete everything">
          <p>
            Open Settings and choose Delete my account. This removes your account
            and progress from the database, and your recordings from that browser.
            It cannot be undone.
          </p>
        </Section>
        <Section title="Terms">
          <p>
            Scores are a guide for practice and can be wrong. They do not measure
            your ability or promise a job. Use the app for your own practice, and
            do not record other people without their permission.
          </p>
        </Section>
      </div>
    </main>
  );
}
