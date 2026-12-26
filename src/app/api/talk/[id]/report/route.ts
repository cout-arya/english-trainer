import { allow, fail, failFrom } from "@/lib/speech/api";
import { makeReport } from "@/lib/talk/store";

/** Finds every mistake in a finished talk. Safe to ask for again. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const allowed = await allow(request);
  if (allowed.refused) return allowed.refused;
  if (!allowed.user) return fail(403, "needs_account", "Reports need an account.");
  try {
    return (await makeReport(allowed.user.id, (await params).id))
      ? Response.json({ done: true })
      : fail(404, "not_ready", "There is nothing to report on yet.");
  } catch (error) {
    return failFrom(error);
  }
}
