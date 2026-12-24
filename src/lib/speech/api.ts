import "server-only";
import { ScoringError } from "./azure";

const STATUS = {
  not_connected: 503,
  bad_key: 502,
  limit: 429,
  unavailable: 502,
} as const;

export const fail = (status: number, code: string, message: string) =>
  Response.json({ code, message }, { status });

/** Returns a refusal, or `null` when this request may use the Azure allowance. */
export function refuse(request: Request): Response | null {
  // There is no sign-in yet, so an online copy must not spend the Azure quota.
  if (process.env.VERCEL) {
    return fail(403, "local_only", "Scoring runs only on your own computer until sign-in is added.");
  }
  // Stops other websites open in the same browser from using this route.
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") {
    return fail(403, "wrong_site", "This request did not come from the app.");
  }
  return null;
}

/** Turns a known Azure problem into a response, and passes on anything else. */
export function failFrom(error: unknown): Response {
  if (error instanceof ScoringError) {
    return fail(STATUS[error.code], error.code, error.message);
  }
  throw error;
}
