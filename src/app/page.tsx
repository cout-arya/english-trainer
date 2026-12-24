import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { SoundTrainer } from "@/components/sound-trainer/sound-trainer";
import { azureConnected } from "@/lib/speech/azure";

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-5xl px-5 pb-24 pt-8 sm:px-8">
      <header className="mb-12 flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
        <h1 className="font-display text-2xl font-semibold">Sound trainer</h1>
        <Link href="/sound-test" className="underline underline-offset-4">
          Sound test
        </Link>
      </header>
      <Suspense fallback={<p className="text-lg">Opening the trainer.</p>}>
        <Trainer />
      </Suspense>
    </main>
  );
}

/** Reads the Azure setting when the page is opened, not when it is built. */
async function Trainer() {
  await connection();
  return <SoundTrainer azureConnected={azureConnected()} />;
}
