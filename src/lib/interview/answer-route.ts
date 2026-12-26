import "server-only";
import { allow, fail, failFrom } from "@/lib/speech/api";
import { NothingHeard } from "@/lib/speech/nothing-heard";
import { readSpeech } from "@/lib/talk/read-speech";

/** The shared part of every route that takes one recorded answer. */
export async function answerRoute(
  request: Request,
  take: (userId: string, speech: ArrayBuffer) => Promise<object | null>,
): Promise<Response> {
  const allowed = await allow(request);
  if (allowed.refused) return allowed.refused;
  if (!allowed.user) return fail(403, "needs_account", "Interview practice needs an account.");
  const speech = await readSpeech(request);
  if (speech.refused) return speech.refused;
  try {
    const result = await take(allowed.user.id, speech.audio);
    return result ? Response.json(result) : fail(404, "not_open", "This is not open any more. Reload the page.");
  } catch (error) {
    if (error instanceof NothingHeard) return fail(422, "nothing_heard", error.message);
    return failFrom(error);
  }
}
