import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Band, PageHead } from "@/components/look/band";

export const metadata: Metadata = {
  title: "Privacy and terms",
  description: "What the app stores, where recordings go and how to delete everything.",
};

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="mt-10">
    <h2 className="font-display text-2xl font-bold">{title}</h2>
    <div className="mt-3 grid gap-3 text-lg">{children}</div>
  </section>
);

export default function Privacy() {
  return (
    <main>
      <PageHead title="Privacy and terms" tone="tint">
        The app keeps your words and scores, not your voice. Last changed on 27 December 2026.
      </PageHead>
      <Band className="pb-14 pt-2">
        <div className="max-w-[65ch]">
          <Section title="Your voice">
            <p>
              When you record, the audio goes through the app&rsquo;s server to
              Deepgram, which writes down what you said, or to Microsoft Azure, which
              checks your pronunciation. The app does not save it on the server, and
              asks Deepgram not to use it for training.
            </p>
            <p>
              Your recordings from talks, interviews and tests stay in the browser you used, so
              you can hear yourself in a report. Clearing browser data deletes them.
            </p>
          </Section>
          <Section title="Your talks and interviews">
            <p>
              Your speaking partner and your interviewers are AI, not people. What
              you say is sent as text to Google Gemini, which writes the replies,
              your report and your mentor&rsquo;s lesson. In an interview, your
              resume text, target job and stories are sent too. Do not share passwords, bank details or other people&rsquo;s private
              matters.
            </p>
            <p>
              Your mistakes are also sent to Gemini to write new puzzles about them.
            </p>
            <p>
              Your partner can remember light facts, such as a plan or a hobby. The
              Talk page shows them, and you can make your partner forget them there.
            </p>
          </Section>
          <Section title="What your account holds">
            <ul className="grid list-disc gap-2 pl-6">
              <li>Your name, email address and picture link from Google</li>
              <li>When you signed in, with the IP address and browser used</li>
              <li>Your practice days, scores and review dates</li>
              <li>Your goal, resume text, job description and questions</li>
              <li>Transcripts of your talks, interviews and answers, with counts of pauses and fillers</li>
              <li>The stories you save</li>
              <li>Your reports, with your mistakes and lessons, and what your partner remembers</li>
              <li>Your puzzles and answers. Your streak, points and badges are counted from these and your talks</li>
            </ul>
            <p>
              The app uses Google only to check who you are. It cannot read your
              email or files, and it does not keep Google&rsquo;s access keys.
            </p>
            <p>
              Cookies in your browser keep you signed in and hold your time zone, so
              that a day ends at your midnight.
            </p>
          </Section>
          <Section title="Your resume and answers">
            <p>
              The app looks for your name, email, phone number, links and address, and
              removes them before saving your resume. It can miss some, so check the
              saved text. That text goes to Google Gemini to write your questions, and
              your test answers go there to check that they cover the question.
            </p>
            <p>
              On its free plan, Google may use everything Gemini receives to improve
              its products.
            </p>
          </Section>
          <Section title="Who handles the data">
            <p>
              Google handles sign-in and Gemini, Microsoft Azure creates the voices and
              checks pronunciation, Deepgram writes transcripts, Neon stores the database,
              and Vercel runs the online version. Your data is not sold or used for advertising.
            </p>
          </Section>
          <Section title="Delete everything">
            <p>
              Open Settings and choose Delete my account. This removes your account
              and everything in it from the database, and your recordings from that browser.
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
      </Band>
    </main>
  );
}
