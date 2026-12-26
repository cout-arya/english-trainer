import { allow, fail, failFrom } from "@/lib/speech/api";
import { NothingHeard } from "@/lib/speech/nothing-heard";
import { readSpeech } from "@/lib/talk/read-speech";
import { answerInTalk } from "@/lib/talk/store";

/**
 * Takes one spoken answer (audio body) and returns it as text with the reply.
 * `early` names work that was already started on the same answer.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const allowed = await allow(request);
  if (allowed.refused) return allowed.refused;
  if (!allowed.user) return fail(403, "needs_account", "Talking needs an account.");
  const speech = await readSpeech(request);
  if (speech.refused) return speech.refused;

  try {
    const key = new URL(request.url).searchParams.get("early");
    const result = await answerInTalk(allowed.user.id, (await params).id, speech.audio, key);
    return result
      ? Response.json(result)
      : fail(404, "not_open", "This talk has ended. Start a new one to keep talking.");
  } catch (error) {
    if (error instanceof NothingHeard) return fail(422, "nothing_heard", error.message);
    return failFrom(error);
  }
}
