import { findDrill } from "@/lib/drills";
import { allow, fail, failFrom } from "@/lib/speech/api";
import { speak } from "@/lib/speech/voice";

/** Returns a model voice saying the drill in the URL. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { refused } = await allow(request);
  if (refused) return refused;

  const drill = findDrill((await params).id);
  if (!drill) return fail(404, "unknown_drill", "This phrase is not in the app.");

  try {
    return new Response(await speak(drill.text, { rate: "-15%" }), {
      headers: {
        "content-type": "audio/mpeg",
        // Saves the free allowance: the browser asks once a month per phrase.
        "cache-control": "private, max-age=2592000",
      },
    });
  } catch (error) {
    return failFrom(error);
  }
}
