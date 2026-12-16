export const JOURNEY_SUCCESS_EVENT = "lingo:journey-success";
/** Transient feedback only: never persisted or emitted while restoring progress. */
export function celebrateJourneySuccess() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(JOURNEY_SUCCESS_EVENT));
}
