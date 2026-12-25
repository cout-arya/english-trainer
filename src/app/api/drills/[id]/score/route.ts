import { findDrill } from "@/lib/drills";
import { learnerDay, saveResult } from "@/lib/progress";
import { allow, fail, failFrom } from "@/lib/speech/api";
import { assess } from "@/lib/speech/azure";
import { classify, readDrillScores, readSoundScore } from "@/lib/speech/classify";
import { isAppWav } from "@/lib/speech/wav";
import { findWord } from "@/lib/words";

/** About 9 seconds of audio. The longest drill allows 8. */
const MAX_BYTES = 300_000;

/**
 * Scores one recording (WAV body) against the word or drill in the URL.
 * A word returns one `score`. A drill returns `scores`, one list per word. For a
 * signed-in learner it also saves the result and returns their `progress`, which
 * is `null` if saving failed.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const allowed = await allow(request);
  if (allowed.refused) return allowed.refused;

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
    const scores = readDrillScores(await assess(wav, drill!.text), drill!);
    if (!allowed.user) return Response.json({ scores });

    const sounds = scores.flat().map((score) => classify(score));
    const day = learnerDay(new URL(request.url).searchParams.get("day"));
    const progress = await saveResult(allowed.user.id, id, sounds, day).catch((error) => {
      console.error("Saving a result failed:", error);
      return null;
    });
    return Response.json({ scores, progress });
  } catch (error) {
    return failFrom(error);
  }
}
