import { allow, fail, failFrom } from "@/lib/speech/api";
import { speak } from "@/lib/speech/voice";
import { spokenText, VOICE_RATE } from "@/lib/talk/store";

/** Says one of the partner's lines (`turn`) or a better sentence (`correction`). */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ kind: string; id: string }> },
) {
  const allowed = await allow(request);
  if (allowed.refused) return allowed.refused;
  const { kind, id } = await params;
  if (!allowed.user || !["turn", "correction"].includes(kind)) {
    return fail(404, "not_found", "There is nothing to play here.");
  }
  const spoken = await spokenText(allowed.user.id, kind, id);
  if (!spoken) return fail(404, "not_found", "There is nothing to play here.");
  try {
    return new Response(await speak(spoken.text, { voice: spoken.voice, rate: VOICE_RATE }), {
      headers: { "content-type": "audio/mpeg", "cache-control": "private, max-age=86400" },
    });
  } catch (error) {
    return failFrom(error);
  }
}
