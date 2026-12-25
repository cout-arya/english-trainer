/** Turns a failed response or a lost connection into a message to show. */
export async function check(request: Promise<Response>): Promise<Response> {
  let message = "The app's server did not answer. Check that it is still running, then try again.";
  try {
    const response = await request;
    if (response.ok) return response;
    message = ((await response.json()) as { message?: string }).message ?? message;
  } catch {
    // Keep the message above.
  }
  throw new Error(message);
}
