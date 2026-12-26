import { allow, fail, failFrom } from "@/lib/speech/api";
import { NothingHeard } from "@/lib/speech/nothing-heard";
import { recordingType } from "@/lib/speech/wav";
import { answerInTalk } from "@/lib/talk/store";

/** 120 seconds is about 0.5 MB. Some browsers ignore the size asked for. */
const MAX_BYTES = 2_000_000;

/** Takes one spoken answer (audio body). Returns it as text, with the reply and its voice. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const allowed = await allow(request);
  if (allowed.refused) return allowed.refused;
  if (!allowed.user) return fail(403, "needs_account", "Talking needs an account.");

  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) {
    return fail(413, "too_long", "The recording is too long.");
  }
  const speech = await request.arrayBuffer();
  if (speech.byteLength > MAX_BYTES) return fail(413, "too_long", "The recording is too long.");
  if (!recordingType(speech)) return fail(400, "bad_audio", "The recording is not in the expected format.");

  try {
    const result = await answerInTalk(allowed.user.id, (await params).id, speech);
    return result
      ? Response.json(result)
      : fail(404, "not_open", "This talk has ended. Start a new one to keep talking.");
  } catch (error) {
    if (error instanceof NothingHeard) return fail(422, "nothing_heard", error.message);
    return failFrom(error);
  }
}
