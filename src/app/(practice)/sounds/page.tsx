import type { Metadata } from "next";
import { Suspense } from "react";
import { Band } from "@/components/look/band";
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
    <main>
      <Band tone="tint" className="py-5"><h1 className="font-display text-3xl font-extrabold">Sound trainer</h1></Band>
      <Band className="py-9">
        <Suspense fallback={<p className="text-lg">Opening the trainer.</p>}>
          <Trainer />
        </Suspense>
      </Band>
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
