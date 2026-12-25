import type { Metadata } from "next";
import { Suspense } from "react";
import { SoundTest } from "@/components/sound-test/sound-test";
import { requireUser } from "@/lib/accounts/user";
import { azureConnected } from "@/lib/speech/azure";

export const metadata: Metadata = {
  title: "S and SH sound test",
  description: "Checks whether speech scoring can tell your S from your SH.",
};

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-24 pt-10 sm:px-8">
      <h1 className="font-display text-2xl font-semibold">S and SH sound test</h1>
      <p className="mb-12 mt-1 max-w-[65ch] text-soft">
        Read 30 short words. This checks whether the scoring can hear the
        difference in your voice. Use a quiet room, and headphones if you have
        them.
      </p>
      <Suspense fallback={<p className="text-lg">Opening the test.</p>}>
        <Test />
      </Suspense>
    </main>
  );
}

async function Test() {
  await requireUser();
  return <SoundTest azureConnected={azureConnected()} />;
}
