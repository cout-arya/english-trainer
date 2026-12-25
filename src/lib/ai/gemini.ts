import "server-only";
import { z } from "zod";
import { ServiceError } from "@/lib/service-error";

export const geminiConnected = () => Boolean(process.env.GEMINI_API_KEY?.trim());

/** The second model is quicker, and is used when the first is slow or busy. */
const MODELS = [
  { model: "gemini-3.6-flash", timeout: 25_000 },
  { model: "gemini-3.5-flash-lite", timeout: 20_000 },
];

const reply = z.object({
  steps: z.array(
    z.object({
      type: z.string(),
      content: z.array(z.object({ text: z.string().optional() })).optional(),
    }),
  ),
});

/**
 * Asks for an answer in the shape of `schema`, and checks it before returning.
 * `input` can hold text written by anyone, so the rules go in `rules`.
 */
export async function askGemini<T extends z.ZodType>(request: {
  rules: string;
  input: string;
  schema: T;
}): Promise<z.infer<T>> {
  if (!geminiConnected()) {
    throw new ServiceError(
      "not_connected",
      "Gemini is not connected. Add GEMINI_API_KEY to .env.local, then restart the app.",
    );
  }
  let limited = false;
  for (const { model, timeout } of MODELS) {
    try {
      const response = await fetch(
        // The address changes only in tests, which use a stand-in.
        `${process.env.GEMINI_URL ?? "https://generativelanguage.googleapis.com"}/v1beta/interactions`,
        {
          method: "POST",
          headers: {
            "x-goog-api-key": process.env.GEMINI_API_KEY!.trim(),
            "content-type": "application/json",
          },
          body: JSON.stringify({
            model,
            store: false,
            generation_config: { thinking_level: "minimal" },
            system_instruction: request.rules,
            input: request.input,
            response_format: {
              type: "text",
              mime_type: "application/json",
              schema: z.toJSONSchema(request.schema),
            },
          }),
          signal: AbortSignal.timeout(timeout),
        },
      );
      if (response.status === 401 || response.status === 403) {
        throw new ServiceError("bad_key", "Gemini refused the key. Check GEMINI_API_KEY in .env.local.");
      }
      limited ||= response.status === 429;
      if (!response.ok) throw new Error(`Gemini answered ${response.status}`);
      const text = reply
        .parse(await response.json())
        .steps.filter((step) => step.type === "model_output")
        .flatMap((step) => step.content ?? [])
        .map((content) => content.text ?? "")
        .join("");
      return request.schema.parse(JSON.parse(text));
    } catch (error) {
      if (error instanceof ServiceError) throw error;
      // Only the kind of problem is logged, because the text may be personal.
      console.error(`${model} failed:`, error instanceof z.ZodError ? "wrong shape" : String(error));
    }
  }
  throw limited
    ? new ServiceError("limit", "The free Gemini limit was reached. Wait a minute and try again.")
    : new ServiceError("unavailable", "Gemini did not give a usable answer. Try again in a moment.");
}
