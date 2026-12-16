"use client";

import { useEffect, useRef, useState } from "react";
import ScoreCelebration from "@/components/app/Pronunciation/ScoreCelebration";
import { JOURNEY_SUCCESS_EVENT } from "@/lib/journey/teaching/celebration";
import type { CelebrationResult } from "@/lib/pronunciation/celebration";

/** The app layout keeps a fresh burst alive when completion opens the word list. */
export default function JourneyCelebrations() {
  const anchor = useRef<HTMLDivElement>(null);
  const [result, setResult] = useState<CelebrationResult | null>(null);
  useEffect(() => {
    const celebrate = () => setResult({ attemptId: `journey-${crypto.randomUUID()}`, overallScore: 100, newlyScored: true });
    window.addEventListener(JOURNEY_SUCCESS_EVENT, celebrate);
    return () => window.removeEventListener(JOURNEY_SUCCESS_EVENT, celebrate);
  }, []);
  return <div ref={anchor} className="pointer-events-none fixed left-1/2 top-1/2" data-testid="journey-success-celebration">
    {result && <ScoreCelebration key={result.attemptId} result={result} anchorRef={anchor} />}
  </div>;
}
