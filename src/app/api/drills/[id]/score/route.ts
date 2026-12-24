import { findDrill } from "@/lib/drills";
import { fail, failFrom, refuse } from "@/lib/speech/api";
import { assess } from "@/lib/speech/azure";
import { readDrillScores, readSoundScore } from "@/lib/speech/classify";
import { isAppWav } from "@/lib/speech/wav";
import { findWord } from "@/lib/words";

/** About 9 seconds of audio. The longest drill allows 8. */
const MAX_BYTES = 300_000;

/**
 * Scores one recording (WAV body) against the word or drill in the URL.
 * A word returns one `score`. A drill returns `scores`, one list per word.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const refused = refuse(request);
  if (refused) return refused;

  const { id } = await params;
  const word = findWord(id);
  const drill = findDrill(id);
  if (!word && !drill) {
    return fail(404, "unknown_word", "This word or phrase is not in the app.");
  }

  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) {
    return fail(413, "too_long", "The recording is too long.");
  }
  const wav = await request.arrayBuffer();
  if (wav.byteLength > MAX_BYTES) {
    return fail(413, "too_long", "The recording is too long.");
  }
  if (!isAppWav(wav)) {
    return fail(400, "bad_audio", "The recording is not in the expected format.");
  }

  try {
    if (word) {
      return Response.json({ score: readSoundScore(await assess(wav, word.text), word) });
    }
    return Response.json({ scores: readDrillScores(await assess(wav, drill!.text), drill!) });
  } catch (error) {
    return failFrom(error);
  }
}
