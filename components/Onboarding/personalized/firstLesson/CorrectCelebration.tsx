"use client";
import { Prize, Ripple, useIslandMotion } from "../IslandMotion";
import { useEffect, useRef, useState } from "react";
import ScoreCelebration from "@/components/app/Pronunciation/ScoreCelebration";
/** Ephemeral success event: never saved with lesson progress or replayed on resume. */
export function CorrectCelebration({
  edge = false,
  finish = false,
}: {
  edge?: boolean;
  finish?: boolean;
}) {
  const anchor = useRef<HTMLDivElement>(null);
  const [event] = useState(() => ({
    attemptId: `lesson-${crypto.randomUUID()}`,
    overallScore: 100,
    newlyScored: true,
  }));
  if (useIslandMotion()) return edge ? <Ripple /> : <Prize finish={finish} />;
  return (
    <div ref={anchor}>
      <ScoreCelebration result={event} anchorRef={anchor} />
    </div>
  );
}

const SUCCESS_EVENT = "lingo:onboarding-answer-correct";
/** Trigger only from a fresh, complete correct answer, never from restored progress. */
export function celebrateCorrectAnswer() {
  if (typeof window !== "undefined")
    window.dispatchEvent(new Event(SUCCESS_EVENT));
}
/** Lives above onboarding pages so an immediate transition cannot remove the burst. */
export function OnboardingSuccessCelebrations() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const celebrate = () => setCount((n) => n + 1);
    window.addEventListener(SUCCESS_EVENT, celebrate);
    return () => window.removeEventListener(SUCCESS_EVENT, celebrate);
  }, []);
  return count > 0 ? (
    <div
      className="pointer-events-none fixed left-1/2 top-1/2"
      data-testid="onboarding-success-celebration"
    >
      <CorrectCelebration edge key={count} />
    </div>
  ) : null;
}
