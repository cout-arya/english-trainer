import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/accounts/user";

/** Opens the plan for today. Only the sound extra works without an account. */
export default function Start() {
  return (
    <Suspense fallback={<p className="p-8 text-lg">Opening your practice.</p>}>
      <Next />
    </Suspense>
  );
}

async function Next(): Promise<never> {
  const user = await requireUser();
  redirect(user ? "/today" : "/sounds");
}
