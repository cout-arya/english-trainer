import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireUser } from "@/lib/accounts/user";
import { readProfile } from "@/lib/profile";

/** Sends each person to the right first page. */
export default function Start() {
  return (
    <Suspense fallback={<p className="p-8 text-lg">Opening your practice.</p>}>
      <Next />
    </Suspense>
  );
}

async function Next(): Promise<never> {
  const user = await requireUser();
  redirect(user && !(await readProfile(user.id)) ? "/welcome" : "/sounds");
}
