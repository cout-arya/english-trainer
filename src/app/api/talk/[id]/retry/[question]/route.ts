import { answerRoute } from "@/lib/interview/answer-route";
import { retryQuestion } from "@/lib/interview/store";
import { learnerToday } from "@/lib/today";

/** Takes a new try at one interview question (audio body). */
export const POST = (request: Request, { params }: { params: Promise<{ id: string; question: string }> }) =>
  answerRoute(request, async (userId, speech) => {
    const { id, question } = await params;
    return /^\d$/.test(question) ? retryQuestion(userId, id, Number(question), speech, await learnerToday()) : null;
  });
