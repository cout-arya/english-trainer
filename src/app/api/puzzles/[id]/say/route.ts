import { answerRoute } from "@/lib/interview/answer-route";
import { sayAnswer } from "@/lib/puzzles/store";
import { learnerToday } from "@/lib/today";

/** Checks one sentence said aloud (audio body). */
export const POST = (request: Request, { params }: { params: Promise<{ id: string }> }) =>
  answerRoute(request, async (userId, speech) => sayAnswer(userId, (await params).id, await learnerToday(), speech));
