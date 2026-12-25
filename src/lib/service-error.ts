/** A problem with an outside service, with a message the learner can act on. */
export class ServiceError extends Error {
  constructor(
    readonly code: "not_connected" | "bad_key" | "limit" | "unavailable",
    message: string,
  ) {
    super(message);
  }
}
