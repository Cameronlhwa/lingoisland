"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { ArrowRight, Sparkle } from "lucide-react";
import ScoreCelebration from "@/components/app/Pronunciation/ScoreCelebration";
import type { ScoreResult } from "@/components/app/Pronunciation/RecordButton";
import { bandForScore } from "@/lib/pronunciation/encouragement";
import { PrimaryButton, TextButton } from "../ui";
import styles from "./SpeakingReveal.module.css";

export function SpeakingReveal({
  result,
  onDetails,
  onContinue,
  onRetry,
}: {
  result: ScoreResult;
  onDetails: () => void;
  onContinue: () => void;
  onRetry: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const badge = useRef<HTMLDivElement>(null);
  const score = Math.round(result.overallScore ?? 0);
  const strong = bandForScore(score) === "strong";
  useEffect(() => {
    const node = panel.current;
    if (!node) return;
    node.focus({ preventScroll: true });
    node.scrollIntoView({
      block: "nearest",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }, []);
  return (
    <div
      ref={panel}
      tabIndex={-1}
      className={styles.panel}
      data-strong={strong}
      role="group"
      aria-labelledby="speaking-reaction"
      aria-describedby="speaking-score"
    >
      <ScoreCelebration result={result} anchorRef={badge} />
      <div className={styles.scene}>
        <div
          className={styles.badge}
          ref={badge}
          id="speaking-score"
          aria-label={`Pronunciation score: ${score} out of 100`}
          role="img"
        >
          <svg viewBox="0 0 110 110" aria-hidden="true">
            <circle cx="55" cy="55" r="50" stroke="#e3f1eb" />
            <circle
              cx="55"
              cy="55"
              r="50"
              stroke="#269879"
              strokeLinecap="round"
              pathLength="100"
              strokeDasharray="100"
              strokeDashoffset={100 - score}
              className={styles.arc}
            />
          </svg>
          <strong>{score}</strong>
          <span>out of 100</span>
        </div>
        <Image
          className={styles.capy}
          src="/characters/capybara-watercolor-wave.webp"
          alt=""
          width={600}
          height={504}
          unoptimized
          loading="eager"
        />
        {strong && (
          <div className={styles.stars} aria-hidden="true">
            <Sparkle size={23} />
            <Sparkle size={16} />
            <Sparkle size={13} />
          </div>
        )}
      </div>
      <div className={styles.copy}>
        <h3 id="speaking-reaction">
          {strong ? "Wow, you nailed it!" : "Great effort!"}
        </h3>
        <p>
          {strong
            ? "That came through clearly. Want to see how each tone sounded?"
            : "You just said a whole sentence in Mandarin. Let’s build on that, one tone at a time."}
        </p>
        <PrimaryButton onClick={strong ? onDetails : onContinue}>
          {strong ? "See results" : "Continue lesson"}{" "}
          <ArrowRight size={18} aria-hidden="true" />
        </PrimaryButton>
        {!strong && <TextButton onClick={onRetry}>Try again</TextButton>}
      </div>
    </div>
  );
}
