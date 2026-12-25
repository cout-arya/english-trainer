import "server-only";

const NEEDED = [
  "DATABASE_URL",
  "BETTER_AUTH_SECRET",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "ALLOWED_EMAILS",
] as const;

/** Names of the account settings that are still empty. */
export const missingSettings = (): string[] =>
  NEEDED.filter((name) => !process.env[name]?.trim());

/**
 * Accounts switch on when every setting is filled in. Until then the app runs
 * on this computer only, and keeps progress in the browser.
 */
export const accountsReady = () => missingSettings().length === 0;

/** Only these people can sign in. Removing an email also ends its access. */
export function isAllowed(email: string): boolean {
  const allowed = (process.env.ALLOWED_EMAILS ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(email.trim().toLowerCase());
}

/** The address people open the app at. */
export function appUrl(): string {
  if (process.env.BETTER_AUTH_URL) return process.env.BETTER_AUTH_URL;
  const online = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return online ? `https://${online}` : "http://localhost:3000";
}
