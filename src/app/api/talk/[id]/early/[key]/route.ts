import { allow } from "@/lib/speech/api";
import { readSpeech } from "@/lib/talk/read-speech";
import { prepareEarly } from "@/lib/talk/store";

/**
 * Starts on a reply while the learner is pausing. Nothing is saved. The answer
 * itself is sent afterwards, and uses this work if nothing more was said.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; key: string }> },
) {
  const allowed = await allow(request);
  if (allowed.refused) return allowed.refused;
  const speech = await readSpeech(request);
  if (speech.refused) return speech.refused;
  const { id, key } = await params;
  if (allowed.user) await prepareEarly(allowed.user.id, id, key, speech.audio, request.signal);
  return new Response(null, { status: 204 });
}
