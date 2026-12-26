import { z } from "zod";
import { answerPuzzle } from "@/lib/puzzles/store";
import { allow, fail } from "@/lib/speech/api";
import { learnerToday } from "@/lib/today";

const sent = z.object({ answer: z.string().max(400) });

/** Saves an answer to one puzzle. Safe to send twice. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const allowed = await allow(request);
  if (allowed.refused) return allowed.refused;
  if (!allowed.user) return fail(403, "needs_account", "Puzzles need an account.");
  const body = sent.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail(400, "bad_answer", "The answer is not in the expected format.");
  const result = await answerPuzzle(allowed.user.id, (await params).id, await learnerToday(), body.data.answer);
  return result ? Response.json(result) : fail(404, "unknown_puzzle", "This puzzle is not open any more. Reload the page.");
}
