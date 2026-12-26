import { answerRoute } from "@/lib/interview/answer-route";
import { saveRound } from "@/lib/interview/store";

/** Takes one timed round (audio body). */
export const POST = (request: Request, { params }: { params: Promise<{ id: string; step: string }> }) =>
  answerRoute(request, async (userId, speech) => {
    const { id, step } = await params;
    return saveRound(userId, id, step, speech);
  });
