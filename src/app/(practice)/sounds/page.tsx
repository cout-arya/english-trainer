import type { Metadata } from "next";
import { Suspense } from "react";
import { SoundTrainer } from "@/components/sound-trainer/sound-trainer";
import { requireUser } from "@/lib/accounts/user";
import { readProgress } from "@/lib/progress";
import { azureConnected } from "@/lib/speech/azure";

export const metadata: Metadata = {
  title: "Sound trainer",
  description: "Practise a clear S and SH in phrases for job interviews.",
};

export default function Page() {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 pb-24 pt-10 sm:px-8">
      <h1 className="mb-8 font-display text-2xl font-semibold">Sound trainer</h1>
      <Suspense fallback={<p className="text-lg">Opening the trainer.</p>}>
        <Trainer />
      </Suspense>
    </main>
  );
}

async function Trainer() {
  const user = await requireUser();
  return (
    <SoundTrainer
      azureConnected={azureConnected()}
      saved={user && (await readProgress(user.id))}
    />
  );
}
