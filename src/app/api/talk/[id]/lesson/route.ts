import { after } from "next/server";
import { makePuzzles } from "@/lib/puzzles/store";
import { allow, fail, failFrom } from "@/lib/speech/api";
import { makeLesson } from "@/lib/talk/store";

/** Writes the mentor's lesson about a finished report. Safe to ask for again. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const allowed = await allow(request);
  if (allowed.refused) return allowed.refused;
  if (!allowed.user) return fail(403, "needs_account", "Reports need an account.");
  const { id: userId } = allowed.user;
  try {
    if (!(await makeLesson(userId, (await params).id))) return fail(404, "not_ready", "There is nothing to report on yet.");
    // The report is complete now, so its mistakes can become puzzles.
    after(() => makePuzzles(userId));
    return Response.json({ done: true });
  } catch (error) {
    return failFrom(error);
  }
}
