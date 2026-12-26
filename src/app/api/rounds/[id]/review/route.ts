import { allow, fail, failFrom } from "@/lib/speech/api";
import { reviewRounds } from "@/lib/interview/store";

/** Gives feedback on three finished rounds. Safe to ask for again. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const allowed = await allow(request);
  if (allowed.refused) return allowed.refused;
  if (!allowed.user) return fail(403, "needs_account", "Interview practice needs an account.");
  try {
    return (await reviewRounds(allowed.user.id, (await params).id))
      ? Response.json({ done: true })
      : fail(404, "not_ready", "Finish all three rounds first.");
  } catch (error) {
    return failFrom(error);
  }
}
