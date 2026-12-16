export const GRAPHICS_FLAG = "onboarding-island-graphics";
export type Arm = "control" | "test";
export function arm(value: unknown): Arm | undefined {
  return value === "test" || value === "control" ? value : undefined;
}

// Only start at the first question. Existing journeys never join halfway through.
export function graphicsArm(
  saved: unknown,
  assigned: unknown,
  fresh: boolean,
  mini: unknown,
  short: unknown,
  savedShort?: unknown,
) {
  if (mini !== "test" || arm(savedShort)) return undefined;
  // A later SDK refresh must not enroll an existing graphics participant
  // in a short-course arm, even after sign-in changes the distinct ID.
  if (!fresh) return arm(saved);
  return arm(short) ? undefined : arm(assigned);
}
