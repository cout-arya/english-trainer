import "server-only";
import { z } from "zod";
import { ServiceError } from "@/lib/service-error";

export const geminiConnected = () => Boolean(process.env.GEMINI_API_KEY?.trim());

// The address changes only in tests, which use a stand-in.
const address = () => process.env.GEMINI_URL ?? "https://generativelanguage.googleapis.com";

/** Connects ahead of time, so that the next question does not wait for it. */
export const connectGemini = () => void fetch(address(), { method: "HEAD" }).catch(() => {});

/** `after` is how long to wait, in milliseconds, before also asking this model. */
type Attempt = { model: string; after: number };

/**
 * The free service sometimes stalls for many seconds, so later models are asked
 * while the earlier ones are still thinking. The first good answer is used.
 */
const CAREFUL: Attempt[] = [
  { model: "gemini-3.6-flash", after: 0 },
  { model: "gemini-3.5-flash-lite", after: 5000 },
  { model: "gemini-3.1-flash-lite", after: 12_000 },
];
/** For replies in a talk, where a long silence would feel wrong. */
const QUICK: Attempt[] = [
  { model: "gemini-3.1-flash-lite", after: 0 },
  { model: "gemini-3.5-flash-lite", after: 900 },
  { model: "gemini-3.1-flash-lite", after: 2500 },
  { model: "gemini-3.5-flash-lite", after: 4500 },
];
const TIMEOUT_MS = 20_000;

const reply = z.object({
  steps: z.array(
    z.object({
      type: z.string(),
      content: z.array(z.object({ text: z.string().optional() })).optional(),
    }),
  ),
});

type Request<T extends z.ZodType> = {
  rules: string;
  input: string;
  schema: T;
  thinking?: "minimal" | "low" | "medium";
};

class Busy extends Error {}

/** Asks one model once. The answer is checked against the schema. */
async function ask<T extends z.ZodType>(
  model: string,
  { rules, input, schema, thinking = "minimal" }: Request<T>,
  answered: AbortSignal,
): Promise<z.infer<T>> {
  try {
    const response = await fetch(
      `${address()}/v1beta/interactions`,
      {
        method: "POST",
        headers: {
          "x-goog-api-key": process.env.GEMINI_API_KEY!.trim(),
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model,
          store: false,
          generation_config: { thinking_level: thinking },
          system_instruction: rules,
          input,
          response_format: { type: "text", mime_type: "application/json", schema: z.toJSONSchema(schema) },
        }),
        signal: AbortSignal.any([answered, AbortSignal.timeout(TIMEOUT_MS)]),
      },
    );
    if (response.status === 401 || response.status === 403) {
      throw new ServiceError("bad_key", "Gemini refused the key. Check GEMINI_API_KEY in .env.local.");
    }
    if (response.status === 429) throw new Busy("Gemini answered 429");
    if (!response.ok) throw new Error(`Gemini answered ${response.status}`);
    const text = reply
      .parse(await response.json())
      .steps.filter((step) => step.type === "model_output")
      .flatMap((step) => step.content ?? [])
      .map((content) => content.text ?? "")
      .join("");
    return schema.parse(JSON.parse(text));
  } catch (error) {
    // Only the kind of problem is logged, because the text may be personal.
    if (!answered.aborted) {
      console.error(`${model} failed:`, error instanceof z.ZodError ? "wrong shape" : String(error));
    }
    throw error;
  }
}

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Asks for an answer in the shape of `schema`. `input` can hold text written by
 * anyone, so the rules go in `rules`.
 */
export async function askGemini<T extends z.ZodType>({
  quick = false,
  ...request
}: Request<T> & { quick?: boolean }): Promise<z.infer<T>> {
  if (!geminiConnected()) {
    throw new ServiceError(
      "not_connected",
      "Gemini is not connected. Add GEMINI_API_KEY to .env.local, then restart the app.",
    );
  }
  const done = new AbortController();
  const tries: Promise<z.infer<T>>[] = [];
  for (const { model, after } of quick ? QUICK : CAREFUL) {
    // Waits its turn, or starts at once when every earlier try has failed.
    const ready = tries.length ? Promise.race([pause(after), Promise.any(tries).catch(() => {})]) : Promise.resolve();
    const attempt = ready.then(() => {
      if (done.signal.aborted) throw new Error("not needed");
      return ask(model, request, done.signal);
    });
    // Stops the other tries as soon as one has a good answer.
    attempt.then(() => done.abort(), () => {});
    tries.push(attempt);
  }
  try {
    return await Promise.any(tries);
  } catch (problem) {
    throw explain((problem as AggregateError).errors);
  }
}

/** Turns what went wrong into one message for the learner. */
function explain(problems: unknown[]): ServiceError {
  const known = problems.find((p) => p instanceof ServiceError);
  if (known) return known;
  return problems.some((p) => p instanceof Busy)
    ? new ServiceError("limit", "The free Gemini limit was reached. Wait a minute and try again.")
    : new ServiceError("unavailable", "Gemini did not give a usable answer. Try again in a moment.");
}

/** Two models that notice different things, for work where nothing should be missed. */
const PAIR = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
/** Once one has answered, the other gets this much longer. */
const GRACE_MS = 12_000;

/** Asks two models the same thing and returns every good answer, at least one. */
export async function askBoth<T extends z.ZodType>(request: Request<T>): Promise<z.infer<T>[]> {
  if (!geminiConnected()) return [await askGemini(request)];
  const done = new AbortController();
  const answers: z.infer<T>[] = [];
  const tries = PAIR.map((model) => ask(model, request, done.signal).then((answer) => void answers.push(answer)));
  try {
    await Promise.any(tries);
  } catch (problem) {
    const reason = explain((problem as AggregateError).errors);
    if (reason.code === "bad_key") throw reason;
    return [await askGemini(request)];
  }
  await Promise.race([Promise.allSettled(tries), pause(GRACE_MS)]);
  done.abort();
  return answers;
}
