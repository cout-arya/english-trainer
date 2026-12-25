import "server-only";
import { accountsReady } from "@/lib/accounts/settings";
import { getUser, type User } from "@/lib/accounts/user";
import { ServiceError } from "@/lib/service-error";

const STATUS = {
  not_connected: 503,
  bad_key: 502,
  limit: 429,
  unavailable: 502,
} as const;

export const fail = (status: number, code: string, message: string) =>
  Response.json({ code, message }, { status });

/**
 * Decides whether this request may use the speech allowance. Returns the person
 * asking, or a refusal. `user` is `null` while accounts are switched off.
 */
export async function allow(
  request: Request,
): Promise<{ user: User | null; refused?: undefined } | { refused: Response }> {
  // Stops other websites open in the same browser from using this route.
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") {
    return { refused: fail(403, "wrong_site", "This request did not come from the app.") };
  }
  if (accountsReady()) {
    const user = await getUser();
    return user
      ? { user }
      : { refused: fail(401, "signed_out", "You are signed out. Reload the page and sign in again.") };
  }
  // Without sign-in, an online copy would let anyone spend the allowance.
  if (process.env.VERCEL) {
    return { refused: fail(403, "local_only", "Scoring is off until sign-in is set up.") };
  }
  return { user: null };
}

/** Turns a known service problem into a response, and passes on anything else. */
export function failFrom(error: unknown): Response {
  if (error instanceof ServiceError) {
    return fail(STATUS[error.code], error.code, error.message);
  }
  throw error;
}
