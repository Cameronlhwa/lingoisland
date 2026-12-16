"use client";
import { useLayoutEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";
import { FONT_DISPLAY } from "./ui";
import { PaperBoats } from "./PaperBoats";
import { Fishing } from "./Fishing";

import type { OnboardingAnswers } from "@/lib/onboarding/personalized/flow";
import { isBeginnerPath } from "@/lib/onboarding/personalized/flow";
import type {
  HesitationKey,
  LearningPainKey,
} from "@/lib/onboarding/personalized/painPoints";

import s from "./Together.module.css";

const encouragement: Record<LearningPainKey | HesitationKey, string> = {
  forget_words: "It’s okay to meet the same word more than once.",
  not_relevant: "It helps to start with conversations you actually have.",
  freeze_speaking:
    "Knowing the words and saying them take different kinds of practice.",
  plateau: "Progress can be hard to see when you’re in the middle of it.",
  inconsistent: "Even a few minutes of practice count.",
  no_practice: "You can practise with Huahua, one reply at a time.",
  tones: "It takes time to hear the difference between tones.",
  no_time: "You can start with just a few minutes.",
  seems_too_hard: "Start with one phrase. The rest can wait.",
  dont_know_where_start: "One simple hello is a good place to start.",
  apps_felt_like_games: "Let’s start with something you can actually say.",
  worried_quit: "If you miss a day, you can always come back.",
};

export const reassurance = "Don’t worry. You’re not alone!";

export function Together({
  answers,
  leaving,
  showReviews,
}: {
  answers: OnboardingAnswers;
  leaving: boolean;
  showReviews: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const reasons = answers.learningPain;
  const first = isBeginnerPath(answers)
    ? reasons.hesitations[0]
    : reasons.keys[0];
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      data-leaving={leaving}
      data-testid="reassurance"
      className={s.scene}
      aria-labelledby="together-title"
      aria-describedby="together-description"
      onCancel={(event) => {
        event.preventDefault();
        showReviews();
      }}
    >
      <div className={s.bay} aria-hidden />
      <div className={s.copy}>
        <h1 id="together-title" style={{ fontFamily: FONT_DISPLAY }}>
          <span>Don’t worry.</span>You’re not alone!
        </h1>
        <div id="together-description">
          {first && <p>{encouragement[first]}</p>}
          <p>See how Lingo Island helped learners like you.</p>
        </div>
      </div>
      <div className={s.fleet} aria-hidden>
        <div className={s.captain}>
          <Fishing openWater />
        </div>
        <PaperBoats />
      </div>
      <button type="button" onClick={showReviews}>
        See their comments <ArrowRight size={17} aria-hidden />
      </button>
      <svg
        className={s.wave}
        aria-hidden
        viewBox="0 0 500 70"
        preserveAspectRatio="none"
      >
        <path
          fill="#def5ef"
          opacity=".65"
          d="M0 30Q120 66 235 25T500 29V70H0Z"
        />
        <path fill="#fff" d="M0 40Q130 10 260 41T500 31V70H0Z" />
      </svg>
    </dialog>
  );
}
