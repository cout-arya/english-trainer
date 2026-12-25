import { findStep } from "@/lib/baseline";
import { saveStep } from "@/lib/baseline-store";
import { learnerDay } from "@/lib/progress";
import { allow, fail, failFrom } from "@/lib/speech/api";
import { NothingHeard } from "@/lib/speech/nothing-heard";
import { recordingType } from "@/lib/speech/wav";

/** 120 seconds is about 0.5 MB. Some browsers ignore the size asked for. */
const MAX_BYTES = 4_000_000;

/** Scores one step of the starting test (audio body) and saves the result. */
export async function POST(request: Request, { params }: { params: Promise<{ step: string }> }) {
  const allowed = await allow(request);
  if (allowed.refused) return allowed.refused;
  if (!allowed.user) return fail(403, "needs_account", "The baseline test needs an account.");

  const { step } = await params;
  if (!findStep(step)) return fail(404, "unknown_step", "This step is not in the test.");
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) {
    return fail(413, "too_long", "The recording is too long.");
  }
  const speech = await request.arrayBuffer();
  if (speech.byteLength > MAX_BYTES) return fail(413, "too_long", "The recording is too long.");
  if (!recordingType(speech)) return fail(400, "bad_audio", "The recording is not in the expected format.");

  try {
    const day = learnerDay(new URL(request.url).searchParams.get("day"));
    return Response.json(await saveStep(allowed.user.id, step, speech, day));
  } catch (error) {
    if (error instanceof NothingHeard) return fail(422, "nothing_heard", error.message);
    return failFrom(error);
  }
}
