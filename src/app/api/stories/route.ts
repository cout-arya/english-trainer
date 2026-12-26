import { shapeStory } from "@/lib/ai/shape-story";
import { answerRoute } from "@/lib/interview/answer-route";
import { findTheme } from "@/lib/interview/themes";
import { transcribe } from "@/lib/speech/deepgram";
import { NothingHeard } from "@/lib/speech/nothing-heard";

const MIN_WORDS = 15;

/** Turns a story told aloud (audio body) into its parts. Nothing is saved here. */
export const POST = (request: Request) =>
  answerRoute(request, async (_, speech) => {
    const theme = findTheme(new URL(request.url).searchParams.get("theme") ?? "");
    if (!theme) return null;
    const { transcript, words } = await transcribe(speech);
    if (words.length < MIN_WORDS) {
      throw new NothingHeard("That was too short to make a story. Say what happened, what you did and how it ended.");
    }
    return shapeStory(theme.question, transcript);
  });
