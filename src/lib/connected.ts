import "server-only";
import { geminiConnected } from "@/lib/ai/gemini";
import { azureConnected } from "@/lib/speech/azure";
import { deepgramConnected } from "@/lib/speech/deepgram";

/** Services that speaking needs and that have no key yet. */
export const missingServices = (): string[] =>
  [!deepgramConnected() && "Deepgram", !geminiConnected() && "Gemini", !azureConnected() && "Azure Speech"].filter(
    (name): name is string => Boolean(name),
  );
