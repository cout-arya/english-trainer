import "server-only";
import { fail } from "@/lib/speech/api";
import { recordingType } from "@/lib/speech/wav";

/** 120 seconds is about 0.5 MB. Some browsers ignore the size asked for. */
const MAX_BYTES = 2_000_000;

/** The recording in a request, or a refusal. */
export async function readSpeech(
  request: Request,
): Promise<{ audio: ArrayBuffer; refused?: undefined } | { refused: Response }> {
  const tooLong = () => ({ refused: fail(413, "too_long", "The recording is too long.") });
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) return tooLong();
  const audio = await request.arrayBuffer();
  if (audio.byteLength > MAX_BYTES) return tooLong();
  if (!recordingType(audio)) {
    return { refused: fail(400, "bad_audio", "The recording is not in the expected format.") };
  }
  return { audio };
}
