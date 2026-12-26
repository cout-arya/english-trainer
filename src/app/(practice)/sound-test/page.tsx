import type { Metadata } from "next";
import { Suspense } from "react";
import { Band, PageHead } from "@/components/look/band";
import { SoundTest } from "@/components/sound-test/sound-test";
import { requireUser } from "@/lib/accounts/user";
import { azureConnected } from "@/lib/speech/azure";

export const metadata: Metadata = {
  title: "S and SH sound test",
  description: "Checks whether speech scoring can tell your S from your SH.",
};

export default function Page() {
  return (
    <main>
      <PageHead title="S and SH sound test" tone="tint">
        Read 30 short words. This checks whether the scoring can hear the
        difference in your voice. Use a quiet room, and headphones if you have
        them.
      </PageHead>
      <Band>
        <Suspense fallback={<p className="text-lg">Opening the test.</p>}>
          <Test />
        </Suspense>
      </Band>
    </main>
  );
}

async function Test() {
  await requireUser();
  return <SoundTest azureConnected={azureConnected()} />;
}
