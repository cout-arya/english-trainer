import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { SoundTest } from "@/components/sound-test/sound-test";
import { azureConnected } from "@/lib/speech/azure";

export const metadata: Metadata = {
  title: "S and SH sound test",
  description: "Checks whether speech scoring can tell your S from your SH.",
};

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-24 pt-8 sm:px-8">
      <header className="mb-12">
        <Link href="/" className="underline underline-offset-4">
          Back to the sound trainer
        </Link>
        <h1 className="mt-4 font-display text-2xl font-semibold">S and SH sound test</h1>
        <p className="mt-1 max-w-[65ch] text-soft">
          Read 30 short words. This checks whether the scoring can hear the
          difference in your voice. Use a quiet room, and headphones if you
          have them.
        </p>
      </header>
      <Suspense fallback={<p className="text-lg">Opening the test.</p>}>
        <Test />
      </Suspense>
    </main>
  );
}

/** Reads the Azure setting when the page is opened, not when it is built. */
async function Test() {
  await connection();
  return <SoundTest azureConnected={azureConnected()} />;
}
