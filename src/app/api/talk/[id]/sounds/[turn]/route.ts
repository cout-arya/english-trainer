import { allow, fail, failFrom } from "@/lib/speech/api";
import { isAppWav } from "@/lib/speech/wav";
import { checkSounds } from "@/lib/talk/store";

/** 120 seconds of audio is 3.84 MB. Vercel accepts up to 4.5 MB. */
const MAX_BYTES = 4_000_000;

/** Checks the pronunciation of one answer (WAV body) for the report. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; turn: string }> },
) {
  const allowed = await allow(request);
  if (allowed.refused) return allowed.refused;
  if (!allowed.user) return fail(403, "needs_account", "Talking needs an account.");
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) {
    return fail(413, "too_long", "The recording is too long.");
  }
  const wav = await request.arrayBuffer();
  if (wav.byteLength > MAX_BYTES) return fail(413, "too_long", "The recording is too long.");
  if (!isAppWav(wav)) return fail(400, "bad_audio", "The recording is not in the expected format.");
  const { id, turn } = await params;
  try {
    return (await checkSounds(allowed.user.id, id, turn, wav))
      ? Response.json({ done: true })
      : fail(404, "not_found", "This answer was not found.");
  } catch (error) {
    return failFrom(error);
  }
}
